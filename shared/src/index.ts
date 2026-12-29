export type DifficultyMode = 'expert' | 'easy';

export type AudioMode = 'all' | 'host_only';

export type WinMode = 'one_line' | 'two_lines' | 'full_card';

export type EraFilter = 'all' | 'classic' | 'modern';

export type PackId =
  | 'international'
  | 'spanish'
  | 'rock'
  | 'fiesta'
  | 'retro80s90s'
  | 'disney'
  | 'anime'
  | 'videogames'
  | 'movies'
  | 'soundtracks';

export type CategoryId =
  | 'title'
  | 'artist'
  | 'exact_year'
  | 'year_pm3'
  | 'decade'
  | 'before_2000'
  | 'year_pm4'
  | 'year_pm2';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  shortLabel: string;
  prompt: string;
  hint: string;
  colorHex: string;
  colorName: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
  glowColor: string;
  inputType: 'text' | 'year_wheel' | 'decade_wheel' | 'before_2000';
}

export const CATEGORIES: Record<CategoryId, CategoryMeta> = {
  title: {
    id: 'title',
    label: 'Título',
    shortLabel: 'TÍTULO',
    prompt: '¿Cuál es el título de la canción?',
    hint: 'No te preocupes por tildes o pequeñas erratas',
    colorHex: '#ec4899',
    colorName: 'Rosa',
    bgClass: 'bg-pink-500',
    borderClass: 'border-pink-400',
    textClass: 'text-pink-300',
    glowColor: 'rgba(236, 72, 153, 0.55)',
    inputType: 'text',
  },
  artist: {
    id: 'artist',
    label: 'Artista / Grupo',
    shortLabel: 'ARTISTA',
    prompt: '¿Quién canta o toca esta canción?',
    hint: 'Nombre del cantante, banda o compositor',
    colorHex: '#06b6d4',
    colorName: 'Cian',
    bgClass: 'bg-cyan-500',
    borderClass: 'border-cyan-400',
    textClass: 'text-cyan-300',
    glowColor: 'rgba(6, 182, 212, 0.55)',
    inputType: 'text',
  },
  exact_year: {
    id: 'exact_year',
    label: 'Año exacto',
    shortLabel: 'AÑO',
    prompt: '¿En qué año exacto salió?',
    hint: 'Gira las ruedas para clavar el año',
    colorHex: '#f59e0b',
    colorName: 'Ámbar',
    bgClass: 'bg-amber-500',
    borderClass: 'border-amber-400',
    textClass: 'text-amber-300',
    glowColor: 'rgba(245, 158, 11, 0.55)',
    inputType: 'year_wheel',
  },
  year_pm3: {
    id: 'year_pm3',
    label: 'Año (±3)',
    shortLabel: '±3 AÑOS',
    prompt: '¿En qué año salió? (Margen ±3 años)',
    hint: 'Tienes 3 años de margen arriba o abajo',
    colorHex: '#10b981',
    colorName: 'Verde',
    bgClass: 'bg-emerald-500',
    borderClass: 'border-emerald-400',
    textClass: 'text-emerald-300',
    glowColor: 'rgba(16, 185, 129, 0.55)',
    inputType: 'year_wheel',
  },
  decade: {
    id: 'decade',
    label: 'Década',
    shortLabel: 'DÉCADA',
    prompt: '¿De qué década es esta canción?',
    hint: 'Elige la década (60s, 70s, 80s...)',
    colorHex: '#8b5cf6',
    colorName: 'Violeta',
    bgClass: 'bg-violet-500',
    borderClass: 'border-violet-400',
    textClass: 'text-violet-300',
    glowColor: 'rgba(139, 92, 246, 0.55)',
    inputType: 'decade_wheel',
  },
  before_2000: {
    id: 'before_2000',
    label: '¿Antes del 2000?',
    shortLabel: '<2000?',
    prompt: '¿Salió antes del año 2000 o a partir del 2000?',
    hint: 'Antes del 2000 = 1999 o anterior',
    colorHex: '#ec4899',
    colorName: 'Rosa',
    bgClass: 'bg-pink-500',
    borderClass: 'border-pink-400',
    textClass: 'text-pink-300',
    glowColor: 'rgba(236, 72, 153, 0.55)',
    inputType: 'before_2000',
  },
  year_pm4: {
    id: 'year_pm4',
    label: 'Año (±4)',
    shortLabel: '±4 AÑOS',
    prompt: '¿En qué año salió? (Margen ±4 años)',
    hint: 'Tienes 4 años de margen arriba o abajo',
    colorHex: '#10b981',
    colorName: 'Verde',
    bgClass: 'bg-emerald-500',
    borderClass: 'border-emerald-400',
    textClass: 'text-emerald-300',
    glowColor: 'rgba(16, 185, 129, 0.55)',
    inputType: 'year_wheel',
  },
  year_pm2: {
    id: 'year_pm2',
    label: 'Año (±2)',
    shortLabel: '±2 AÑOS',
    prompt: '¿En qué año salió? (Margen ±2 años)',
    hint: 'Tienes 2 años de margen arriba o abajo',
    colorHex: '#f59e0b',
    colorName: 'Ámbar',
    bgClass: 'bg-amber-500',
    borderClass: 'border-amber-400',
    textClass: 'text-amber-300',
    glowColor: 'rgba(245, 158, 11, 0.55)',
    inputType: 'year_wheel',
  },
};

export const MODE_CATEGORIES: Record<DifficultyMode, CategoryId[]> = {
  expert: ['title', 'artist', 'exact_year', 'year_pm3', 'decade'],
  easy: ['artist', 'before_2000', 'year_pm4', 'year_pm2', 'decade'],
};

