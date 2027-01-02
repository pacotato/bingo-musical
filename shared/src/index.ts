export type DifficultyMode = 'expert' | 'easy';

export type AudioMode = 'all' | 'host_only';

export type WinMode = 'one_line' | 'two_lines' | 'full_card';

export type EraFilter = 'all' | 'classic' | 'modern';

export type PackId =
  | 'international'
  | 'spanish'
  | 'pop'
  | 'rock'
  | 'fiesta'
  | 'retro80s90s'
  | 'retro2000s'
  | 'urbano'
  | 'dance'
  | 'indie_es'
  | 'classics60s70s'
  | 'ballads'
  | 'disney'
  | 'anime'
  | 'videogames'
  | 'movies'
  | 'soundtracks'
  | 'eurovision'
  | 'classical'
  | 'tv_spain'
  | 'christmas';

export type PackKind = 'standard' | 'special';

export type MediaFormatCode = 'movie' | 'series';
export type CountryCode = 'us' | 'uk' | 'eu' | 'other';
export type GameOriginCode = 'nintendo' | 'playstation' | 'japan' | 'pc_multi';
export type ClassicalCenturyCode = '17' | '18' | '19' | '20';
export type ComposerCountryCode = 'de_at' | 'it' | 'fr' | 'other';
export type TvKindCode = 'series' | 'show';
export type ChristmasKindCode = 'pop' | 'carol';
export type ChristmasLangCode = 'es' | 'en';

export type CategoryId =
  | 'title'
  | 'artist'
  | 'exact_year'
  | 'year_pm3'
  | 'decade'
  | 'before_2000'
  | 'year_pm4'
  | 'year_pm2'
  | 'work_title'
  | 'anime_title'
  | 'game_title'
  | 'lead_star'
  | 'media_format'
  | 'production_country'
  | 'game_origin'
  | 'eurovision_country'
  | 'eurovision_winner'
  | 'composer'
  | 'classical_century'
  | 'composer_country'
  | 'before_1850'
  | 'tv_kind'
  | 'christmas_kind'
  | 'christmas_lang';

