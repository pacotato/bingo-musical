import crypto from 'node:crypto';
import type { Server } from 'socket.io';
import {
  MODE_CATEGORIES,
  type BingoCard,
  type CategoryId,
  type ChatMessage,
  type GamePhase,
  type PackId,
  type PlayerPublic,
  type RevealedAnswer,
  type RoomActionResult,
  type RoomPublicState,
  type RoomSettings,
  type RoundPublicState,
  type WinningLine,
} from '@bingo-musical/shared';
import { getSongsForPacks, type SongEntry } from '../data/songs.js';
import { resolveSongMedia } from '../services/musicResolver.js';
import {
  findWinningLine,
  generateBalancedBingoCard,
  getCardProgress,
  hasUnmarkedCategoryCell,
} from '../utils/bingo.js';
import { evaluateAnswer } from '../utils/matcher.js';

interface InternalPlayer {
  id: string;
  joinSeq: number;
  sessionToken: string;
  socketId: string | null;
  name: string;
  isHost: boolean;
  connected: boolean;
  card: BingoCard;
  winningLine: WinningLine | null;
  correctCount: number;
}

interface InternalAnswer {
  rawAnswer: string;
  autoCorrect: boolean;
  isCorrect: boolean;
  gmOverridden: boolean;
}

interface InternalRound {
  roundNumber: number;
  category: CategoryId;
  song: SongEntry;
  artworkUrl: string | null;
  audioReady: boolean;
  spinStartedAt: number;
  spinEndsAt: number;
  playStartedAt: number | null;
  playEndsAt: number | null;
  markEndsAt: number | null;
  answers: Map<string, InternalAnswer>;
  markedPlayers: Set<string>;
}

interface InternalRoom {
  code: string;
  phase: GamePhase;
  settings: RoomSettings;
  players: Map<string, InternalPlayer>; // keyed by playerId
  departedPlayers: Map<string, InternalPlayer>; // keyed by sessionToken (preserves card & score if they rejoin mid-game)
  deck: SongEntry[];
  recentCategories: CategoryId[];
  currentRound: InternalRound | null;
  winnerIds: string[];
  chatMessages: ChatMessage[];
  chatRateBuckets: Map<string, number[]>;
  nextJoinSeq: number;
  lastActivityAt: number;
  spinTimer: NodeJS.Timeout | null;
  playTimer: NodeJS.Timeout | null;
  markTimer: NodeJS.Timeout | null;
  hostDisconnectTimer: NodeJS.Timeout | null;
}

const DEFAULT_SETTINGS: RoomSettings = {
  difficulty: 'expert',
  packs: ['international', 'spanish'],
  audioMode: 'all',
  roundDurationSec: 25,
};

const SPIN_DURATION_MS = 8000; // 4.8s roulette spin + 3.2s bold category reveal
const MARK_DURATION_MS = 10000; // 10s window to pick a bingo cell after reveal
const HOST_DISCONNECT_GRACE_MS = 4000; // 4s grace for quick refresh before auto-transferring host
const MAX_CHAT_HISTORY = 100;
const MAX_CHAT_LENGTH = 200;
const CHAT_RATE_WINDOW_MS = 5000;
const CHAT_RATE_MAX_MSGS = 3;

/**
 * Strips control characters, bidi spoofing characters, collapses whitespace/newlines,
 * and caps length so chat only carries safe plain text.
 */
