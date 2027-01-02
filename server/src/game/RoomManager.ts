import crypto from 'node:crypto';
import type { Server } from 'socket.io';
import {
  getCategoriesForRoom,
  isSpecialPack,
  MUSIC_PACKS,
  REACTION_EMOJIS,
  type BingoCard,
  type CategoryId,
  type ChatMessage,
  type ChatTypingEvent,
  type EndGameAward,
  type EraFilter,
  type GamePhase,
  type PackId,
  type PlayerPublic,
  type ReactionEmoji,
  type RevealedAnswer,
  type RoomActionResult,
  type RoomNoticeCode,
  type RoomPublicState,
  type RoomReactionEvent,
  type RoomSettings,
  type RoundHistoryEntry,
  type RoundPublicState,
  type WinMode,
  type WinningLine,
} from '@bingo-musical/shared';
import { getSongsForPacks, type SongEntry } from '../data/songs.js';
import { getSpecialMeta, SPECIAL_SONG_META } from '../data/specialMeta.js';
import { resolveSongMedia } from '../services/musicResolver.js';
import { filterSongsForOffline } from '../services/offlineCache.js';

function getPlayableSongs(packs: PackId[], eraFilter: EraFilter): SongEntry[] {
  return filterSongsForOffline(getSongsForPacks(packs, eraFilter));
}
import {
  checkCardWin,
  generateBalancedBingoCard,
  getCardProgress,
  getOneAwayCategory,
  hasUnmarkedCategoryCell,
  isOneAwayFromBingo,
} from '../utils/bingo.js';
import { evaluateAnswer, normalizeAnswerText } from '../utils/matcher.js';

interface InternalPlayer {
  id: string;
  joinSeq: number;
  sessionToken: string;
  clientIp: string | null;
  socketId: string | null;
  name: string;
  isHost: boolean;
  connected: boolean;
  card: BingoCard;
  winningLine: WinningLine | null;
  winningLines: WinningLine[];
  correctCount: number;
  totalAnsweredCount: number;
  currentStreak: number;
  bestStreak: number;
  correctTimeSumMs: number;
  correctTimedCount: number;
  oneAwayAnnounced: boolean;
}

interface InternalAnswer {
  rawAnswer: string;
  submittedAt: number;
  autoCorrect: boolean;
  isCorrect: boolean;
  gmOverridden: boolean;
}

interface InternalRound {
  roundNumber: number;
  category: CategoryId;
  forcedByHost: boolean;
  song: SongEntry;
  artworkUrl: string | null;
  audioReady: boolean;
  spinStartedAt: number;
  spinEndsAt: number;
  playStartedAt: number | null;
  playEndsAt: number | null;
  markEndsAt: number | null;
  autoNextEndsAt: number | null;
  answers: Map<string, InternalAnswer>;
  markedPlayers: Set<string>;
}

interface InternalRoom {
  code: string;
  phase: GamePhase;
  settings: RoomSettings;
  players: Map<string, InternalPlayer>; // keyed by playerId
  departedPlayers: Map<string, InternalPlayer>; // keyed by sessionToken (preserves card & score if they rejoin mid-game)
  bannedSessionTokens: Set<string>;
  bannedIps: Set<string>;
  deck: SongEntry[];
  recentCategories: CategoryId[];
  currentRound: InternalRound | null;
  roundHistory: RoundHistoryEntry[];
  forcedNextCategory: CategoryId | null;
  winnerIds: string[];
  awards: EndGameAward[];
  chatMessages: ChatMessage[];
  chatRateBuckets: Map<string, number[]>;
  reactionRateBuckets: Map<string, number[]>;
  nextJoinSeq: number;
  lastActivityAt: number;
  spinTimer: NodeJS.Timeout | null;
  playTimer: NodeJS.Timeout | null;
  markTimer: NodeJS.Timeout | null;
  autoNextTimer: NodeJS.Timeout | null;
  hostDisconnectTimer: NodeJS.Timeout | null;
}

const DEFAULT_SETTINGS: RoomSettings = {
  difficulty: 'expert',
  packs: ['international', 'spanish'],
  audioMode: 'all',
  chatEnabled: true,
  autoNextRound: false,
  roundDurationSec: 35,
  winMode: 'one_line',
  eraFilter: 'all',
};

const VALID_PACK_IDS: PackId[] = MUSIC_PACKS.map((p) => p.id);

export function isChatSpoiler(
  text: string,
  category: CategoryId,
  song: SongEntry
): boolean {
  if (evaluateAnswer(category, text, song)) return true;
  if (evaluateAnswer('title', text, song)) return true;
  if (evaluateAnswer('artist', text, song)) return true;
  if (SPECIAL_SONG_META[song.id]) {
    if (evaluateAnswer('work_title', text, song)) return true;
    if (evaluateAnswer('lead_star', text, song)) return true;
  }

  const normMsg = normalizeAnswerText(text);
  if (normMsg.length >= 4) {
    const titleCandidates = [song.title, ...(song.titleAliases ?? [])];
    for (const c of titleCandidates) {
      const nc = normalizeAnswerText(c);
      if (nc.length >= 4 && normMsg.includes(nc)) return true;
    }
    const artistCandidates = [song.artist, ...(song.artistAliases ?? [])];
    for (const c of artistCandidates) {
      const nc = normalizeAnswerText(c);
      if (nc.length >= 4 && normMsg.includes(nc)) return true;
    }
  }

  // Block shouting the exact 4-digit year in year/decade rounds
  if (
    (category === 'exact_year' ||
      category === 'year_pm2' ||
      category === 'year_pm3' ||
      category === 'year_pm4' ||
      category === 'decade') &&
    text.includes(String(song.year))
  ) {
    return true;
  }

  return false;
}