export type CategoryInputType =
  | 'text'
  | 'year_wheel'
  | 'decade_wheel'
  | 'before_2000'
  | 'media_format'
  | 'production_country'
  | 'game_origin'
  | 'eurovision_winner'
  | 'classical_century'
  | 'composer_country'
  | 'before_1850'
  | 'tv_kind'
  | 'christmas_kind'
  | 'christmas_lang';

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
  inputType: CategoryInputType;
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
  work_title: {
    id: 'work_title',
    label: 'Película / Serie',
    shortLabel: 'PELI/SERIE',
    prompt: '¿De qué película o serie es?',
    hint: 'Vale el título en español o en inglés',
    colorHex: '#ec4899',
    colorName: 'Rosa',
    bgClass: 'bg-pink-500',
    borderClass: 'border-pink-400',
    textClass: 'text-pink-300',
    glowColor: 'rgba(236, 72, 153, 0.55)',
    inputType: 'text',
  },
  anime_title: {
    id: 'anime_title',
    label: 'Anime',
    shortLabel: 'ANIME',
    prompt: '¿De qué anime es este tema?',
    hint: 'Vale el nombre en español, inglés o japonés',
    colorHex: '#ec4899',
    colorName: 'Rosa',
    bgClass: 'bg-pink-500',
    borderClass: 'border-pink-400',
    textClass: 'text-pink-300',
    glowColor: 'rgba(236, 72, 153, 0.55)',
    inputType: 'text',
  },
  game_title: {
    id: 'game_title',
    label: 'Videojuego',
    shortLabel: 'JUEGO',
    prompt: '¿De qué videojuego o saga es?',
    hint: 'Nombre del juego o saga principal',
    colorHex: '#ec4899',
    colorName: 'Rosa',
    bgClass: 'bg-pink-500',
    borderClass: 'border-pink-400',
    textClass: 'text-pink-300',
    glowColor: 'rgba(236, 72, 153, 0.55)',
    inputType: 'text',
  },
  lead_star: {
    id: 'lead_star',
    label: 'Protagonista',
    shortLabel: 'PROTA',
    prompt: '¿Quién protagoniza la película?',
    hint: 'Vale el actor/actriz o el personaje principal',
    colorHex: '#06b6d4',
    colorName: 'Cian',
    bgClass: 'bg-cyan-500',
    borderClass: 'border-cyan-400',
    textClass: 'text-cyan-300',
    glowColor: 'rgba(6, 182, 212, 0.55)',
    inputType: 'text',
  },
  media_format: {
    id: 'media_format',
    label: '¿Cine o Serie?',
    shortLabel: 'CINE/SERIE',
    prompt: '¿Pertenece a una película o a una serie?',
    hint: 'Elige entre cine o serie de TV',
    colorHex: '#06b6d4',
    colorName: 'Cian',
    bgClass: 'bg-cyan-500',
    borderClass: 'border-cyan-400',
    textClass: 'text-cyan-300',
    glowColor: 'rgba(6, 182, 212, 0.55)',
    inputType: 'media_format',
  },
  production_country: {
    id: 'production_country',
    label: 'País',
    shortLabel: 'PAÍS',
    prompt: '¿De dónde es la producción?',
    hint: 'Elige el país o región principal',
    colorHex: '#f59e0b',
    colorName: 'Ámbar',
    bgClass: 'bg-amber-500',
    borderClass: 'border-amber-400',
    textClass: 'text-amber-300',
    glowColor: 'rgba(245, 158, 11, 0.55)',
    inputType: 'production_country',
  },
  game_origin: {
    id: 'game_origin',
    label: 'Compañía',
    shortLabel: 'COMPAÑÍA',
    prompt: '¿De qué compañía o plataforma nace el juego?',
    hint: 'Nintendo, PlayStation, estudio japonés o PC/Multi',
    colorHex: '#06b6d4',
    colorName: 'Cian',
    bgClass: 'bg-cyan-500',
    borderClass: 'border-cyan-400',
    textClass: 'text-cyan-300',
    glowColor: 'rgba(6, 182, 212, 0.55)',
    inputType: 'game_origin',
  },
  eurovision_country: {
    id: 'eurovision_country',
    label: 'País',
    shortLabel: 'PAÍS',
    prompt: '¿Qué país representó esta canción?',
    hint: 'Escribe el país (ej. Suecia, España, Italia…)',
    colorHex: '#06b6d4',
    colorName: 'Cian',
    bgClass: 'bg-cyan-500',
    borderClass: 'border-cyan-400',
    textClass: 'text-cyan-300',
    glowColor: 'rgba(6, 182, 212, 0.55)',
    inputType: 'text',
  },
  eurovision_winner: {
    id: 'eurovision_winner',
    label: '¿Ganó?',
    shortLabel: '¿GANÓ?',
    prompt: '¿Ganó Eurovisión esta canción?',
    hint: 'Elige si quedó 1.ª en su año o no',
    colorHex: '#f59e0b',
    colorName: 'Ámbar',
    bgClass: 'bg-amber-500',
    borderClass: 'border-amber-400',
    textClass: 'text-amber-300',
    glowColor: 'rgba(245, 158, 11, 0.55)',
    inputType: 'eurovision_winner',
  },
  composer: {
    id: 'composer',
    label: 'Compositor',
    shortLabel: 'AUTOR',
    prompt: '¿Quién compuso esta obra?',
    hint: 'Basta con el apellido (ej. Mozart, Beethoven, Vivaldi)',
    colorHex: '#06b6d4',
    colorName: 'Cian',
    bgClass: 'bg-cyan-500',
    borderClass: 'border-cyan-400',
    textClass: 'text-cyan-300',
    glowColor: 'rgba(6, 182, 212, 0.55)',
    inputType: 'text',
  },
  classical_century: {
    id: 'classical_century',
    label: 'Siglo',
    shortLabel: 'SIGLO',
    prompt: '¿En qué siglo se compuso esta obra?',
    hint: 'Elige entre los siglos XVII, XVIII, XIX o XX',
    colorHex: '#8b5cf6',
    colorName: 'Violeta',
    bgClass: 'bg-violet-500',
    borderClass: 'border-violet-400',
    textClass: 'text-violet-300',
    glowColor: 'rgba(139, 92, 246, 0.55)',
    inputType: 'classical_century',
  },
  composer_country: {
    id: 'composer_country',
    label: 'Origen',
    shortLabel: 'ORIGEN',
    prompt: '¿De dónde era el compositor?',
    hint: 'Alemania/Austria, Italia, Francia o Rusia/Otros',
    colorHex: '#f59e0b',
    colorName: 'Ámbar',
    bgClass: 'bg-amber-500',
    borderClass: 'border-amber-400',
    textClass: 'text-amber-300',
    glowColor: 'rgba(245, 158, 11, 0.55)',
    inputType: 'composer_country',
  },
  before_1850: {
    id: 'before_1850',
    label: '¿Antes 1850?',
    shortLabel: '<1850?',
    prompt: '¿Se compuso antes de 1850 o a partir de 1850?',
    hint: 'Antes de 1850 = 1849 o anterior',
    colorHex: '#10b981',
    colorName: 'Verde',
    bgClass: 'bg-emerald-500',
    borderClass: 'border-emerald-400',
    textClass: 'text-emerald-300',
    glowColor: 'rgba(16, 185, 129, 0.55)',
    inputType: 'before_1850',
  },
  tv_kind: {
    id: 'tv_kind',
    label: '¿Serie o Show?',
    shortLabel: 'SERIE/TV',
    prompt: '¿Es sintonía de una serie o de un programa/concurso?',
    hint: 'Elige entre serie de ficción o programa de TV',
    colorHex: '#06b6d4',
    colorName: 'Cian',
    bgClass: 'bg-cyan-500',
    borderClass: 'border-cyan-400',
    textClass: 'text-cyan-300',
    glowColor: 'rgba(6, 182, 212, 0.55)',
    inputType: 'tv_kind',
  },
  christmas_kind: {
    id: 'christmas_kind',
    label: 'Estilo',
    shortLabel: 'ESTILO',
    prompt: '¿Es un hit pop navideño o un villancico tradicional?',
    hint: 'Pop moderno frente a villancico clásico',
    colorHex: '#06b6d4',
    colorName: 'Cian',
    bgClass: 'bg-cyan-500',
    borderClass: 'border-cyan-400',
    textClass: 'text-cyan-300',
    glowColor: 'rgba(6, 182, 212, 0.55)',
    inputType: 'christmas_kind',
  },
  christmas_lang: {
    id: 'christmas_lang',
    label: 'Idioma',
    shortLabel: 'IDIOMA',
    prompt: '¿Está cantada en español o en inglés?',
    hint: 'Idioma principal de la canción',
    colorHex: '#f59e0b',
    colorName: 'Ámbar',
    bgClass: 'bg-amber-500',
    borderClass: 'border-amber-400',
    textClass: 'text-amber-300',
    glowColor: 'rgba(245, 158, 11, 0.55)',
    inputType: 'christmas_lang',
  },
};