export function sanitizeChatText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    // Strip ASCII control chars (0x00-0x1F, 0x7F) and Unicode bidi/override chars
    .replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_CHAT_LENGTH);
}
const ROOM_IDLE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function normalizeNameKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private socketIndex = new Map<string, { roomCode: string; playerId: string }>();
  private io: Server;
  private cleanupInterval: NodeJS.Timeout;

  constructor(io: Server) {
    this.io = io;
    this.cleanupInterval = setInterval(() => this.cleanupStaleRooms(), 10 * 60 * 1000);
  }

  destroy(): void {
    clearInterval(this.cleanupInterval);
    for (const room of this.rooms.values()) {
      this.clearTimers(room);
    }
  }

  private clearTimers(room: InternalRoom): void {
    if (room.spinTimer) {
      clearTimeout(room.spinTimer);
      room.spinTimer = null;
    }
    if (room.playTimer) {
      clearTimeout(room.playTimer);
      room.playTimer = null;
    }
    if (room.markTimer) {
      clearTimeout(room.markTimer);
      room.markTimer = null;
    }
    if (room.hostDisconnectTimer) {
      clearTimeout(room.hostDisconnectTimer);
      room.hostDisconnectTimer = null;
    }
  }

  private pickNextHost(room: InternalRoom, excludePlayerId?: string): InternalPlayer | null {
    const candidates = Array.from(room.players.values())
      .filter((p) => p.connected && p.id !== excludePlayerId)
      .sort((a, b) => a.joinSeq - b.joinSeq);
    return candidates[0] ?? null;
  }

  private emitRoomNotice(room: InternalRoom, message: string): void {
    this.io.to(room.code).emit('room:notice', { message });
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 50; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) {
        code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
  }

  private getActiveCategories(room: InternalRoom): CategoryId[] {
    return MODE_CATEGORIES[room.settings.difficulty];
  }

  private sanitizeSettings(partial?: Partial<RoomSettings>): RoomSettings {
    const difficulty = partial?.difficulty === 'easy' ? 'easy' : 'expert';
    const validPacks: PackId[] = ['international', 'spanish', 'rock', 'videogames', 'movies'];
    const packs = (partial?.packs ?? DEFAULT_SETTINGS.packs).filter((p): p is PackId =>
      validPacks.includes(p)
    );
    const audioMode = partial?.audioMode === 'host_only' ? 'host_only' : 'all';
    const duration = Number(partial?.roundDurationSec);
    const roundDurationSec =
      Number.isFinite(duration) && duration >= 15 && duration <= 45
        ? Math.round(duration)
        : DEFAULT_SETTINGS.roundDurationSec;

    return {
      difficulty,
      packs: packs.length > 0 ? packs : ['international'],
      audioMode,
      roundDurationSec,
    };
  }

  public getRoomState(room: InternalRoom): RoomPublicState {
    const players: PlayerPublic[] = [];
    const round = room.currentRound;

    const now = Date.now();
    const markWindowOpen =
      room.phase === 'reveal' &&
      round !== null &&
      round.markEndsAt !== null &&
      now < round.markEndsAt;

    for (const p of room.players.values()) {
      const progress = getCardProgress(p.card);
      const ans = round?.answers.get(p.id);
      const isCorrectInReveal =
        room.phase === 'reveal' && Boolean(ans?.isCorrect);
      const hasMarked = Boolean(round?.markedPlayers.has(p.id));
      const canMark =
        markWindowOpen &&
        isCorrectInReveal &&
        !hasMarked &&
        round !== null &&
        hasUnmarkedCategoryCell(p.card, round.category);

      players.push({
        id: p.id,
        name: p.name,
        isHost: p.isHost,
        connected: p.connected,
        card: p.card,
        markedCount: progress.markedCount,
        bestLineCount: progress.bestLineCount,
        winningLine: p.winningLine,
        hasAnsweredCurrentRound: Boolean(ans),
        canMarkThisRound: canMark,
        hasMarkedThisRound: hasMarked,
        correctCount: p.correctCount,
      });
    }

    // Sort: Host first, then by bestLineCount desc, then markedCount desc
    players.sort((a, b) => {
      if (a.isHost !== b.isHost) return a.isHost ? -1 : 1;
      if (b.bestLineCount !== a.bestLineCount) return b.bestLineCount - a.bestLineCount;
      return b.markedCount - a.markedCount;
    });

    let currentRound: RoundPublicState | null = null;
    if (round) {
      const activePlayers = Array.from(room.players.values()).filter((p) => p.connected);
      const audioUrl = round.audioReady ? `/api/audio/${round.song.id}` : null;
      const isRevealed = room.phase === 'reveal' || room.phase === 'finished';

      const revealedAnswers: RevealedAnswer[] = isRevealed
        ? Array.from(room.players.values()).map((p) => {
            const ans = round.answers.get(p.id);
            return {
              playerId: p.id,
              playerName: p.name,
              rawAnswer: ans?.rawAnswer ?? '',
              autoCorrect: ans?.autoCorrect ?? false,
              isCorrect: ans?.isCorrect ?? false,
              gmOverridden: ans?.gmOverridden ?? false,
            };
          })
        : [];

      currentRound = {
        roundNumber: round.roundNumber,
        category: round.category,
        spinStartedAt: round.spinStartedAt,
        spinEndsAt: round.spinEndsAt,
        playStartedAt: round.playStartedAt,
        playEndsAt: round.playEndsAt,
        markEndsAt: round.markEndsAt,
        audioUrl: room.phase === 'playing' || isRevealed ? audioUrl : null,
        audioReady: round.audioReady,
        answeredCount: round.answers.size,
        totalActivePlayers: Math.max(activePlayers.length, 1),
        revealedSong: isRevealed
          ? {
              id: round.song.id,
              title: round.song.title,
              artist: round.song.artist,
              year: round.song.year,
              decade: Math.floor(round.song.year / 10) * 10,
              artworkUrl: round.artworkUrl,
              audioUrl,
            }
          : null,
        answers: revealedAnswers,
      };
    }

    return {
      code: room.code,
      phase: room.phase,
      settings: room.settings,
      players,
      currentRound,
      winnerIds: room.winnerIds,
      chatMessages: room.chatMessages,
      serverTime: Date.now(),
      remainingSongsInDeck: room.deck.length,
    };
  }

  private broadcastRoom(room: InternalRoom): void {
    room.lastActivityAt = Date.now();
    this.io.to(room.code).emit('room:state', this.getRoomState(room));
  }

  public roomExists(code: string): boolean {
    return this.rooms.has(code.trim().toUpperCase());
  }

  public getRoomSummary(code: string): {
    exists: boolean;
    phase?: GamePhase;
    playerCount?: number;
    hostName?: string;
    difficulty?: RoomSettings['difficulty'];
  } {
    const room = this.rooms.get(code.trim().toUpperCase());
    if (!room) return { exists: false };
    const host = Array.from(room.players.values()).find((p) => p.isHost);
    return {
      exists: true,
      phase: room.phase,
      playerCount: room.players.size,
      hostName: host?.name ?? 'Anfitrión',
      difficulty: room.settings.difficulty,
    };
  }

  public createRoom(
    socketId: string,
    playerName: string,
    sessionToken: string,
    settingsInput?: Partial<RoomSettings>
  ): RoomActionResult {
    const cleanName = playerName.trim().slice(0, 20);
    if (cleanName.length < 2) {
      return { ok: false, error: 'Tu apodo debe tener al menos 2 caracteres.' };
    }

    const code = this.generateRoomCode();
    const settings = this.sanitizeSettings(settingsInput);
    const categories = MODE_CATEGORIES[settings.difficulty];
    const playerId = crypto.randomUUID();

    const hostPlayer: InternalPlayer = {
      id: playerId,
      joinSeq: 1,
      sessionToken,
      socketId,
      name: cleanName,
      isHost: true,
      connected: true,
      card: generateBalancedBingoCard(categories),
      winningLine: null,
      correctCount: 0,
    };

    const room: InternalRoom = {
      code,
      phase: 'lobby',
      settings,
      players: new Map([[playerId, hostPlayer]]),
      departedPlayers: new Map(),
      deck: shuffle(getSongsForPacks(settings.packs)),
      recentCategories: [],
      currentRound: null,
      winnerIds: [],
      chatMessages: [],
      chatRateBuckets: new Map(),
      nextJoinSeq: 2,
      lastActivityAt: Date.now(),
      spinTimer: null,
      playTimer: null,
      markTimer: null,
      hostDisconnectTimer: null,
    };

    this.rooms.set(code, room);
    this.socketIndex.set(socketId, { roomCode: code, playerId });

    const socket = this.io.sockets.sockets.get(socketId);
    socket?.join(code);

    const state = this.getRoomState(room);
    this.broadcastRoom(room);
    return { ok: true, roomCode: code, playerId, state };
  }

  public joinRoom(
    socketId: string,
    roomCodeInput: string,
    playerName: string,
    sessionToken: string
  ): RoomActionResult {
    const code = roomCodeInput.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `No existe ninguna sala con el código "${code}".` };
    }

    // Check if this sessionToken is already in this room (seamless mobile reconnect!)
    const existingBySession = Array.from(room.players.values()).find(
      (p) => p.sessionToken === sessionToken
    );

    if (existingBySession) {
      if (existingBySession.socketId && existingBySession.socketId !== socketId) {
        this.socketIndex.delete(existingBySession.socketId);
      }
      existingBySession.socketId = socketId;
      existingBySession.connected = true;
      if (existingBySession.isHost && room.hostDisconnectTimer) {
        clearTimeout(room.hostDisconnectTimer);
        room.hostDisconnectTimer = null;
      }
      this.ensureConnectedHost(room);
      this.socketIndex.set(socketId, { roomCode: code, playerId: existingBySession.id });
      this.io.sockets.sockets.get(socketId)?.join(code);
      this.broadcastRoom(room);
      return {
        ok: true,
        roomCode: code,
        playerId: existingBySession.id,
        state: this.getRoomState(room),
      };
    }

    const cleanName = playerName.trim().slice(0, 20);
    if (cleanName.length < 2) {
      return { ok: false, error: 'Introduce un apodo de al menos 2 caracteres.' };
    }

    // Strict duplicate nickname check (case-insensitive) among active players
    const nameKey = normalizeNameKey(cleanName);
    const duplicate = Array.from(room.players.values()).some(
      (p) => normalizeNameKey(p.name) === nameKey
    );
    if (duplicate) {
      return {
        ok: false,
        error: `El apodo "${cleanName}" ya está en uso en esta sala. ¡Elige otro!`,
      };
    }

    // If this player previously left mid-game, restore their saved bingo card & score!
    const departedBySession = room.departedPlayers.get(sessionToken);
    const departedByName = !departedBySession
      ? Array.from(room.departedPlayers.values()).find(
          (p) => normalizeNameKey(p.name) === nameKey
        )
      : undefined;
    const restored = departedBySession ?? departedByName;

    if (restored) {
      room.departedPlayers.delete(restored.sessionToken);
      restored.sessionToken = sessionToken;
      restored.socketId = socketId;
      restored.name = cleanName;
      restored.connected = true;
      restored.joinSeq = room.nextJoinSeq++;
      restored.isHost = false;
      room.players.set(restored.id, restored);
      this.ensureConnectedHost(room);
      this.socketIndex.set(socketId, { roomCode: code, playerId: restored.id });
      this.io.sockets.sockets.get(socketId)?.join(code);

      this.broadcastRoom(room);
      return {
        ok: true,
        roomCode: code,
        playerId: restored.id,
        state: this.getRoomState(room),
      };
    }

    const playerId = crypto.randomUUID();
    const newPlayer: InternalPlayer = {
      id: playerId,
      joinSeq: room.nextJoinSeq++,
      sessionToken,
      socketId,
      name: cleanName,
      isHost: false,
      connected: true,
      card: generateBalancedBingoCard(this.getActiveCategories(room)),
      winningLine: null,
      correctCount: 0,
    };

    room.players.set(playerId, newPlayer);
    this.ensureConnectedHost(room);
    this.socketIndex.set(socketId, { roomCode: code, playerId });
    this.io.sockets.sockets.get(socketId)?.join(code);

    this.broadcastRoom(room);
    return { ok: true, roomCode: code, playerId, state: this.getRoomState(room) };
  }

  public reconnectSession(
    socketId: string,
    roomCodeInput: string,
    sessionToken: string
  ): RoomActionResult {
    const code = roomCodeInput.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'La sala ya no existe.' };
    }
    const existing = Array.from(room.players.values()).find(
      (p) => p.sessionToken === sessionToken
    );
    if (!existing) {
      return { ok: false, error: 'Sesión no encontrada en esta sala.' };
    }

    if (existing.socketId && existing.socketId !== socketId) {
      this.socketIndex.delete(existing.socketId);
    }
    existing.socketId = socketId;
    existing.connected = true;
    if (existing.isHost && room.hostDisconnectTimer) {
      clearTimeout(room.hostDisconnectTimer);
      room.hostDisconnectTimer = null;
    }
    this.ensureConnectedHost(room);
    this.socketIndex.set(socketId, { roomCode: code, playerId: existing.id });
    this.io.sockets.sockets.get(socketId)?.join(code);

    this.broadcastRoom(room);
    return {
      ok: true,
      roomCode: code,
      playerId: existing.id,
      state: this.getRoomState(room),
    };
  }

  public updateSettings(
    socketId: string,
    partial: Partial<RoomSettings>
  ): RoomActionResult {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return { ok: false, error: 'No estás en ninguna sala.' };

    const room = this.rooms.get(ref.roomCode);
    if (!room) return { ok: false, error: 'Sala no encontrada.' };

    const player = room.players.get(ref.playerId);
    if (!player?.isHost) {
      return { ok: false, error: 'Solo el Game Master puede cambiar los ajustes.' };
    }
    if (room.phase !== 'lobby') {
      return { ok: false, error: 'Solo puedes cambiar los ajustes antes de empezar.' };
    }

    const prevDifficulty = room.settings.difficulty;
    room.settings = this.sanitizeSettings({ ...room.settings, ...partial });
    room.deck = shuffle(getSongsForPacks(room.settings.packs));

    if (prevDifficulty !== room.settings.difficulty) {
      const cats = this.getActiveCategories(room);
      for (const p of room.players.values()) {
        p.card = generateBalancedBingoCard(cats);
      }
    }

    this.broadcastRoom(room);
    return { ok: true, state: this.getRoomState(room) };
  }

  public async startGameOrNextRound(socketId: string): Promise<RoomActionResult> {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return { ok: false, error: 'No estás en ninguna sala.' };

    const room = this.rooms.get(ref.roomCode);
    if (!room) return { ok: false, error: 'Sala no encontrada.' };

    const player = room.players.get(ref.playerId);
    if (!player?.isHost) {
      return { ok: false, error: 'Solo el Game Master puede iniciar la ronda.' };
    }

    if (room.phase === 'spinning' || room.phase === 'playing') {
      return { ok: false, error: 'Ya hay una ronda en curso.' };
    }

    if (room.phase === 'finished') {
      return { ok: false, error: 'La partida ya terminó. Crea una nueva partida.' };
    }

    await this.launchRound(room);
    return { ok: true, state: this.getRoomState(room) };
  }

  private pickNextCategory(room: InternalRoom): CategoryId {
    const categories = this.getActiveCategories(room);
    const lastTwo = room.recentCategories.slice(-2);
    // Avoid picking the same category 3 times in a row, and slightly reduce immediate repeats
    let pool = categories;
    if (lastTwo.length === 2 && lastTwo[0] === lastTwo[1]) {
      pool = categories.filter((c) => c !== lastTwo[0]);
    } else if (lastTwo.length >= 1 && Math.random() < 0.65) {
      pool = categories.filter((c) => c !== lastTwo[lastTwo.length - 1]);
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    room.recentCategories.push(chosen);
    return chosen;
  }

  private drawNextSong(room: InternalRoom): SongEntry {
    if (room.deck.length === 0) {
      room.deck = shuffle(getSongsForPacks(room.settings.packs));
    }
    return room.deck.pop()!;
  }

  private async launchRound(room: InternalRoom): Promise<void> {
    this.clearTimers(room);

    const nextRoundNumber = (room.currentRound?.roundNumber ?? 0) + 1;
    const category = this.pickNextCategory(room);

    // Draw a song and start spinning immediately so UI feels snappy
    let song = this.drawNextSong(room);
    const now = Date.now();

    const round: InternalRound = {
      roundNumber: nextRoundNumber,
      category,
      song,
      artworkUrl: null,
      audioReady: false,
      spinStartedAt: now,
      spinEndsAt: now + SPIN_DURATION_MS,
      playStartedAt: null,
      playEndsAt: null,
      markEndsAt: null,
      answers: new Map(),
      markedPlayers: new Set(),
    };

    room.phase = 'spinning';
    room.currentRound = round;
    this.broadcastRoom(room);

    // Resolve audio in parallel during the spin animation!
    // Try up to 4 songs if an API preview happens to be unavailable.
    const resolvePromise = (async () => {
      for (let tries = 0; tries < 4; tries++) {
        const media = await resolveSongMedia(song);
        if (media) {
          round.song = song;
          round.artworkUrl = media.artworkUrl;
          round.audioReady = true;
          return;
        }
        song = this.drawNextSong(room);
      }
      // Even if all failed (e.g., offline), keep last song so room doesn't hang
      round.song = song;
      round.audioReady = false;
    })();

    room.spinTimer = setTimeout(async () => {
      await resolvePromise;
      // Ensure room is still in this same spinning round
      if (room.phase !== 'spinning' || room.currentRound !== round) return;

      const playStart = Date.now();
      const durationMs = room.settings.roundDurationSec * 1000;
      round.playStartedAt = playStart;
      round.playEndsAt = playStart + durationMs;
      room.phase = 'playing';
      this.broadcastRoom(room);

      room.playTimer = setTimeout(() => {
        if (room.phase === 'playing' && room.currentRound === round) {
          this.revealRound(room);
        }
      }, durationMs);
    }, SPIN_DURATION_MS);
  }

  public submitAnswer(socketId: string, rawAnswer: string): RoomActionResult {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return { ok: false, error: 'No estás en ninguna sala.' };

    const room = this.rooms.get(ref.roomCode);
    if (!room || room.phase !== 'playing' || !room.currentRound) {
      return { ok: false, error: 'Ahora no se pueden enviar respuestas.' };
    }

    const round = room.currentRound;
    const clean = String(rawAnswer ?? '').trim().slice(0, 120);
    if (!clean) {
      return { ok: false, error: 'Escribe o selecciona una respuesta antes de enviar.' };
    }

    const autoCorrect = evaluateAnswer(round.category, clean, round.song);
    round.answers.set(ref.playerId, {
      rawAnswer: clean,
      autoCorrect,
      isCorrect: autoCorrect,
      gmOverridden: false,
    });

    // Check if ALL connected players have answered -> reveal early after a short 600ms beat!
    const connectedIds = Array.from(room.players.values())
      .filter((p) => p.connected)
      .map((p) => p.id);
    const allAnswered =
      connectedIds.length > 0 && connectedIds.every((id) => round.answers.has(id));

    if (allAnswered) {
      this.clearTimers(room);
      this.broadcastRoom(room);
      room.playTimer = setTimeout(() => {
        if (room.phase === 'playing' && room.currentRound === round) {
          this.revealRound(room);
        }
      }, 650);
    } else {
      this.broadcastRoom(room);
    }

    return { ok: true };
  }

  public endRoundNow(socketId: string): RoomActionResult {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return { ok: false, error: 'No estás en ninguna sala.' };

    const room = this.rooms.get(ref.roomCode);
    if (!room) return { ok: false, error: 'Sala no encontrada.' };

    const player = room.players.get(ref.playerId);
    if (!player?.isHost) {
      return { ok: false, error: 'Solo el Game Master puede terminar la ronda.' };
    }

    if (room.phase !== 'playing') {
      return { ok: false, error: 'La ronda no está en curso.' };
    }

    this.revealRound(room);
    return { ok: true };
  }

  private startMarkWindow(room: InternalRoom): void {
    if (room.markTimer) {
      clearTimeout(room.markTimer);
      room.markTimer = null;
    }
    const round = room.currentRound;
    if (!round || room.phase !== 'reveal') return;

    const anyoneEligible = Array.from(room.players.values()).some((p) => {
      const ans = round.answers.get(p.id);
      return (
        Boolean(ans?.isCorrect) &&
        !round.markedPlayers.has(p.id) &&
        hasUnmarkedCategoryCell(p.card, round.category)
      );
    });

    if (!anyoneEligible) {
      round.markEndsAt = null;
      return;
    }

    round.markEndsAt = Date.now() + MARK_DURATION_MS;
    room.markTimer = setTimeout(() => {
      if (room.phase === 'reveal' && room.currentRound === round) {
        round.markEndsAt = null;
        room.markTimer = null;
        this.broadcastRoom(room);
      }
    }, MARK_DURATION_MS);
  }

  private revealRound(room: InternalRoom): void {
    this.clearTimers(room);
    if (!room.currentRound) return;

    // Increment correctCount for players who got it right
    for (const [playerId, ans] of room.currentRound.answers.entries()) {
      if (ans.isCorrect) {
        const p = room.players.get(playerId);
        if (p) p.correctCount += 1;
      }
    }

    room.phase = 'reveal';
    this.startMarkWindow(room);
    this.broadcastRoom(room);
  }

  public toggleOverrideAnswer(
    socketId: string,
    targetPlayerId: string
  ): RoomActionResult {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return { ok: false, error: 'No estás en ninguna sala.' };

    const room = this.rooms.get(ref.roomCode);
    if (!room || room.phase !== 'reveal' || !room.currentRound) {
      return { ok: false, error: 'Solo se pueden revisar respuestas durante la revelación.' };
    }

    const host = room.players.get(ref.playerId);
    if (!host?.isHost) {
      return { ok: false, error: 'Solo el Game Master puede validar respuestas.' };
    }

    const round = room.currentRound;
    const ans = round.answers.get(targetPlayerId);
    if (!ans) {
      return { ok: false, error: 'Este jugador no envió respuesta.' };
    }

    // Don't revoke if the player already marked their tile this round
    if (ans.isCorrect && round.markedPlayers.has(targetPlayerId)) {
      return { ok: false, error: 'Este jugador ya tachó su casilla en esta ronda.' };
    }

    const targetPlayer = room.players.get(targetPlayerId);
    ans.isCorrect = !ans.isCorrect;
    ans.gmOverridden = ans.isCorrect !== ans.autoCorrect;

    if (targetPlayer) {
      targetPlayer.correctCount = Math.max(
        0,
        targetPlayer.correctCount + (ans.isCorrect ? 1 : -1)
      );
    }

    // Re-open or refresh the 10s marking timer if GM just approved an answer
    if (ans.isCorrect) {
      this.startMarkWindow(room);
    }

    this.broadcastRoom(room);
    return { ok: true };
  }

  public markCell(socketId: string, row: number, col: number): RoomActionResult {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return { ok: false, error: 'No estás en ninguna sala.' };

    const room = this.rooms.get(ref.roomCode);
    if (!room || room.phase !== 'reveal' || !room.currentRound) {
      return { ok: false, error: 'Solo puedes tachar casillas al finalizar una ronda.' };
    }

    const round = room.currentRound;
    const player = room.players.get(ref.playerId);
    if (!player) return { ok: false, error: 'Jugador no encontrado.' };

    const ans = round.answers.get(player.id);
    if (!ans?.isCorrect) {
      return { ok: false, error: 'Solo puedes tachar si acertaste esta ronda.' };
    }

    if (round.markedPlayers.has(player.id)) {
      return { ok: false, error: 'Ya has tachado tu casilla de esta ronda.' };
    }

    if (!round.markEndsAt || Date.now() > round.markEndsAt) {
      return { ok: false, error: 'Se acabó el tiempo de 10 segundos para marcar.' };
    }

    if (row < 0 || row > 4 || col < 0 || col > 4) {
      return { ok: false, error: 'Casilla inválida.' };
    }

    const cell = player.card.cells[row][col];
    if (cell.category !== round.category) {
      return { ok: false, error: 'Debes elegir una casilla del color de la categoría ganada.' };
    }
    if (cell.marked) {
      return { ok: false, error: 'Esa casilla ya está tachada.' };
    }

    cell.marked = true;
    round.markedPlayers.add(player.id);

    const winLine = findWinningLine(player.card);
    if (winLine) {
      player.winningLine = winLine;
      if (!room.winnerIds.includes(player.id)) {
        room.winnerIds.push(player.id);
      }
      room.phase = 'finished';
      this.clearTimers(room);
    } else {
      // If everyone eligible has now marked, end the 10s timer early!
      const stillPending = Array.from(room.players.values()).some((p) => {
        const a = round.answers.get(p.id);
        return (
          Boolean(a?.isCorrect) &&
          !round.markedPlayers.has(p.id) &&
          hasUnmarkedCategoryCell(p.card, round.category)
        );
      });
      if (!stillPending) {
        if (room.markTimer) {
          clearTimeout(room.markTimer);
          room.markTimer = null;
        }
        round.markEndsAt = null;
      }
    }

    this.broadcastRoom(room);
    return { ok: true };
  }

  public resetGame(socketId: string): RoomActionResult {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return { ok: false, error: 'No estás en ninguna sala.' };

    const room = this.rooms.get(ref.roomCode);
    if (!room) return { ok: false, error: 'Sala no encontrada.' };

    const player = room.players.get(ref.playerId);
    if (!player?.isHost) {
      return { ok: false, error: 'Solo el Game Master puede reiniciar la partida.' };
    }

    this.clearTimers(room);
    room.phase = 'lobby';
    room.currentRound = null;
    room.winnerIds = [];
    room.recentCategories = [];
    room.departedPlayers.clear();
    room.deck = shuffle(getSongsForPacks(room.settings.packs));

    const cats = this.getActiveCategories(room);
    for (const p of room.players.values()) {
      p.card = generateBalancedBingoCard(cats);
      p.winningLine = null;
      p.correctCount = 0;
    }

    this.broadcastRoom(room);
    return { ok: true, state: this.getRoomState(room) };
  }

  public sendChatMessage(socketId: string, rawText: unknown): RoomActionResult {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return { ok: false, error: 'No estás en ninguna sala.' };

    const room = this.rooms.get(ref.roomCode);
    if (!room) return { ok: false, error: 'Sala no encontrada.' };

    const player = room.players.get(ref.playerId);
    if (!player) return { ok: false, error: 'Jugador no encontrado.' };

    const text = sanitizeChatText(rawText);
    if (!text) {
      return { ok: false, error: 'Escribe un mensaje antes de enviar.' };
    }

    // Sliding-window rate limit per player
    const now = Date.now();
    const recent = (room.chatRateBuckets.get(player.id) ?? []).filter(
      (ts) => now - ts < CHAT_RATE_WINDOW_MS
    );
    if (recent.length >= CHAT_RATE_MAX_MSGS) {
      return { ok: false, error: 'Vas demasiado rápido, espera un segundo.' };
    }
    recent.push(now);
    room.chatRateBuckets.set(player.id, recent);

    const message: ChatMessage = {
      id: crypto.randomUUID(),
      playerId: player.id,
      playerName: player.name,
      text,
      createdAt: now,
    };

    room.chatMessages.push(message);
    if (room.chatMessages.length > MAX_CHAT_HISTORY) {
      room.chatMessages = room.chatMessages.slice(-MAX_CHAT_HISTORY);
    }

    room.lastActivityAt = now;
    this.io.to(room.code).emit('chat:message', message);
    return { ok: true };
  }

  private ensureConnectedHost(room: InternalRoom): void {
    const activeHost = Array.from(room.players.values()).find(
      (p) => p.isHost && p.connected
    );
    if (activeHost) return;

    const currentHost = Array.from(room.players.values()).find((p) => p.isHost);
    // If host is currently within short disconnect grace period, let the timer handle it
    if (currentHost && room.hostDisconnectTimer) return;

    const nextHost = this.pickNextHost(room);
    if (!nextHost) return;

    for (const p of room.players.values()) p.isHost = false;
    nextHost.isHost = true;
    if (currentHost && currentHost.id !== nextHost.id) {
      this.emitRoomNotice(
        room,
        `👑 ${currentHost.name} está desconectado. ${nextHost.name} es ahora el anfitrión.`
      );
    }
  }

  public transferHost(socketId: string, targetPlayerId: string): RoomActionResult {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return { ok: false, error: 'No estás en ninguna sala.' };

    const room = this.rooms.get(ref.roomCode);
    if (!room) return { ok: false, error: 'Sala no encontrada.' };

    const currentHost = room.players.get(ref.playerId);
    if (!currentHost?.isHost) {
      return { ok: false, error: 'Solo el anfitrión actual puede ceder el mando.' };
    }

    const target = room.players.get(targetPlayerId);
    if (!target || target.id === currentHost.id) {
      return { ok: false, error: 'Selecciona otro jugador válido.' };
    }
    if (!target.connected) {
      return { ok: false, error: 'Ese jugador está desconectado.' };
    }

    if (room.hostDisconnectTimer) {
      clearTimeout(room.hostDisconnectTimer);
      room.hostDisconnectTimer = null;
    }

    currentHost.isHost = false;
    target.isHost = true;

    this.broadcastRoom(room);
    this.emitRoomNotice(
      room,
      `👑 ${currentHost.name} ha cedido el mando a ${target.name}.`
    );
    return { ok: true };
  }

  public leaveRoom(socketId: string): void {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return;

    this.socketIndex.delete(socketId);
    const room = this.rooms.get(ref.roomCode);
    if (!room) return;

    const player = room.players.get(ref.playerId);
    if (!player) return;

    const wasHost = player.isHost;
    const leavingName = player.name;

    this.io.sockets.sockets.get(socketId)?.leave(room.code);
    room.players.delete(player.id);

    // If leaving mid-game, archive their card & score so they can resume if they rejoin
    if (room.phase !== 'lobby') {
      player.connected = false;
      player.socketId = null;
      player.isHost = false;
      room.departedPlayers.set(player.sessionToken, player);
    }

    if (room.players.size === 0) {
      this.clearTimers(room);
      this.rooms.delete(room.code);
      return;
    }

    if (wasHost || !Array.from(room.players.values()).some((p) => p.isHost)) {
      if (room.hostDisconnectTimer) {
        clearTimeout(room.hostDisconnectTimer);
        room.hostDisconnectTimer = null;
      }
      const nextHost =
        this.pickNextHost(room) ??
        Array.from(room.players.values()).sort((a, b) => a.joinSeq - b.joinSeq)[0];
      if (nextHost) {
        nextHost.isHost = true;
        this.emitRoomNotice(
          room,
          `👑 ${leavingName} salió de la sala. ${nextHost.name} es ahora el anfitrión.`
        );
      }
    }

    this.broadcastRoom(room);
  }

  public handleDisconnect(socketId: string): void {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return;

    this.socketIndex.delete(socketId);
    const room = this.rooms.get(ref.roomCode);
    if (!room) return;

    const player = room.players.get(ref.playerId);
    if (!player || player.socketId !== socketId) return;

    player.connected = false;
    player.socketId = null;

    if (player.isHost) {
      if (room.hostDisconnectTimer) {
        clearTimeout(room.hostDisconnectTimer);
      }
      const disconnectedHostId = player.id;
      const disconnectedHostName = player.name;

      room.hostDisconnectTimer = setTimeout(() => {
        room.hostDisconnectTimer = null;
        const hostStillHere = room.players.get(disconnectedHostId);
        if (!hostStillHere || hostStillHere.connected || !hostStillHere.isHost) {
          return;
        }
        const nextHost = this.pickNextHost(room, disconnectedHostId);
        if (!nextHost) return;

        hostStillHere.isHost = false;
        nextHost.isHost = true;
        this.broadcastRoom(room);
        this.emitRoomNotice(
          room,
          `👑 ${disconnectedHostName} se ha desconectado. ${nextHost.name} es ahora el anfitrión.`
        );
      }, HOST_DISCONNECT_GRACE_MS);
    }

    this.broadcastRoom(room);
  }

  private cleanupStaleRooms(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = Array.from(room.players.values()).some((p) => p.connected);
      if (!anyConnected && now - room.lastActivityAt > ROOM_IDLE_TTL_MS) {
        this.clearTimers(room);
        this.rooms.delete(code);
      }
    }
  }
}