const SPIN_DURATION_MS = 8000; // 4.8s roulette spin + 3.2s bold category reveal
const MARK_DURATION_MS = 20000; // 20s window to pick a bingo cell after reveal
const AUTO_NEXT_DELAY_MS = 3000; // 3s countdown when autoNextRound is enabled
const HOST_DISCONNECT_GRACE_MS = 4000; // 4s grace for quick refresh before auto-transferring host
const MAX_CHAT_HISTORY = 100;
const MAX_CHAT_LENGTH = 200;
const CHAT_RATE_WINDOW_MS = 5000;
const CHAT_RATE_MAX_MSGS = 3;
const REACTION_RATE_WINDOW_MS = 4000;
const REACTION_RATE_MAX = 4;
const REACTION_MIN_GAP_MS = 450;
const VALID_REACTIONS = new Set<string>(REACTION_EMOJIS);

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
    if (room.autoNextTimer) {
      clearTimeout(room.autoNextTimer);
      room.autoNextTimer = null;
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

  private emitRoomNotice(
    room: InternalRoom,
    message: string,
    code?: RoomNoticeCode,
    params?: Record<string, string>
  ): void {
    this.io.to(room.code).emit('room:notice', { message, code, params });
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
    return getCategoriesForRoom(room.settings.difficulty, room.settings.packs);
  }

  private sanitizeSettings(partial?: Partial<RoomSettings>): RoomSettings {
    const difficulty = partial?.difficulty === 'easy' ? 'easy' : 'expert';
    const rawPacks = (partial?.packs ?? DEFAULT_SETTINGS.packs).filter((p): p is PackId =>
      VALID_PACK_IDS.includes(p)
    );
    // Special packs are strictly single-select and never mixed with standard packs
    const specialPack = [...rawPacks].reverse().find((p) => isSpecialPack(p));
    const packs: PackId[] = specialPack
      ? [specialPack]
      : rawPacks.length > 0
      ? rawPacks
      : ['international'];
    const audioMode = partial?.audioMode === 'host_only' ? 'host_only' : 'all';
    const chatEnabled =
      typeof partial?.chatEnabled === 'boolean'
        ? partial.chatEnabled
        : audioMode !== 'host_only';
    const autoNextRound = Boolean(partial?.autoNextRound);
    const duration = Number(partial?.roundDurationSec);
    const roundDurationSec =
      Number.isFinite(duration) && duration >= 15 && duration <= 60
        ? Math.round(duration)
        : DEFAULT_SETTINGS.roundDurationSec;
    const winMode: WinMode =
      partial?.winMode === 'two_lines' || partial?.winMode === 'full_card'
        ? partial.winMode
        : 'one_line';
    const eraFilter: EraFilter =
      partial?.eraFilter === 'classic' || partial?.eraFilter === 'modern'
        ? partial.eraFilter
        : 'all';

    return {
      difficulty,
      packs: packs.length > 0 ? packs : ['international'],
      audioMode,
      chatEnabled,
      autoNextRound,
      roundDurationSec,
      winMode,
      eraFilter,
    };
  }

  public getRoomState(room: InternalRoom, includeChat = true): RoomPublicState {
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

      const avgCorrectTimeSec =
        p.correctTimedCount > 0
          ? Number((p.correctTimeSumMs / p.correctTimedCount / 1000).toFixed(1))
          : null;

      players.push({
        id: p.id,
        name: p.name,
        isHost: p.isHost,
        connected: p.connected,
        card: p.card,
        markedCount: progress.markedCount,
        bestLineCount: progress.bestLineCount,
        completedLinesCount: progress.completedLinesCount,
        winningLine: p.winningLine,
        winningLines: p.winningLines,
        oneAwayCategory: getOneAwayCategory(p.card, room.settings.winMode),
        hasAnsweredCurrentRound: Boolean(ans),
        canMarkThisRound: canMark,
        hasMarkedThisRound: hasMarked,
        correctCount: p.correctCount,
        totalAnsweredCount: p.totalAnsweredCount,
        avgCorrectTimeSec,
        currentStreak: p.currentStreak,
        bestStreak: p.bestStreak,
      });
    }

    // Fair ranking: winners first, then completed lines, best line, marked cells,
    // correct answers, and fastest average time (never pinning the host to #1!)
    players.sort((a, b) => {
      const aWon = room.winnerIds.includes(a.id) ? 1 : 0;
      const bWon = room.winnerIds.includes(b.id) ? 1 : 0;
      if (aWon !== bWon) return bWon - aWon;
      if (b.completedLinesCount !== a.completedLinesCount) {
        return b.completedLinesCount - a.completedLinesCount;
      }
      if (b.bestLineCount !== a.bestLineCount) return b.bestLineCount - a.bestLineCount;
      if (b.markedCount !== a.markedCount) return b.markedCount - a.markedCount;
      if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
      const aTime = a.avgCorrectTimeSec ?? Number.POSITIVE_INFINITY;
      const bTime = b.avgCorrectTimeSec ?? Number.POSITIVE_INFINITY;
      if (aTime !== bTime) return aTime - bTime;
      return a.name.localeCompare(b.name);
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

      const specialMeta = SPECIAL_SONG_META[round.song.id]
        ? getSpecialMeta(round.song)
        : null;

      currentRound = {
        roundNumber: round.roundNumber,
        category: round.category,
        forcedByHost: round.forcedByHost,
        spinStartedAt: round.spinStartedAt,
        spinEndsAt: round.spinEndsAt,
        playStartedAt: round.playStartedAt,
        playEndsAt: round.playEndsAt,
        markEndsAt: round.markEndsAt,
        autoNextEndsAt: round.autoNextEndsAt,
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
              ...(specialMeta
                ? {
                    workTitle: specialMeta.workTitle,
                    leadStar: specialMeta.leadStar,
                    mediaFormat: specialMeta.mediaFormat,
                    country: specialMeta.country,
                    gameOrigin: specialMeta.gameOrigin,
                    eurovisionCountry: specialMeta.eurovisionCountry,
                    eurovisionWinner: specialMeta.eurovisionWinner,
                    classicalCentury: specialMeta.classicalCentury,
                    composerCountry: specialMeta.composerCountry,
                    tvKind: specialMeta.tvKind,
                    christmasKind: specialMeta.christmasKind,
                    christmasLang: specialMeta.christmasLang,
                  }
                : {}),
            }
          : null,
        answers: revealedAnswers,
      };
    }

    const state: RoomPublicState = {
      code: room.code,
      phase: room.phase,
      settings: room.settings,
      players,
      currentRound,
      roundHistory: room.roundHistory,
      forcedNextCategory: room.forcedNextCategory,
      winnerIds: room.winnerIds,
      awards: room.awards,
      serverTime: Date.now(),
      remainingSongsInDeck: room.deck.length,
    };
    if (includeChat) {
      state.chatMessages = room.chatMessages;
    }
    return state;
  }

  private broadcastRoom(room: InternalRoom): void {
    room.lastActivityAt = Date.now();
    this.io.to(room.code).emit('room:state', this.getRoomState(room, false));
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
    settingsInput?: Partial<RoomSettings>,
    clientIp: string | null = null
  ): RoomActionResult {
    const cleanName = playerName.trim().slice(0, 20);
    if (cleanName.length < 2) {
      return { ok: false, error: 'Tu apodo debe tener al menos 2 caracteres.' };
    }

    const code = this.generateRoomCode();
    const settings = this.sanitizeSettings(settingsInput);
    const categories = getCategoriesForRoom(settings.difficulty, settings.packs);
    const playerId = crypto.randomUUID();

    const hostPlayer: InternalPlayer = {
      id: playerId,
      joinSeq: 1,
      sessionToken,
      clientIp,
      socketId,
      name: cleanName,
      isHost: true,
      connected: true,
      card: generateBalancedBingoCard(categories),
      winningLine: null,
      winningLines: [],
      correctCount: 0,
      totalAnsweredCount: 0,
      currentStreak: 0,
      bestStreak: 0,
      correctTimeSumMs: 0,
      correctTimedCount: 0,
      oneAwayAnnounced: false,
    };

    const room: InternalRoom = {
      code,
      phase: 'lobby',
      settings,
      players: new Map([[playerId, hostPlayer]]),
      departedPlayers: new Map(),
      bannedSessionTokens: new Set(),
      bannedIps: new Set(),
      deck: shuffle(getPlayableSongs(settings.packs, settings.eraFilter)),
      recentCategories: [],
      currentRound: null,
      roundHistory: [],
      forcedNextCategory: null,
      winnerIds: [],
      awards: [],
      chatMessages: [],
      chatRateBuckets: new Map(),
      reactionRateBuckets: new Map(),
      nextJoinSeq: 2,
      lastActivityAt: Date.now(),
      spinTimer: null,
      playTimer: null,
      markTimer: null,
      autoNextTimer: null,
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
    sessionToken: string,
    clientIp: string | null = null
  ): RoomActionResult {
    const code = roomCodeInput.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `No existe ninguna sala con el código "${code}".` };
    }

    if (
      room.bannedSessionTokens.has(sessionToken) ||
      (clientIp && room.bannedIps.has(clientIp))
    ) {
      return {
        ok: false,
        error: 'Has sido expulsado de esta sala y no puedes volver a entrar.',
      };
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
      existingBySession.clientIp = clientIp ?? existingBySession.clientIp;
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
      restored.clientIp = clientIp ?? restored.clientIp;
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
      clientIp,
      socketId,
      name: cleanName,
      isHost: false,
      connected: true,
      card: generateBalancedBingoCard(this.getActiveCategories(room)),
      winningLine: null,
      winningLines: [],
      correctCount: 0,
      totalAnsweredCount: 0,
      currentStreak: 0,
      bestStreak: 0,
      correctTimeSumMs: 0,
      correctTimedCount: 0,
      oneAwayAnnounced: false,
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
    sessionToken: string,
    clientIp: string | null = null
  ): RoomActionResult {
    const code = roomCodeInput.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'La sala ya no existe.' };
    }
    if (
      room.bannedSessionTokens.has(sessionToken) ||
      (clientIp && room.bannedIps.has(clientIp))
    ) {
      return {
        ok: false,
        error: 'Has sido expulsado de esta sala y no puedes volver a entrar.',
      };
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
    existing.clientIp = clientIp ?? existing.clientIp;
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
      return { ok: false, error: 'Solo el anfitrión puede cambiar los ajustes.' };
    }

    // Live-editable settings (chatEnabled & audioMode) work in ANY phase!
    const isLiveOnlyUpdate =
      partial.difficulty === undefined &&
      partial.packs === undefined &&
      partial.roundDurationSec === undefined &&
      partial.winMode === undefined &&
      partial.eraFilter === undefined;

    if (room.phase !== 'lobby' && !isLiveOnlyUpdate) {
      return { ok: false, error: 'Esos ajustes solo se pueden cambiar antes de empezar.' };
    }

    // Switching to Modo salón (host_only) disables chat by default unless explicitly specified
    const mergedPartial: Partial<RoomSettings> = { ...room.settings, ...partial };
    if (
      partial.audioMode !== undefined &&
      partial.audioMode !== room.settings.audioMode &&
      partial.chatEnabled === undefined
    ) {
      mergedPartial.chatEnabled = partial.audioMode !== 'host_only';
    }

    const prevCatsKey = this.getActiveCategories(room).join(',');
    const prevChatEnabled = room.settings.chatEnabled;
    room.settings = this.sanitizeSettings(mergedPartial);
    const nextCatsKey = this.getActiveCategories(room).join(',');

    if (room.phase === 'lobby') {
      room.deck = shuffle(
        getPlayableSongs(room.settings.packs, room.settings.eraFilter)
      );
      if (prevCatsKey !== nextCatsKey) {
        const cats = this.getActiveCategories(room);
        for (const p of room.players.values()) {
          p.card = generateBalancedBingoCard(cats);
        }
      }
    }

    this.broadcastRoom(room);
    if (prevChatEnabled !== room.settings.chatEnabled && room.phase !== 'lobby') {
      this.emitRoomNotice(
        room,
        room.settings.chatEnabled
          ? '💬 El anfitrión ha activado el chat.'
          : '🔕 El anfitrión ha desactivado el chat.',
        room.settings.chatEnabled ? 'chat_enabled' : 'chat_disabled'
      );
    }
    if (partial.autoNextRound !== undefined) {
      if (room.settings.autoNextRound) {
        this.maybeScheduleAutoNext(room);
      } else {
        this.cancelAutoNext(room);
      }
      this.broadcastRoom(room);
    }
    return { ok: true, state: this.getRoomState(room) };
  }

  public forceNextCategory(
    socketId: string,
    categoryId: CategoryId | null
  ): RoomActionResult {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return { ok: false, error: 'No estás en ninguna sala.' };

    const room = this.rooms.get(ref.roomCode);
    if (!room) return { ok: false, error: 'Sala no encontrada.' };

    const player = room.players.get(ref.playerId);
    if (!player?.isHost) {
      return { ok: false, error: 'Solo el anfitrión puede fijar la categoría.' };
    }

    if (categoryId === null) {
      room.forcedNextCategory = null;
      this.broadcastRoom(room);
      return { ok: true };
    }

    const activeCats = this.getActiveCategories(room);
    if (!activeCats.includes(categoryId)) {
      return { ok: false, error: 'Esa categoría no está activa en esta partida.' };
    }

    room.forcedNextCategory = categoryId;
    this.broadcastRoom(room);
    return { ok: true };
  }

  private getPendingMarkers(room: InternalRoom): InternalPlayer[] {
    const round = room.currentRound;
    if (!round || room.phase !== 'reveal') return [];
    if (!round.markEndsAt || Date.now() >= round.markEndsAt) return [];
    return Array.from(room.players.values()).filter((p) => {
      if (!p.connected) return false;
      const ans = round.answers.get(p.id);
      return (
        Boolean(ans?.isCorrect) &&
        !round.markedPlayers.has(p.id) &&
        hasUnmarkedCategoryCell(p.card, round.category)
      );
    });
  }

  private cancelAutoNext(room: InternalRoom): void {
    if (room.autoNextTimer) {
      clearTimeout(room.autoNextTimer);
      room.autoNextTimer = null;
    }
    if (room.currentRound) {
      room.currentRound.autoNextEndsAt = null;
    }
  }

  private maybeScheduleAutoNext(room: InternalRoom): void {
    this.cancelAutoNext(room);
    if (!room.settings.autoNextRound || room.phase !== 'reveal' || !room.currentRound) {
      return;
    }
    if (this.getPendingMarkers(room).length > 0) return;

    const round = room.currentRound;
    round.autoNextEndsAt = Date.now() + AUTO_NEXT_DELAY_MS;
    room.autoNextTimer = setTimeout(() => {
      room.autoNextTimer = null;
      if (
        room.phase === 'reveal' &&
        room.currentRound === round &&
        room.settings.autoNextRound &&
        this.getPendingMarkers(room).length === 0
      ) {
        round.autoNextEndsAt = null;
        void this.launchRound(room);
      }
    }, AUTO_NEXT_DELAY_MS);
  }

  private emitBotComment(room: InternalRoom, text: string): void {
    const msg: ChatMessage = {
      id: crypto.randomUUID(),
      playerId: 'bot',
      playerName: '🤖 DJ Bot',
      text,
      createdAt: Date.now(),
      isBot: true,
    };
    room.chatMessages.push(msg);
    if (room.chatMessages.length > MAX_CHAT_HISTORY) {
      room.chatMessages = room.chatMessages.slice(-MAX_CHAT_HISTORY);
    }
    this.io.to(room.code).emit('chat:message', msg);
    if (!room.settings.chatEnabled) {
      this.emitRoomNotice(room, `🤖 ${text}`);
    }
  }

  private emitRoundBotCommentary(room: InternalRoom, round: InternalRound): void {
    const players = Array.from(room.players.values()).filter((p) => p.connected);
    if (players.length === 0) return;

    const answered = players
      .map((p) => ({ p, ans: round.answers.get(p.id) }))
      .filter((x): x is { p: InternalPlayer; ans: InternalAnswer } => Boolean(x.ans));
    const correct = answered.filter((x) => x.ans.isCorrect);
    const wrong = answered.filter((x) => !x.ans.isCorrect);
    const noAnswer = players.filter((p) => !round.answers.has(p.id));

    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

    if (correct.length === 0) {
      this.emitBotComment(
        room,
        pick([
          'Cero aciertos… ¿seguro que no tenéis el sonido muteado? 🙃',
          'Silencio incómodo en la sala. Ni una sola buena. 👏',
          'Madre mía qué nivelazo, no la ha pillado ni el tato. 💀',
        ])
      );
      return;
    }

    if (correct.length === players.length && players.length >= 2) {
      this.emitBotComment(
        room,
        pick([
          '¡Pleno! A ver si os subo la dificultad porque esto está demasiado fácil. 😎',
          'Todo el mundo acierta… qué bonito, qué tierno, casi me emociono. 🙄',
        ])
      );
      return;
    }

    const candidates: string[] = [];
    if (round.playStartedAt && correct.length >= 1) {
      const sortedFast = [...correct].sort((a, b) => a.ans.submittedAt - b.ans.submittedAt);
      const fastest = sortedFast[0];
      const fastSec = ((fastest.ans.submittedAt - round.playStartedAt) / 1000).toFixed(1).replace('.', ',');
      candidates.push(
        `⚡ ${fastest.p.name} ha volado (${fastSec}s). ¿O estaba mirando la pantalla desde ayer?`,
        `🏆 Punto exprés para ${fastest.p.name} en ${fastSec}s. Los demás aún procesando la primera nota.`
      );
    }

    if (round.playStartedAt && answered.length >= 2) {
      const sortedSlow = [...answered].sort((a, b) => b.ans.submittedAt - a.ans.submittedAt);
      const slowest = sortedSlow[0];
      const slowSec = ((slowest.ans.submittedAt - round.playStartedAt) / 1000).toFixed(1).replace('.', ',');
      candidates.push(
        `🐢 ${slowest.p.name} se ha tomado ${slowSec}s de reflexión profunda… ¡ni para una tesis!`,
        `⏳ Menos mal que había tiempo, ¿eh ${slowest.p.name}? (${slowSec}s para responder).`
      );
    }

    if (noAnswer.length > 0) {
      const sleepy = pick(noAnswer).name;
      candidates.push(
        `💤 ¿Hola? ¿${sleepy}? Se ha acabado el tiempo y seguimos esperando señales de vida.`,
        `🍿 ${sleepy} ha decidido jugar en modo espectador esta ronda.`
      );
    }

    if (wrong.length > 0) {
      const missed = pick(wrong).p.name;
      candidates.push(
        `😬 Buena imaginación, ${missed}, pero eso no era ni parecido.`,
        `🎤 ${missed} ha intentado inventarse la respuesta con mucha fe. Se aprecia el intento.`
      );
    }

    if (candidates.length > 0) {
      this.emitBotComment(room, pick(candidates));
    }
  }

  private emitEndGameBotCommentary(room: InternalRoom): void {
    const players = Array.from(room.players.values());
    if (players.length === 0) return;

    const winners = players.filter((p) => room.winnerIds.includes(p.id));
    const winnerNames = winners.map((w) => w.name).join(' y ');
    if (winnerNames) {
      this.emitBotComment(
        room,
        `🎉 ¡Felicidades a ${winnerNames}! Aplauso lento… ya podéis presumir toda la semana.`
      );
    }

    const withStats = players.filter((p) => p.totalAnsweredCount >= 2);
    if (withStats.length >= 2) {
      const worstAcc = [...withStats].sort(
        (a, b) =>
          a.correctCount / a.totalAnsweredCount -
          b.correctCount / b.totalAnsweredCount
      )[0];
      const worstPct = Math.round(
        (worstAcc.correctCount / worstAcc.totalAnsweredCount) * 100
      );
      if (!room.winnerIds.includes(worstAcc.id) && worstPct < 70) {
        this.emitBotComment(
          room,
          `📉 Mención especial a ${worstAcc.name} con un glorioso ${worstPct}% de aciertos. Gracias por venir a participar. 🫶`
        );
      }

      const slowest = players
        .filter((p) => p.correctTimedCount >= 1)
        .map((p) => ({ p, avg: p.correctTimeSumMs / p.correctTimedCount }))
        .sort((a, b) => b.avg - a.avg)[0];
      if (slowest && !room.winnerIds.includes(slowest.p.id)) {
        const s = (slowest.avg / 1000).toFixed(1).replace('.', ',');
        this.emitBotComment(
          room,
          `🐌 El premio a los reflejos de perezoso es para ${slowest.p.name} (${s}s de media).`
        );
      }
    }
  }

  private buildRevealedSongSnapshot(round: InternalRound) {
    const audioUrl = round.audioReady ? `/api/audio/${round.song.id}` : null;
    const specialMeta = SPECIAL_SONG_META[round.song.id]
      ? getSpecialMeta(round.song)
      : null;
    return {
      id: round.song.id,
      title: round.song.title,
      artist: round.song.artist,
      year: round.song.year,
      decade: Math.floor(round.song.year / 10) * 10,
      artworkUrl: round.artworkUrl,
      audioUrl,
      ...(specialMeta
        ? {
            workTitle: specialMeta.workTitle,
            leadStar: specialMeta.leadStar,
            mediaFormat: specialMeta.mediaFormat,
            country: specialMeta.country,
            gameOrigin: specialMeta.gameOrigin,
            eurovisionCountry: specialMeta.eurovisionCountry,
            eurovisionWinner: specialMeta.eurovisionWinner,
            classicalCentury: specialMeta.classicalCentury,
            composerCountry: specialMeta.composerCountry,
            tvKind: specialMeta.tvKind,
            christmasKind: specialMeta.christmasKind,
            christmasLang: specialMeta.christmasLang,
          }
        : {}),
    };
  }

  private recordRoundHistory(room: InternalRoom, round: InternalRound): void {
    const answers: RevealedAnswer[] = Array.from(room.players.values()).map((p) => {
      const ans = round.answers.get(p.id);
      return {
        playerId: p.id,
        playerName: p.name,
        rawAnswer: ans?.rawAnswer ?? '',
        autoCorrect: ans?.autoCorrect ?? false,
        isCorrect: ans?.isCorrect ?? false,
        gmOverridden: ans?.gmOverridden ?? false,
      };
    });
    const entry: RoundHistoryEntry = {
      roundNumber: round.roundNumber,
      category: round.category,
      forcedByHost: round.forcedByHost,
      song: this.buildRevealedSongSnapshot(round),
      answers,
    };
    const existingIdx = room.roundHistory.findIndex(
      (h) => h.roundNumber === round.roundNumber
    );
    if (existingIdx >= 0) {
      room.roundHistory[existingIdx] = entry;
    } else {
      room.roundHistory.push(entry);
    }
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

    if (room.phase === 'reveal') {
      const pending = this.getPendingMarkers(room);
      if (pending.length > 0) {
        const names = pending.map((p) => p.name).join(', ');
        return {
          ok: false,
          error: `Espera a que marquen su casilla: ${names}`,
        };
      }
    }

    await this.launchRound(room);
    return { ok: true, state: this.getRoomState(room) };
  }

  private pickNextCategory(room: InternalRoom): { category: CategoryId; forcedByHost: boolean } {
    const categories = this.getActiveCategories(room);
    if (room.forcedNextCategory && categories.includes(room.forcedNextCategory)) {
      const forced = room.forcedNextCategory;
      room.forcedNextCategory = null;
      room.recentCategories.push(forced);
      return { category: forced, forcedByHost: true };
    }
    room.forcedNextCategory = null;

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
    return { category: chosen, forcedByHost: false };
  }

  private drawNextSong(room: InternalRoom): SongEntry {
    if (room.deck.length === 0) {
      room.deck = shuffle(
        getPlayableSongs(room.settings.packs, room.settings.eraFilter)
      );
    }
    return room.deck.pop()!;
  }

  private async launchRound(room: InternalRoom): Promise<void> {
    this.clearTimers(room);

    const nextRoundNumber = (room.currentRound?.roundNumber ?? 0) + 1;
    const { category, forcedByHost } = this.pickNextCategory(room);

    // Draw a song and start spinning immediately so UI feels snappy
    let song = this.drawNextSong(room);
    const now = Date.now();

    const round: InternalRound = {
      roundNumber: nextRoundNumber,
      category,
      forcedByHost,
      song,
      artworkUrl: null,
      audioReady: false,
      spinStartedAt: now,
      spinEndsAt: now + SPIN_DURATION_MS,
      playStartedAt: null,
      playEndsAt: null,
      markEndsAt: null,
      autoNextEndsAt: null,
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
      }, durationMs + 800); // 800ms grace so client auto-submit at 0s always lands in time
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
      submittedAt: Date.now(),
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
    this.cancelAutoNext(room);
    room.markTimer = setTimeout(() => {
      if (room.phase === 'reveal' && room.currentRound === round) {
        round.markEndsAt = null;
        room.markTimer = null;
        this.maybeScheduleAutoNext(room);
        this.broadcastRoom(room);
      }
    }, MARK_DURATION_MS);
  }

  private revealRound(room: InternalRoom): void {
    this.clearTimers(room);
    if (!room.currentRound) return;

    const round = room.currentRound;
    for (const p of room.players.values()) {
      const ans = round.answers.get(p.id);
      if (ans) {
        p.totalAnsweredCount += 1;
        if (ans.isCorrect) {
          p.correctCount += 1;
          p.currentStreak += 1;
          if (p.currentStreak > p.bestStreak) p.bestStreak = p.currentStreak;
          if (round.playStartedAt) {
            const elapsed = Math.max(200, ans.submittedAt - round.playStartedAt);
            p.correctTimeSumMs += elapsed;
            p.correctTimedCount += 1;
          }
        } else {
          p.currentStreak = 0;
        }
      } else if (p.connected) {
        p.currentStreak = 0;
      }
    }

    room.phase = 'reveal';
    this.recordRoundHistory(room, round);
    this.startMarkWindow(room);
    this.maybeScheduleAutoNext(room);
    this.emitRoundBotCommentary(room, round);
    this.broadcastRoom(room);
  }

  private computeEndGameAwards(room: InternalRoom): EndGameAward[] {
    const awards: EndGameAward[] = [];
    const list = Array.from(room.players.values());

    // 1. Fastest average correct answer
    const timed = list
      .filter((p) => p.correctTimedCount >= 1)
      .map((p) => ({
        player: p,
        avgMs: p.correctTimeSumMs / p.correctTimedCount,
      }))
      .sort((a, b) => a.avgMs - b.avgMs);
    if (timed[0]) {
      const avgSec = Number((timed[0].avgMs / 1000).toFixed(1));
      const sec = avgSec.toFixed(1).replace('.', ',');
      awards.push({
        id: 'fastest',
        emoji: '⚡',
        title: 'El más rápido',
        playerName: timed[0].player.name,
        detail: `${sec}s de media`,
        value: avgSec,
      });
    }

    // 2. Highest accuracy %
    const accurate = list
      .filter((p) => p.totalAnsweredCount >= 1 && p.correctCount >= 1)
      .map((p) => ({
        player: p,
        pct: Math.round((p.correctCount / p.totalAnsweredCount) * 100),
      }))
      .sort((a, b) => b.pct - a.pct || b.player.correctCount - a.player.correctCount);
    if (accurate[0]) {
      awards.push({
        id: 'accuracy',
        emoji: '🎯',
        title: 'Mejor puntería',
        playerName: accurate[0].player.name,
        detail: `${accurate[0].pct}% de aciertos`,
        value: accurate[0].pct,
      });
    }

    // 3. Best consecutive streak
    const streaks = list
      .filter((p) => p.bestStreak >= 2)
      .sort((a, b) => b.bestStreak - a.bestStreak);
    if (streaks[0]) {
      awards.push({
        id: 'streak',
        emoji: '🔥',
        title: 'Racha imparable',
        playerName: streaks[0].name,
        detail: `${streaks[0].bestStreak} seguidos`,
        value: streaks[0].bestStreak,
      });
    }

    return awards;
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

    // Re-open or refresh the 20s marking timer if GM just approved an answer
    if (ans.isCorrect) {
      this.startMarkWindow(room);
    } else {
      this.maybeScheduleAutoNext(room);
    }

    this.recordRoundHistory(room, round);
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
      return { ok: false, error: 'Se acabó el tiempo de 20 segundos para marcar.' };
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

    const { won, lines } = checkCardWin(player.card, room.settings.winMode);
    player.winningLines = lines;
    player.winningLine = lines[0] ?? null;

    if (won) {
      if (!room.winnerIds.includes(player.id)) {
        room.winnerIds.push(player.id);
      }
      room.awards = this.computeEndGameAwards(room);
      room.phase = 'finished';
      this.clearTimers(room);
      this.emitEndGameBotCommentary(room);
    } else {
      // Alert the whole room when someone is 1 cell away from BINGO!
      if (
        !player.oneAwayAnnounced &&
        isOneAwayFromBingo(player.card, room.settings.winMode)
      ) {
        player.oneAwayAnnounced = true;
        this.emitRoomNotice(
          room,
          `🔥 ¡A ${player.name} solo le falta 1 casilla para BINGO!`,
          'one_away_bingo',
          { player: player.name }
        );
      }

      // If everyone eligible has now marked, end the 20s timer early & trigger auto-next!
      const stillPending = this.getPendingMarkers(room);
      if (stillPending.length === 0) {
        if (room.markTimer) {
          clearTimeout(room.markTimer);
          room.markTimer = null;
        }
        round.markEndsAt = null;
        this.maybeScheduleAutoNext(room);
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
    room.roundHistory = [];
    room.forcedNextCategory = null;
    room.winnerIds = [];
    room.awards = [];
    room.recentCategories = [];
    room.departedPlayers.clear();
    room.deck = shuffle(
      getPlayableSongs(room.settings.packs, room.settings.eraFilter)
    );

    const cats = this.getActiveCategories(room);
    for (const p of room.players.values()) {
      p.card = generateBalancedBingoCard(cats);
      p.winningLine = null;
      p.winningLines = [];
      p.correctCount = 0;
      p.totalAnsweredCount = 0;
      p.currentStreak = 0;
      p.bestStreak = 0;
      p.correctTimeSumMs = 0;
      p.correctTimedCount = 0;
      p.oneAwayAnnounced = false;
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

    if (!room.settings.chatEnabled) {
      return { ok: false, error: 'El chat está desactivado en esta sala.' };
    }

    const text = sanitizeChatText(rawText);
    if (!text) {
      return { ok: false, error: 'Escribe un mensaje antes de enviar.' };
    }

    // Anti-spoiler guard while a song is actively playing
    if (
      room.phase === 'playing' &&
      room.currentRound &&
      isChatSpoiler(text, room.currentRound.category, room.currentRound.song)
    ) {
      return {
        ok: false,
        error: '🤫 ¡Sin spoilers mientras suena la canción!',
      };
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

  public sendReaction(socketId: string, rawEmoji: unknown): RoomActionResult {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return { ok: false, error: 'No estás en ninguna sala.' };

    const room = this.rooms.get(ref.roomCode);
    if (!room) return { ok: false, error: 'Sala no encontrada.' };

    const player = room.players.get(ref.playerId);
    if (!player) return { ok: false, error: 'Jugador no encontrado.' };

    if (typeof rawEmoji !== 'string' || !VALID_REACTIONS.has(rawEmoji)) {
      return { ok: false, error: 'Reacción no válida.' };
    }

    const now = Date.now();
    const recent = (room.reactionRateBuckets.get(player.id) ?? []).filter(
      (ts) => now - ts < REACTION_RATE_WINDOW_MS
    );
    const lastTs = recent[recent.length - 1] ?? 0;
    if (now - lastTs < REACTION_MIN_GAP_MS || recent.length >= REACTION_RATE_MAX) {
      return { ok: false };
    }
    recent.push(now);
    room.reactionRateBuckets.set(player.id, recent);

    const event: RoomReactionEvent = {
      id: crypto.randomUUID(),
      playerId: player.id,
      playerName: player.name,
      emoji: rawEmoji as ReactionEmoji,
      createdAt: now,
    };

    room.lastActivityAt = now;
    this.io.to(room.code).emit('room:reaction', event);
    return { ok: true };
  }

  public setChatTyping(socketId: string, isTyping: boolean): void {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return;

    const room = this.rooms.get(ref.roomCode);
    if (!room || !room.settings.chatEnabled) return;

    const player = room.players.get(ref.playerId);
    if (!player) return;

    const payload: ChatTypingEvent = {
      playerId: player.id,
      playerName: player.name,
      isTyping: Boolean(isTyping),
    };
    this.io.to(room.code).emit('chat:typing', payload);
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
        `👑 ${currentHost.name} está desconectado. ${nextHost.name} es ahora el anfitrión.`,
        'host_disconnected_handover',
        { prev: currentHost.name, next: nextHost.name }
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
      `👑 ${currentHost.name} ha cedido el mando a ${target.name}.`,
      'host_transferred',
      { prev: currentHost.name, next: target.name }
    );
    return { ok: true };
  }

  public kickAndBanPlayer(
    socketId: string,
    targetPlayerId: string
  ): RoomActionResult {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return { ok: false, error: 'No estás en ninguna sala.' };

    const room = this.rooms.get(ref.roomCode);
    if (!room) return { ok: false, error: 'Sala no encontrada.' };

    const host = room.players.get(ref.playerId);
    if (!host?.isHost) {
      return { ok: false, error: 'Solo el anfitrión puede expulsar jugadores.' };
    }

    const target = room.players.get(targetPlayerId);
    if (!target || target.id === host.id) {
      return { ok: false, error: 'Jugador inválido.' };
    }

    // Ban by sessionToken always, and by IP if distinct from host (protects friends on same Wi-Fi)
    room.bannedSessionTokens.add(target.sessionToken);
    if (target.clientIp && target.clientIp !== host.clientIp) {
      room.bannedIps.add(target.clientIp);
    }

    const targetSocketId = target.socketId;
    const targetName = target.name;

    room.players.delete(target.id);
    room.departedPlayers.delete(target.sessionToken);
    if (targetSocketId) {
      this.socketIndex.delete(targetSocketId);
      const targetSocket = this.io.sockets.sockets.get(targetSocketId);
      if (targetSocket) {
        targetSocket.emit('room:kicked', {
          reason: 'Has sido expulsado de la sala por el anfitrión.',
        });
        targetSocket.leave(room.code);
      }
    }

    this.broadcastRoom(room);
    this.emitRoomNotice(
      room,
      `🚫 ${targetName} ha sido expulsado de la sala.`,
      'player_kicked',
      { player: targetName }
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
          `👑 ${leavingName} salió de la sala. ${nextHost.name} es ahora el anfitrión.`,
          'host_left_handover',
          { prev: leavingName, next: nextHost.name }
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
          `👑 ${disconnectedHostName} se ha desconectado. ${nextHost.name} es ahora el anfitrión.`,
          'host_disconnected_handover',
          { prev: disconnectedHostName, next: nextHost.name }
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