export const MODE_CATEGORIES: Record<DifficultyMode, CategoryId[]> = {
  expert: ['title', 'artist', 'exact_year', 'year_pm3', 'decade'],
  easy: ['artist', 'before_2000', 'year_pm4', 'year_pm2', 'decade'],
};

export type SpecialPackId =
  | 'disney'
  | 'anime'
  | 'videogames'
  | 'movies'
  | 'soundtracks'
  | 'eurovision'
  | 'classical'
  | 'tv_spain'
  | 'christmas';

export const SPECIAL_PACK_IDS: SpecialPackId[] = [
  'disney',
  'anime',
  'videogames',
  'movies',
  'soundtracks',
  'eurovision',
  'classical',
  'tv_spain',
  'christmas',
];

export function isSpecialPack(packId: PackId): packId is SpecialPackId {
  return (SPECIAL_PACK_IDS as PackId[]).includes(packId);
}

export function getActiveSpecialPack(packs: PackId[]): SpecialPackId | null {
  return (packs.find((p) => isSpecialPack(p)) as SpecialPackId | undefined) ?? null;
}

export const SPECIAL_MODE_CATEGORIES: Record<
  SpecialPackId,
  Record<DifficultyMode, CategoryId[]>
> = {
  disney: {
    expert: ['work_title', 'title', 'exact_year', 'year_pm3', 'decade'],
    easy: ['work_title', 'before_2000', 'year_pm4', 'year_pm2', 'decade'],
  },
  anime: {
    expert: ['anime_title', 'before_2000', 'exact_year', 'year_pm3', 'decade'],
    easy: ['anime_title', 'before_2000', 'year_pm4', 'year_pm2', 'decade'],
  },
  videogames: {
    expert: ['game_title', 'game_origin', 'exact_year', 'year_pm3', 'decade'],
    easy: ['game_title', 'before_2000', 'year_pm4', 'year_pm2', 'decade'],
  },
  movies: {
    expert: ['work_title', 'media_format', 'production_country', 'year_pm3', 'decade'],
    easy: ['work_title', 'media_format', 'before_2000', 'year_pm4', 'decade'],
  },
  soundtracks: {
    expert: ['work_title', 'lead_star', 'production_country', 'year_pm3', 'decade'],
    easy: ['work_title', 'before_2000', 'year_pm4', 'year_pm2', 'decade'],
  },
  eurovision: {
    expert: ['title', 'eurovision_country', 'eurovision_winner', 'year_pm3', 'decade'],
    easy: ['eurovision_country', 'eurovision_winner', 'before_2000', 'year_pm4', 'decade'],
  },
  classical: {
    expert: ['composer', 'title', 'classical_century', 'composer_country', 'before_1850'],
    easy: ['composer', 'classical_century', 'composer_country', 'before_1850', 'title'],
  },
  tv_spain: {
    expert: ['work_title', 'tv_kind', 'before_2000', 'year_pm3', 'decade'],
    easy: ['work_title', 'tv_kind', 'before_2000', 'year_pm4', 'decade'],
  },
  christmas: {
    expert: ['title', 'christmas_kind', 'christmas_lang', 'before_2000', 'decade'],
    easy: ['title', 'christmas_kind', 'christmas_lang', 'before_2000', 'year_pm4'],
  },
};