export interface PackMeta {
  id: PackId;
  name: string;
  emoji: string;
  description: string;
}

export const MUSIC_PACKS: PackMeta[] = [
  {
    id: 'international',
    name: 'Hits Globales',
    emoji: '🌍',
    description: 'Grandes éxitos pop y dance de todas las épocas',
  },
  {
    id: 'spanish',
    name: 'En Español',
    emoji: '🇪🇸',
    description: 'Pop, rock y clásicos imprescindibles en español',
  },
  {
    id: 'fiesta',
    name: 'Fiesta & Verbena',
    emoji: '🪩',
    description: 'Temazos de pista, verano y pachangueo',
  },
  {
    id: 'retro80s90s',
    name: 'Puro 80s & 90s',
    emoji: '📻',
    description: 'Clásicos inmortales de los 80 y los 90',
  },
  {
    id: 'rock',
    name: 'Rock & Himnos',
    emoji: '🎸',
    description: 'Clásicos inmortales del rock y guitarras míticas',
  },
  {
    id: 'disney',
    name: 'Disney & Infancia',
    emoji: '🏰',
    description: 'Canciones inolvidables de Disney y animación',
  },
  {
    id: 'anime',
    name: 'Anime & Openings',
    emoji: '🎌',
    description: 'Openings y bandas sonoras míticas del anime',
  },
  {
    id: 'videogames',
    name: 'Videojuegos',
    emoji: '🎮',
    description: 'Bandas sonoras y temas icónicos del gaming',
  },
  {
    id: 'movies',
    name: 'Cine & Series',
    emoji: '🎬',
    description: 'Temas inolvidables de películas y series',
  },
  {
    id: 'soundtracks',
    name: 'Bandas Sonoras',
    emoji: '🎼',
    description: 'Bandas sonoras épicas e inolvidables de películas',
  },
];

export interface BingoCell {
  row: number;
  col: number;
  category: CategoryId;
  marked: boolean;
}

export interface BingoCard {
  cells: BingoCell[][]; // 5x5 grid
}

export interface WinningLine {
  type: 'row' | 'col';
  index: number;
}

export type GamePhase = 'lobby' | 'spinning' | 'playing' | 'reveal' | 'finished';

export interface RoomSettings {
  difficulty: DifficultyMode;
  packs: PackId[];
  audioMode: AudioMode;
  chatEnabled: boolean;
  roundDurationSec: number;
  winMode: WinMode;
  eraFilter: EraFilter;
}

export interface PlayerPublic {
  id: string;
  name: string;
  isHost: boolean;
  connected: boolean;
  card: BingoCard;
  markedCount: number;
  bestLineCount: number; // max cells in any single row or col (0..5)
  completedLinesCount: number;
  winningLine: WinningLine | null;
  winningLines: WinningLine[];
  hasAnsweredCurrentRound: boolean;
  canMarkThisRound: boolean;
  hasMarkedThisRound: boolean;
  correctCount: number;
  currentStreak: number;
  bestStreak: number;
}

export interface EndGameAward {
  id: string;
  emoji: string;
  title: string;
  playerName: string;
  detail: string;
  value?: number;
}

export type RoomNoticeCode =
  | 'chat_enabled'
  | 'chat_disabled'
  | 'one_away_bingo'
  | 'host_disconnected_handover'
  | 'host_transferred'
  | 'player_kicked'
  | 'host_left_handover';

export interface RoomNoticePayload {
  message: string;
  code?: RoomNoticeCode;
  params?: Record<string, string>;
}

export interface RevealedAnswer {
  playerId: string;
  playerName: string;
  rawAnswer: string;
  autoCorrect: boolean;
  isCorrect: boolean;
  gmOverridden: boolean;
}

export interface RevealedSong {
  id: string;
  title: string;
  artist: string;
  year: number;
  decade: number;
  artworkUrl: string | null;
  audioUrl: string | null;
}

export interface RoundPublicState {
  roundNumber: number;
  category: CategoryId;
  spinStartedAt: number | null;
  spinEndsAt: number | null;
  playStartedAt: number | null;
  playEndsAt: number | null;
  markEndsAt: number | null;
  audioUrl: string | null;
  audioReady: boolean;
  answeredCount: number;
  totalActivePlayers: number;
  revealedSong: RevealedSong | null;
  answers: RevealedAnswer[];
}

export const REACTION_EMOJIS = ['🔥', '😂', '😱', '👏', '💃', '💀'] as const;
export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];

export interface RoomReactionEvent {
  id: string;
  playerId: string;
  playerName: string;
  emoji: ReactionEmoji;
  createdAt: number;
}

export interface ChatTypingEvent {
  playerId: string;
  playerName: string;
  isTyping: boolean;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  createdAt: number;
}

export interface RoomPublicState {
  code: string;
  phase: GamePhase;
  settings: RoomSettings;
  players: PlayerPublic[];
  currentRound: RoundPublicState | null;
  winnerIds: string[];
  awards: EndGameAward[];
  /** Included on create/join/reconnect; omitted on delta room:state broadcasts to save bandwidth */
  chatMessages?: ChatMessage[];
  serverTime: number;
  remainingSongsInDeck: number;
}

export interface CreateRoomPayload {
  playerName: string;
  sessionToken: string;
  settings?: Partial<RoomSettings>;
}

export interface JoinRoomPayload {
  roomCode: string;
  playerName: string;
  sessionToken: string;
}

export interface RoomActionResult {
  ok: boolean;
  error?: string;
  roomCode?: string;
  playerId?: string;
  state?: RoomPublicState;
}