export function getCategoriesForRoom(
  difficulty: DifficultyMode,
  packs: PackId[]
): CategoryId[] {
  const special = getActiveSpecialPack(packs);
  if (special) {
    return SPECIAL_MODE_CATEGORIES[special][difficulty];
  }
  return MODE_CATEGORIES[difficulty];
}

export interface PackMeta {
  id: PackId;
  name: string;
  emoji: string;
  description: string;
  kind: PackKind;
}

export const MUSIC_PACKS: PackMeta[] = [
  {
    id: 'international',
    name: 'Hits Globales',
    emoji: '🌍',
    description: 'Grandes éxitos pop y dance de todas las épocas',
    kind: 'standard',
  },
  {
    id: 'spanish',
    name: 'En Español',
    emoji: '🇪🇸',
    description: 'Pop, rock y clásicos imprescindibles en español',
    kind: 'standard',
  },
  {
    id: 'pop',
    name: 'Pop & Himnos',
    emoji: '🎤',
    description: 'Los mayores himnos del pop de ayer y hoy',
    kind: 'standard',
  },
  {
    id: 'fiesta',
    name: 'Fiesta & Verbena',
    emoji: '🪩',
    description: 'Temazos de pista, verano y pachangueo',
    kind: 'standard',
  },
  {
    id: 'retro80s90s',
    name: 'Puro 80s & 90s',
    emoji: '📻',
    description: 'Clásicos inmortales de los 80 y los 90',
    kind: 'standard',
  },
  {
    id: 'retro2000s',
    name: 'Puro 2000s & 2010s',
    emoji: '💿',
    description: 'Los grandes éxitos de los 2000 y 2010',
    kind: 'standard',
  },
  {
    id: 'rock',
    name: 'Rock & Himnos',
    emoji: '🎸',
    description: 'Clásicos inmortales del rock y guitarras míticas',
    kind: 'standard',
  },
  {
    id: 'urbano',
    name: 'Urbano & Reggaetón',
    emoji: '🔥',
    description: 'Clásicos del perreo y éxitos urbanos latinos',
    kind: 'standard',
  },
  {
    id: 'dance',
    name: 'Dance & Electrónica',
    emoji: '🎧',
    description: 'Himnos de pista, EDM y electrónica mítica',
    kind: 'standard',
  },
  {
    id: 'indie_es',
    name: 'Indie Español',
    emoji: '🌿',
    description: 'Los mayores himnos del indie en España',
    kind: 'standard',
  },
  {
    id: 'classics60s70s',
    name: 'Clásicos 60s & 70s',
    emoji: '🎷',
    description: 'Joyas eternas de los años 60 y 70',
    kind: 'standard',
  },
  {
    id: 'ballads',
    name: 'Baladas & Himnos',
    emoji: '💘',
    description: 'Temazos épicos para cantar a pleno pulmón',
    kind: 'standard',
  },
  {
    id: 'disney',
    name: 'Disney & Infancia',
    emoji: '🏰',
    description: 'Canciones inolvidables de Disney y animación',
    kind: 'special',
  },
  {
    id: 'anime',
    name: 'Anime & Openings',
    emoji: '🎌',
    description: 'Openings y bandas sonoras míticas del anime',
    kind: 'special',
  },
  {
    id: 'videogames',
    name: 'Videojuegos',
    emoji: '🎮',
    description: 'Bandas sonoras y temas icónicos del gaming',
    kind: 'special',
  },
  {
    id: 'movies',
    name: 'Cine & Series',
    emoji: '🎬',
    description: 'Temas inolvidables de películas y series',
    kind: 'special',
  },
  {
    id: 'soundtracks',
    name: 'Bandas Sonoras',
    emoji: '🎼',
    description: 'Bandas sonoras épicas e inolvidables de películas',
    kind: 'special',
  },
  {
    id: 'eurovision',
    name: 'Eurovisión',
    emoji: '🇪🇺',
    description: 'Los mayores temazos de la historia de Eurovisión',
    kind: 'special',
  },
  {
    id: 'classical',
    name: 'Música Clásica',
    emoji: '🎻',
    description: 'Las obras maestras más reconocibles de la clásica',
    kind: 'special',
  },
  {
    id: 'tv_spain',
    name: 'Sintonías de TV',
    emoji: '📺',
    description: 'Cabeceras míticas de series y programas de televisión',
    kind: 'special',
  },
  {
    id: 'christmas',
    name: 'Navidad & Villancicos',
    emoji: '🎄',
    description: 'Hits navideños y villancicos de toda la vida',
    kind: 'special',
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
  autoNextRound: boolean;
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
  oneAwayCategory: CategoryId | null;
  hasAnsweredCurrentRound: boolean;
  canMarkThisRound: boolean;
  hasMarkedThisRound: boolean;
  correctCount: number;
  totalAnsweredCount: number;
  avgCorrectTimeSec: number | null;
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
  workTitle?: string;
  leadStar?: string;
  mediaFormat?: MediaFormatCode;
  country?: CountryCode;
  gameOrigin?: GameOriginCode;
  eurovisionCountry?: string;
  eurovisionWinner?: boolean;
  classicalCentury?: ClassicalCenturyCode;
  composerCountry?: ComposerCountryCode;
  tvKind?: TvKindCode;
  christmasKind?: ChristmasKindCode;
  christmasLang?: ChristmasLangCode;
}

export interface RoundPublicState {
  roundNumber: number;
  category: CategoryId;
  forcedByHost?: boolean;
  spinStartedAt: number | null;
  spinEndsAt: number | null;
  playStartedAt: number | null;
  playEndsAt: number | null;
  markEndsAt: number | null;
  autoNextEndsAt: number | null;
  audioUrl: string | null;
  audioReady: boolean;
  answeredCount: number;
  totalActivePlayers: number;
  revealedSong: RevealedSong | null;
  answers: RevealedAnswer[];
}

export interface RoundHistoryEntry {
  roundNumber: number;
  category: CategoryId;
  forcedByHost?: boolean;
  song: RevealedSong;
  answers: RevealedAnswer[];
}

export const REACTION_EMOJIS = ['🔥', '😂', '😱', '👏', '💃', '🖕', '💀', '🤯', '🎉', '💩'] as const;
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
  isBot?: boolean;
}

export interface RoomPublicState {
  code: string;
  phase: GamePhase;
  settings: RoomSettings;
  players: PlayerPublic[];
  currentRound: RoundPublicState | null;
  roundHistory: RoundHistoryEntry[];
  forcedNextCategory?: CategoryId | null;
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
