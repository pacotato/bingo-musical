import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { CategoryId, PackId, RoomNoticeCode } from '@bingo-musical/shared';

export type LangCode = 'es' | 'en' | 'fr' | 'de' | 'it' | 'pt';

export interface LangOption {
  code: LangCode;
  label: string;
  short: string;
}

export const LANGUAGES: LangOption[] = [
  { code: 'es', label: 'Español', short: 'ES' },
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'fr', label: 'Français', short: 'FR' },
  { code: 'de', label: 'Deutsch', short: 'DE' },
  { code: 'it', label: 'Italiano', short: 'IT' },
  { code: 'pt', label: 'Português', short: 'PT' },
];

const LANG_STORAGE_KEY = 'bm_lang';

interface CategoryStrings {
  label: string;
  shortLabel: string;
  prompt: string;
}

export interface TranslationBundle {
  appName: string;
  tagline: string;
  languageLabel: string;
  switchToLight: string;
  switchToDark: string;
  // Home
  roomLabel: string;
  fromHost: (host: string) => string;
  playerSingular: string;
  playerPlural: string;
  inProgress: string;
  roomInactive: string;
  yourNickname: string;
  nicknamePlaceholder: string;
  createRoom: string;
  creating: string;
  joinWithCode: string;
  roomCodeLabel: string;
  newRoomCodeLabel: string;
  enterRoom: string;
  entering: string;
  createOwnRoom: string;
  back: string;
  howToPlay: string;
  // Header & Audio
  mute: string;
  unmute: string;
  muteTooltip: string;
  unmuteTooltip: string;
  hostMenu: string;
  qrCode: string;
  invite: string;
  inviteTooltip: string;
  copied: string;
  leaveRoom: string;
  // Lobby
  roomCode: string;
  playersCount: (n: number) => string;
  youAreHost: string;
  waitingStart: string;
  music: string;
  tracksCount: (n: number) => string;
  change: string;
  done: string;
  difficulty: string;
  expert: string;
  easy: string;
  expertTip: string;
  easyTip: string;
  options: string;
  roomMode: string;
  online: string;
  onlineSub: string;
  onlineTip: string;
  salonMode: string;
  salonShort: string;
  salonSub: string;
  salonTip: string;
  roomChat: string;
  chatOn: string;
  chatOff: string;
  chatOnTip: string;
  chatOffTip: string;
  noChatShort: string;
  winGoal: string;
  oneLine: string;
  twoLines: string;
  fullCard: string;
  oneLineTip: string;
  twoLinesTip: string;
  fullCardTip: string;
  eraTitle: string;
  allEras: string;
  before2000Short: string;
  modern2000Short: string;
  allErasTip: string;
  before2000Tip: string;
  modern2000Tip: string;
  roundTime: string;
  roundTimeTip: (sec: number) => string;
  myCard: string;
  hideCard: string;
  myCardTip: string;
  howToPlayTip: string;
  startGame: string;
  waitingHostStart: string;
  // Game
  roundNum: (n: number) => string;
  tapToEnableAudio: string;
  spinningWheel: string;
  roundCategory: string;
  audioUnavailable: string;
  mutedHint: string;
  titlePlaceholder: string;
  artistPlaceholder: string;
  workTitlePlaceholder: string;
  animePlaceholder: string;
  gamePlaceholder: string;
  leadStarPlaceholder: string;
  standardPacksTab: string;
  specialPacksTab: string;
  specialPacksHint: string;
  mediaMovie: string;
  mediaSeries: string;
  countryUS: string;
  countryUK: string;
  countryEU: string;
  countryOther: string;
  gameNintendo: string;
  gamePlayStation: string;
  gameJapan: string;
  gamePcMulti: string;
  euroCountryPlaceholder: string;
  composerPlaceholder: string;
  euroWon: string;
  euroNotWon: string;
  centuryPrefix: string;
  composerDeAt: string;
  composerIt: string;
  composerFr: string;
  composerOther: string;
  before1850Btn: string;
  after1850Btn: string;
  tvSeries: string;
  tvShow: string;
  christmasPop: string;
  christmasCarol: string;
  langSpanish: string;
  langEnglish: string;
  confirmAnswer: string;
  updateAnswer: string;
  confirmVal: (val: string) => string;
  updateVal: (val: string) => string;
  before2000Btn: string;
  after2000Btn: string;
  savedAnswer: (val: string) => string;
  answeredCount: (a: number, total: number) => string;
  skip: string;
  skipTip: string;
  youGotIt: string;
  wrongAnswer: string;
  noAnswer: string;
  pickTile: (cat: string) => string;
  tileMarked: string;
  markTimeUp: string;
  yourAnswerWas: (val: string) => string;
  correctAnswerWas: (val: string) => string;
  noAnswerInTime: string;
  replayAudio: string;
  tabMyCard: (best: number) => string;
  tabAnswers: (n: number) => string;
  tapTilePrompt: (cat: string) => string;
  tileMarkedThisRound: string;
  hostOverrideHint: string;
  offline: string;
  marking: string;
  correctBtn: string;
  wrongBtn: string;
  noAnswerShort: string;
  nextRound: string;
  nextRoundWaiting: (n: number, sec: number) => string;
  pickGlowingTile: string;
  waitingNextRound: string;
  bingoTitle: string;
  completedInRounds: (n: number) => string;
  playAgain: string;
  waitingNewGame: string;
  tilesAndHits: (tiles: number, hits: number) => string;
  andWord: string;
  // Awards
  awardFastest: string;
  awardAccuracy: string;
  awardStreak: string;
  awardFastestDetail: (sec: number) => string;
  awardAccuracyDetail: (pct: number) => string;
  awardStreakDetail: (count: number) => string;
  // Leave confirm
  leaveConfirmTitle: string;
  leaveConfirmDesc: string;
  stayInGame: string;
  leaveNow: string;
  // Room notices
  formatNotice: (
    code: RoomNoticeCode | undefined,
    params: Record<string, string> | undefined,
    fallback: string
  ) => string;
  // Chat
  chatHeader: string;
  chatEmpty: string;
  chatPlaceholder: string;
  sendMessage: string;
  typingOne: (name: string) => string;
  typingMany: (names: string) => string;
  // Live interactivity & connection
  reconnecting: string;
  raceLabel: string;
  reactTooltip: string;
  // History, auto-next, winner board, manual roulette pick
  historyTitle: string;
  historyEmpty: string;
  viewHistoryBtn: (n: number) => string;
  winnerBoardTitle: (name: string) => string;
  autoNextTitle: string;
  autoNextDesc: string;
  autoNextShort: string;
  manualMode: string;
  autoNextCountdown: (sec: number) => string;
  forceNextTitle: string;
  forceRandom: string;
  forceNextHint: string;
  manualPickBadge: string;
  // Modals
  close: string;
  scanToJoin: string;
  generatingQr: string;
  shareLink: string;
  linkCopied: string;
  createdBy: string;
  aboutDesc: string;
  aboutTrigger: string;
  feedbackTitle: string;
  feedbackBug: string;
  feedbackSuggestion: string;
  feedbackPlaceholder: string;
  feedbackSend: string;
  feedbackSending: string;
  feedbackSent: string;
  feedbackError: string;
  gotIt: string;
  rulesSteps: Array<{ title: string; desc: string }>;
  rulesTipTitle: string;
  rulesTipBody: string;
  rulesSalonTitle: string;
  rulesSalonBody: string;
  hostChatVisible: string;
  hostChatHidden: string;
  enable: string;
  disable: string;
  noOtherPlayers: string;
  handOver: string;
  confirmBan: string;
  no: string;
  kickBanTooltip: string;
  shareText: (code: string) => string;
  copiedToast: string;
  // Categories & Packs
  categories: Record<CategoryId, CategoryStrings>;
  packs: Record<PackId, string>;
}

const ES: TranslationBundle = {
  appName: 'Bingo Musical',
  tagline: 'Adivina canciones y completa una línea',
  languageLabel: 'Idioma',
  switchToLight: 'Cambiar a tema claro',
  switchToDark: 'Cambiar a tema oscuro',
  roomLabel: 'Sala',
  fromHost: (host) => `De ${host}`,
  playerSingular: 'jugador',
  playerPlural: 'jugadores',
  inProgress: 'En curso',
  roomInactive: 'Esta sala ya no está activa. Introduce otro código abajo o crea una nueva.',
  yourNickname: 'Tu apodo',
  nicknamePlaceholder: 'Ej: Paco, Luna...',
  createRoom: 'Crear sala',
  creating: 'Creando...',
  joinWithCode: 'Unirme con código',
  roomCodeLabel: 'Código de sala',
  newRoomCodeLabel: 'Nuevo código de sala',
  enterRoom: 'Entrar a la sala',
  entering: 'Entrando...',
  createOwnRoom: 'Crear mi propia sala',
  back: 'Volver',
  howToPlay: 'Cómo se juega',
  mute: 'Mutear',
  unmute: 'Desmutear',
  muteTooltip: 'Silenciar la música en este dispositivo',
  unmuteTooltip: 'Activar el sonido en este dispositivo',
  hostMenu: 'Menú de anfitrión',
  qrCode: 'Código QR',
  invite: 'Invitar',
  inviteTooltip: 'Compartir o copiar el enlace de invitación',
  copied: 'Copiado',
  leaveRoom: 'Salir de la sala',
  roomCode: 'Código de sala',
  playersCount: (n) => `Jugadores (${n})`,
  youAreHost: 'Eres el anfitrión',
  waitingStart: 'Esperando inicio',
  music: 'Música',
  tracksCount: (n) => `${n} temas`,
  change: 'Cambiar',
  done: 'Listo',
  difficulty: 'Dificultad',
  expert: 'Experto',
  easy: 'Fácil',
  expertTip: 'Título, Artista, Año exacto, Año ±3 y Década',
  easyTip: 'Artista, ¿Antes del 2000?, Año ±4, Año ±2 y Década',
  options: 'Opciones',
  roomMode: 'Modo de sala',
  online: 'Online',
  onlineSub: 'Audio en todos + chat',
  onlineTip: 'La música suena en todos los dispositivos y el chat está activo',
  salonMode: 'Modo salón (todos juntos)',
  salonShort: 'Modo salón',
  salonSub: 'Solo tu audio · sin chat',
  salonTip: 'La música suena solo en el dispositivo del anfitrión para evitar eco y oculta el chat',
  roomChat: 'Chat de la sala',
  chatOn: 'Chat activado',
  chatOff: 'Chat desactivado',
  chatOnTip: 'Los jugadores pueden enviarse mensajes en directo',
  chatOffTip: 'Oculta el chat para dejar la pantalla más limpia',
  noChatShort: 'Sin chat',
  winGoal: 'Objetivo para ganar',
  oneLine: '1 línea',
  twoLines: '2 líneas',
  fullCard: 'Cartón lleno',
  oneLineTip: 'Gana quien complete 1 fila horizontal o 1 columna vertical',
  twoLinesTip: 'Gana quien complete 2 filas o columnas (sin diagonales)',
  fullCardTip: 'Partida larga: gana quien tache las 25 casillas',
  eraTitle: 'Época musical',
  allEras: 'Todas las épocas',
  before2000Short: 'Antes 2000',
  modern2000Short: '2000 – hoy',
  allErasTip: 'Incluye canciones de todas las décadas',
  before2000Tip: 'Solo canciones publicadas hasta 1999',
  modern2000Tip: 'Solo canciones publicadas desde el año 2000 en adelante',
  roundTime: 'Tiempo por ronda',
  roundTimeTip: (sec) => `Cada ronda durará ${sec} segundos para responder`,
  myCard: 'Mi cartón 5×5',
  hideCard: 'Ocultar cartón',
  myCardTip: 'Ver la distribución de categorías de tu cartón 5×5',
  howToPlayTip: 'Leer un resumen rápido de las reglas del juego',
  startGame: 'Empezar partida',
  waitingHostStart: 'Esperando a que el anfitrión inicie la partida…',
  roundNum: (n) => `Ronda ${n}`,
  tapToEnableAudio: 'Toca para activar el audio',
  spinningWheel: 'Girando la ruleta…',
  roundCategory: 'Categoría de la ronda',
  audioUnavailable: 'Audio no disponible para este clip.',
  mutedHint: 'En silencio · pulsa "Desmutear" arriba para escuchar.',
  titlePlaceholder: 'Título de la canción...',
  artistPlaceholder: 'Artista o grupo...',
  workTitlePlaceholder: 'Película o serie...',
  animePlaceholder: 'Nombre del anime...',
  gamePlaceholder: 'Videojuego o saga...',
  leadStarPlaceholder: 'Actor, actriz o personaje...',
  standardPacksTab: 'Estándar',
  specialPacksTab: 'Especiales',
  specialPacksHint: 'Elige 1 categoría especial: las preguntas y el cartón se adaptan a esa temática.',
  mediaMovie: 'Película',
  mediaSeries: 'Serie',
  countryUS: 'EE.UU.',
  countryUK: 'Reino Unido',
  countryEU: 'Europa',
  countryOther: 'Japón / Otros',
  gameNintendo: 'Nintendo',
  gamePlayStation: 'PlayStation',
  gameJapan: 'Japón (Sega/FF…)',
  gamePcMulti: 'PC / Xbox / Multi',
  euroCountryPlaceholder: 'País (ej. Suecia, España, Italia)...',
  composerPlaceholder: 'Compositor (ej. Mozart, Beethoven)...',
  euroWon: 'Ganó Eurovisión',
  euroNotWon: 'No ganó',
  centuryPrefix: 'Siglo',
  composerDeAt: 'Alemania / Austria',
  composerIt: 'Italia',
  composerFr: 'Francia',
  composerOther: 'Rusia / Otros',
  before1850Btn: 'Antes de 1850',
  after1850Btn: '1850 o después',
  tvSeries: 'Serie',
  tvShow: 'Programa / Concurso',
  christmasPop: 'Pop navideño',
  christmasCarol: 'Villancico clásico',
  langSpanish: 'Español',
  langEnglish: 'Inglés',
  confirmAnswer: 'Confirmar respuesta',
  updateAnswer: 'Actualizar respuesta',
  confirmVal: (val) => `Confirmar ${val}`,
  updateVal: (val) => `Actualizar a ${val}`,
  before2000Btn: 'Antes del 2000',
  after2000Btn: '2000 o después',
  savedAnswer: (val) => `Guardada: ${val}`,
  answeredCount: (a, total) => `${a}/${total} respondieron`,
  skip: 'Saltar',
  skipTip: 'Terminar el tiempo de esta ronda ahora y revelar la canción',
  youGotIt: '¡ACERTASTE!',
  wrongAnswer: 'FALLASTE',
  noAnswer: 'SIN RESPUESTA',
  pickTile: (cat) => `Elige una casilla ${cat}`,
  tileMarked: 'Casilla tachada',
  markTimeUp: 'Tiempo de marcar finalizado',
  yourAnswerWas: (val) => `Tu respuesta: ${val}`,
  correctAnswerWas: (val) => `Respuesta correcta: ${val}`,
  noAnswerInTime: 'No enviaste respuesta a tiempo',
  replayAudio: 'Volver a escuchar',
  tabMyCard: (best) => `Mi cartón (${best}/5)`,
  tabAnswers: (n) => `Respuestas (${n})`,
  tapTilePrompt: (cat) => `Toca una casilla ${cat}`,
  tileMarkedThisRound: '✓ Casilla tachada en esta ronda',
  hostOverrideHint: 'Como anfitrión puedes tocar el estado de una respuesta para aprobarla o anularla.',
  offline: 'Offline',
  marking: 'Marcando…',
  correctBtn: 'Bien',
  wrongBtn: 'Mal',
  noAnswerShort: 'Sin respuesta',
  nextRound: 'Siguiente ronda',
  nextRoundWaiting: (n, sec) => `Siguiente ronda (${n} marcando · ${sec}s)`,
  pickGlowingTile: 'Elige una casilla iluminada de tu cartón',
  waitingNextRound: 'Esperando a la siguiente ronda…',
  bingoTitle: '¡BINGO!',
  completedInRounds: (n) => `Completado en ${n} rondas`,
  playAgain: 'Jugar otra partida',
  waitingNewGame: 'Esperando nueva partida…',
  tilesAndHits: (tiles, hits) => `${tiles} casillas · ${hits} aciertos`,
  andWord: 'y',
  awardFastest: 'El más rápido',
  awardAccuracy: 'Mejor puntería',
  awardStreak: 'Racha imparable',
  awardFastestDetail: (sec) => `${sec.toFixed(1).replace('.', ',')}s de media`,
  awardAccuracyDetail: (pct) => `${pct}% de aciertos`,
  awardStreakDetail: (count) => `${count} seguidos`,
  leaveConfirmTitle: '¿Salir de la partida?',
  leaveConfirmDesc: 'Tu cartón y tus aciertos se guardan si vuelves a entrar desde este dispositivo.',
  stayInGame: 'Seguir jugando',
  leaveNow: 'Salir',
  formatNotice: (code, params, fallback) => {
    switch (code) {
      case 'chat_enabled':
        return '💬 El anfitrión ha activado el chat.';
      case 'chat_disabled':
        return '🔕 El anfitrión ha desactivado el chat.';
      case 'one_away_bingo':
        return `🔥 ¡A ${params?.player ?? ''} solo le falta 1 casilla para BINGO!`;
      case 'host_disconnected_handover':
        return `👑 ${params?.prev ?? ''} se ha desconectado. ${params?.next ?? ''} es ahora el anfitrión.`;
      case 'host_transferred':
        return `👑 ${params?.prev ?? ''} ha cedido el mando a ${params?.next ?? ''}.`;
      case 'player_kicked':
        return `🚫 ${params?.player ?? ''} ha sido expulsado de la sala.`;
      case 'host_left_handover':
        return `👑 ${params?.prev ?? ''} salió de la sala. ${params?.next ?? ''} es ahora el anfitrión.`;
      default:
        return fallback;
    }
  },
  chatHeader: 'Chat',
  chatEmpty: 'Aún no hay mensajes…',
  chatPlaceholder: 'Escribe un mensaje...',
  sendMessage: 'Enviar mensaje',
  typingOne: (name) => `${name} está escribiendo…`,
  typingMany: (names) => `${names} están escribiendo…`,
  reconnecting: 'Reconectando…',
  raceLabel: 'Carrera',
  reactTooltip: 'Enviar reacción',
  historyTitle: 'Histórico',
  historyEmpty: 'Aún no ha sonado ninguna canción.',
  viewHistoryBtn: (n) => `Ver histórico de canciones (${n})`,
  winnerBoardTitle: (name) => `Cartón ganador de ${name}`,
  autoNextTitle: 'Avance automático',
  autoNextDesc: 'Pasa a la siguiente ronda 3s tras marcar todos',
  autoNextShort: 'Auto (3s)',
  manualMode: 'Manual',
  autoNextCountdown: (sec) => `Siguiente canción en ${sec}s…`,
  forceNextTitle: 'Forzar siguiente categoría',
  forceRandom: 'Aleatoria',
  forceNextHint: 'Se mostrará a todos que fue elegida manualmente.',
  manualPickBadge: 'Elegida manualmente por el anfitrión',
  close: 'Cerrar',
  scanToJoin: 'Escanea para entrar',
  generatingQr: 'Generando QR…',
  shareLink: 'Compartir enlace',
  linkCopied: 'Enlace copiado',
  createdBy: 'Creado por',
  aboutDesc: 'Juego de bingo musical multijugador para móviles con salas en tiempo real, cartones equilibrados 5×5 y packs temáticos.',
  aboutTrigger: 'pacotato · Acerca de',
  feedbackTitle: 'Bugs y sugerencias',
  feedbackBug: 'Bug',
  feedbackSuggestion: 'Sugerencia',
  feedbackPlaceholder: 'Cuéntanos qué mejorarías o si encontraste algún fallo...',
  feedbackSend: 'Enviar',
  feedbackSending: 'Enviando...',
  feedbackSent: '¡Gracias! Mensaje enviado correctamente.',
  feedbackError: 'No se pudo enviar. Inténtalo de nuevo.',
  gotIt: '¡Entendido!',
  rulesSteps: [
    {
      title: 'Gira la ruleta',
      desc: 'Al empezar cada ronda, la ruleta elige una categoría de color (Título, Artista, Año, Década…).',
    },
    {
      title: 'Escucha y responde',
      desc: 'Suena un fragmento de canción. Escribe o gira las ruedas antes de que acabe el tiempo (si se agota, se envía lo que tengas en pantalla).',
    },
    {
      title: 'Tacha tu cartón',
      desc: 'Si aciertas, tienes 20 segundos para elegir y tachar una casilla de ese color en tu cartón 5×5.',
    },
    {
      title: '¡Canta BINGO!',
      desc: 'Gana quien complete primero el objetivo de la sala en fila horizontal o columna vertical (las diagonales no cuentan).',
    },
  ],
  rulesTipTitle: 'Truco:',
  rulesTipBody: 'No hace falta poner tildes ni escribirlo perfecto; también valen apellidos conocidos (ej. Bisbal).',
  rulesSalonTitle: 'Modo salón:',
  rulesSalonBody: 'Si estáis en la misma habitación, activa Modo salón para que suene solo en un móvil y evitar eco.',
  hostChatVisible: 'Visible para todos',
  hostChatHidden: 'Oculto',
  enable: 'Activar',
  disable: 'Desactivar',
  noOtherPlayers: 'No hay otros jugadores en la sala todavía.',
  handOver: 'Ceder',
  confirmBan: 'Confirmar ban',
  no: 'No',
  kickBanTooltip: 'Expulsar y banear',
  shareText: (code) => `¡Únete a mi partida de Bingo Musical! 🪩🎵 Sala: ${code}`,
  copiedToast: 'Enlace copiado al portapapeles',
  categories: {
    title: { label: 'Título', shortLabel: 'TÍTULO', prompt: '¿Cuál es el título de la canción?' },
    artist: { label: 'Artista / Grupo', shortLabel: 'ARTISTA', prompt: '¿Quién canta o toca esta canción?' },
    exact_year: { label: 'Año exacto', shortLabel: 'AÑO', prompt: '¿En qué año exacto salió?' },
    year_pm3: { label: 'Año (±3)', shortLabel: '±3 AÑOS', prompt: '¿En qué año salió? (Margen ±3 años)' },
    decade: { label: 'Década', shortLabel: 'DÉCADA', prompt: '¿De qué década es esta canción?' },
    before_2000: { label: '¿Antes del 2000?', shortLabel: '<2000?', prompt: '¿Salió antes del año 2000 o a partir del 2000?' },
    year_pm4: { label: 'Año (±4)', shortLabel: '±4 AÑOS', prompt: '¿En qué año salió? (Margen ±4 años)' },
    year_pm2: { label: 'Año (±2)', shortLabel: '±2 AÑOS', prompt: '¿En qué año salió? (Margen ±2 años)' },
    work_title: { label: 'Película / Serie', shortLabel: 'PELI/SERIE', prompt: '¿De qué película o serie es?' },
    anime_title: { label: 'Anime', shortLabel: 'ANIME', prompt: '¿De qué anime es este tema?' },
    game_title: { label: 'Videojuego', shortLabel: 'JUEGO', prompt: '¿De qué videojuego o saga es?' },
    lead_star: { label: 'Protagonista', shortLabel: 'PROTA', prompt: '¿Quién protagoniza la película?' },
    media_format: { label: '¿Cine o Serie?', shortLabel: 'CINE/SERIE', prompt: '¿Es de una película o de una serie?' },
    production_country: { label: 'País', shortLabel: 'PAÍS', prompt: '¿De dónde es la producción?' },
    game_origin: { label: 'Compañía', shortLabel: 'COMPAÑÍA', prompt: '¿De qué compañía o plataforma nace el juego?' },
    eurovision_country: { label: 'País', shortLabel: 'PAÍS', prompt: '¿Qué país representó esta canción?' },
    eurovision_winner: { label: '¿Ganó?', shortLabel: '¿GANÓ?', prompt: '¿Ganó Eurovisión esta canción?' },
    composer: { label: 'Compositor', shortLabel: 'AUTOR', prompt: '¿Quién compuso esta obra?' },
    classical_century: { label: 'Siglo', shortLabel: 'SIGLO', prompt: '¿En qué siglo se compuso esta obra?' },
    composer_country: { label: 'Origen', shortLabel: 'ORIGEN', prompt: '¿De dónde era el compositor?' },
    before_1850: { label: '¿Antes 1850?', shortLabel: '<1850?', prompt: '¿Se compuso antes de 1850 o a partir de 1850?' },
    tv_kind: { label: '¿Serie o Show?', shortLabel: 'SERIE/TV', prompt: '¿Es sintonía de una serie o de un programa?' },
    christmas_kind: { label: 'Estilo', shortLabel: 'ESTILO', prompt: '¿Es pop navideño o un villancico clásico?' },
    christmas_lang: { label: 'Idioma', shortLabel: 'IDIOMA', prompt: '¿Está cantada en español o en inglés?' },
  },
  packs: {
    international: 'Hits Globales',
    spanish: 'En Español',
    pop: 'Pop & Himnos',
    fiesta: 'Fiesta & Verbena',
    retro80s90s: 'Puro 80s & 90s',
    retro2000s: 'Puro 2000s & 2010s',
    rock: 'Rock & Himnos',
    urbano: 'Urbano & Reggaetón',
    dance: 'Dance & Electrónica',
    indie_es: 'Indie Español',
    classics60s70s: 'Clásicos 60s & 70s',
    ballads: 'Baladas & Himnos',
    disney: 'Disney & Infancia',
    anime: 'Anime & Openings',
    videogames: 'Videojuegos',
    movies: 'Cine & Series',
    soundtracks: 'Bandas Sonoras',
    eurovision: 'Eurovisión',
    classical: 'Música Clásica',
    tv_spain: 'Sintonías de TV',
    christmas: 'Navidad & Villancicos',
  },
};

const EN: TranslationBundle = {
  appName: 'Bingo Musical',
  tagline: 'Guess the song and complete a line',
  languageLabel: 'Language',
  switchToLight: 'Switch to light theme',
  switchToDark: 'Switch to dark theme',
  roomLabel: 'Room',
  fromHost: (host) => `Hosted by ${host}`,
  playerSingular: 'player',
  playerPlural: 'players',
  inProgress: 'In progress',
  roomInactive: 'This room is no longer active. Enter another code below or create a new one.',
  yourNickname: 'Your nickname',
  nicknamePlaceholder: 'e.g. Alex, Luna...',
  createRoom: 'Create room',
  creating: 'Creating...',
  joinWithCode: 'Join with code',
  roomCodeLabel: 'Room code',
  newRoomCodeLabel: 'New room code',
  enterRoom: 'Join room',
  entering: 'Joining...',
  createOwnRoom: 'Create my own room',
  back: 'Back',
  howToPlay: 'How to play',
  mute: 'Mute',
  unmute: 'Unmute',
  muteTooltip: 'Mute music on this device',
  unmuteTooltip: 'Unmute music on this device',
  hostMenu: 'Host menu',
  qrCode: 'QR Code',
  invite: 'Invite',
  inviteTooltip: 'Share or copy invite link',
  copied: 'Copied',
  leaveRoom: 'Leave room',
  roomCode: 'Room code',
  playersCount: (n) => `Players (${n})`,
  youAreHost: 'You are the host',
  waitingStart: 'Waiting to start',
  music: 'Music',
  tracksCount: (n) => `${n} tracks`,
  change: 'Change',
  done: 'Done',
  difficulty: 'Difficulty',
  expert: 'Expert',
  easy: 'Easy',
  expertTip: 'Title, Artist, Exact year, ±3 years & Decade',
  easyTip: 'Artist, Before 2000?, ±4 years, ±2 years & Decade',
  options: 'Options',
  roomMode: 'Room mode',
  online: 'Online',
  onlineSub: 'Audio on all devices + chat',
  onlineTip: 'Music plays on every device and live chat is enabled',
  salonMode: 'Living room (together)',
  salonShort: 'Living room',
  salonSub: 'Host audio only · no chat',
  salonTip: 'Music plays only on the host device to avoid echo and hides chat',
  roomChat: 'Room chat',
  chatOn: 'Chat enabled',
  chatOff: 'Chat disabled',
  chatOnTip: 'Players can send live text messages',
  chatOffTip: 'Hides chat for a cleaner screen',
  noChatShort: 'No chat',
  winGoal: 'Win condition',
  oneLine: '1 line',
  twoLines: '2 lines',
  fullCard: 'Full card',
  oneLineTip: 'First to complete 1 horizontal row or 1 vertical column wins',
  twoLinesTip: 'First to complete 2 rows or columns (no diagonals) wins',
  fullCardTip: 'Long game: mark all 25 squares to win',
  eraTitle: 'Music era',
  allEras: 'All eras',
  before2000Short: 'Pre-2000',
  modern2000Short: '2000 – now',
  allErasTip: 'Includes songs from every decade',
  before2000Tip: 'Only songs released up to 1999',
  modern2000Tip: 'Only songs released from 2000 onwards',
  roundTime: 'Round timer',
  roundTimeTip: (sec) => `Players get ${sec} seconds per round to answer`,
  myCard: 'My 5×5 card',
  hideCard: 'Hide card',
  myCardTip: 'Preview your 5×5 bingo board',
  howToPlayTip: 'Read a quick summary of the rules',
  startGame: 'Start game',
  waitingHostStart: 'Waiting for the host to start…',
  roundNum: (n) => `Round ${n}`,
  tapToEnableAudio: 'Tap to enable audio',
  spinningWheel: 'Spinning the wheel…',
  roundCategory: 'Round category',
  audioUnavailable: 'Audio preview unavailable for this track.',
  mutedHint: 'Muted · tap "Unmute" above to listen.',
  titlePlaceholder: 'Song title...',
  artistPlaceholder: 'Artist or band...',
  workTitlePlaceholder: 'Movie or TV show...',
  animePlaceholder: 'Anime title...',
  gamePlaceholder: 'Video game or series...',
  leadStarPlaceholder: 'Lead actor, actress or character...',
  standardPacksTab: 'Standard',
  specialPacksTab: 'Special',
  specialPacksHint: 'Pick 1 special pack: the wheel and 5×5 card adapt their questions to that theme.',
  mediaMovie: 'Movie',
  mediaSeries: 'TV Series',
  countryUS: 'USA',
  countryUK: 'UK',
  countryEU: 'Europe',
  countryOther: 'Japan / Other',
  gameNintendo: 'Nintendo',
  gamePlayStation: 'PlayStation',
  gameJapan: 'Japan (Sega/FF…)',
  gamePcMulti: 'PC / Xbox / Multi',
  euroCountryPlaceholder: 'Country (e.g. Sweden, Spain, Italy)...',
  composerPlaceholder: 'Composer (e.g. Mozart, Beethoven)...',
  euroWon: 'Won Eurovision',
  euroNotWon: 'Did not win',
  centuryPrefix: 'Century',
  composerDeAt: 'Germany / Austria',
  composerIt: 'Italy',
  composerFr: 'France',
  composerOther: 'Russia / Other',
  before1850Btn: 'Before 1850',
  after1850Btn: '1850 or later',
  tvSeries: 'TV Series',
  tvShow: 'TV Show / Contest',
  christmasPop: 'Christmas Pop',
  christmasCarol: 'Classic Carol',
  langSpanish: 'Spanish',
  langEnglish: 'English',
  confirmAnswer: 'Confirm answer',
  updateAnswer: 'Update answer',
  confirmVal: (val) => `Confirm ${val}`,
  updateVal: (val) => `Update to ${val}`,
  before2000Btn: 'Before 2000',
  after2000Btn: '2000 or later',
  savedAnswer: (val) => `Saved: ${val}`,
  answeredCount: (a, total) => `${a}/${total} answered`,
  skip: 'Skip',
  skipTip: 'End the timer now and reveal the song',
  youGotIt: 'CORRECT!',
  wrongAnswer: 'WRONG',
  noAnswer: 'NO ANSWER',
  pickTile: (cat) => `Pick a ${cat} tile`,
  tileMarked: 'Tile marked',
  markTimeUp: 'Marking time ended',
  yourAnswerWas: (val) => `Your answer: ${val}`,
  correctAnswerWas: (val) => `Correct answer: ${val}`,
  noAnswerInTime: 'No answer submitted in time',
  replayAudio: 'Replay clip',
  tabMyCard: (best) => `My card (${best}/5)`,
  tabAnswers: (n) => `Answers (${n})`,
  tapTilePrompt: (cat) => `Tap a ${cat} tile`,
  tileMarkedThisRound: '✓ Tile marked this round',
  hostOverrideHint: 'As host, tap any player’s status to approve or reject borderline answers.',
  offline: 'Offline',
  marking: 'Picking…',
  correctBtn: 'Right',
  wrongBtn: 'Wrong',
  noAnswerShort: 'No answer',
  nextRound: 'Next round',
  nextRoundWaiting: (n, sec) => `Next round (${n} picking · ${sec}s)`,
  pickGlowingTile: 'Tap a glowing tile on your card',
  waitingNextRound: 'Waiting for the next round…',
  bingoTitle: 'BINGO!',
  completedInRounds: (n) => `Finished in ${n} rounds`,
  playAgain: 'Play again',
  waitingNewGame: 'Waiting for a new game…',
  tilesAndHits: (tiles, hits) => `${tiles} tiles · ${hits} correct`,
  andWord: 'and',
  awardFastest: 'Fastest player',
  awardAccuracy: 'Best accuracy',
  awardStreak: 'Unstoppable streak',
  awardFastestDetail: (sec) => `${sec.toFixed(1)}s avg`,
  awardAccuracyDetail: (pct) => `${pct}% accuracy`,
  awardStreakDetail: (count) => `${count} in a row`,
  leaveConfirmTitle: 'Leave the game?',
  leaveConfirmDesc: 'Your card and score stay saved if you rejoin from this device.',
  stayInGame: 'Keep playing',
  leaveNow: 'Leave',
  formatNotice: (code, params, fallback) => {
    switch (code) {
      case 'chat_enabled':
        return '💬 The host enabled chat.';
      case 'chat_disabled':
        return '🔕 The host disabled chat.';
      case 'one_away_bingo':
        return `🔥 ${params?.player ?? ''} is 1 tile away from BINGO!`;
      case 'host_disconnected_handover':
        return `👑 ${params?.prev ?? ''} disconnected. ${params?.next ?? ''} is now the host.`;
      case 'host_transferred':
        return `👑 ${params?.prev ?? ''} handed host to ${params?.next ?? ''}.`;
      case 'player_kicked':
        return `🚫 ${params?.player ?? ''} was removed from the room.`;
      case 'host_left_handover':
        return `👑 ${params?.prev ?? ''} left the room. ${params?.next ?? ''} is now the host.`;
      default:
        return fallback;
    }
  },
  chatHeader: 'Chat',
  chatEmpty: 'No messages yet…',
  chatPlaceholder: 'Write a message...',
  sendMessage: 'Send message',
  typingOne: (name) => `${name} is typing…`,
  typingMany: (names) => `${names} are typing…`,
  reconnecting: 'Reconnecting…',
  raceLabel: 'Race',
  reactTooltip: 'Send reaction',
  historyTitle: 'History',
  historyEmpty: 'No songs played yet.',
  viewHistoryBtn: (n) => `View song history (${n})`,
  winnerBoardTitle: (name) => `${name}’s winning card`,
  autoNextTitle: 'Auto-advance',
  autoNextDesc: 'Starts next round 3s after everyone marks',
  autoNextShort: 'Auto (3s)',
  manualMode: 'Manual',
  autoNextCountdown: (sec) => `Next song in ${sec}s…`,
  forceNextTitle: 'Force next category',
  forceRandom: 'Random',
  forceNextHint: 'Everyone will see it was picked manually.',
  manualPickBadge: 'Manually picked by host',
  close: 'Close',
  scanToJoin: 'Scan to join',
  generatingQr: 'Generating QR…',
  shareLink: 'Share link',
  linkCopied: 'Link copied',
  createdBy: 'Created by',
  aboutDesc: 'Multiplayer mobile music bingo with real-time rooms, balanced 5×5 cards, and themed packs.',
  aboutTrigger: 'pacotato · About',
  feedbackTitle: 'Bugs & suggestions',
  feedbackBug: 'Bug',
  feedbackSuggestion: 'Suggestion',
  feedbackPlaceholder: 'Tell us what to improve or report an issue...',
  feedbackSend: 'Send',
  feedbackSending: 'Sending...',
  feedbackSent: 'Thanks! Your message has been sent.',
  feedbackError: 'Could not send. Please try again.',
  gotIt: 'Got it!',
  rulesSteps: [
    {
      title: 'Spin the wheel',
      desc: 'Each round, the wheel picks a colored category (Title, Artist, Year, Decade…).',
    },
    {
      title: 'Listen and answer',
      desc: 'A song clip plays. Type or scroll the wheels before time runs out (auto-submits at 0s).',
    },
    {
      title: 'Mark your card',
      desc: 'If you’re right, you have 20 seconds to pick and cross off a matching-color square on your 5×5 board.',
    },
    {
      title: 'Call BINGO!',
      desc: 'First player to complete the room’s goal in horizontal rows or vertical columns wins (no diagonals).',
    },
  ],
  rulesTipTitle: 'Tip:',
  rulesTipBody: 'Small typos and accents are forgiven, and recognizable solo surnames also count.',
  rulesSalonTitle: 'Living room mode:',
  rulesSalonBody: 'Playing in the same room? Turn on Living room mode so music plays only on one device without echo.',
  hostChatVisible: 'Visible to everyone',
  hostChatHidden: 'Hidden',
  enable: 'Enable',
  disable: 'Disable',
  noOtherPlayers: 'No other players in the room yet.',
  handOver: 'Make host',
  confirmBan: 'Confirm ban',
  no: 'No',
  kickBanTooltip: 'Kick & ban',
  shareText: (code) => `Join my Bingo Musical game! 🪩🎵 Room: ${code}`,
  copiedToast: 'Link copied to clipboard',
  categories: {
    title: { label: 'Title', shortLabel: 'TITLE', prompt: 'What is the song title?' },
    artist: { label: 'Artist / Band', shortLabel: 'ARTIST', prompt: 'Who sings or performs this song?' },
    exact_year: { label: 'Exact year', shortLabel: 'YEAR', prompt: 'What exact year was it released?' },
    year_pm3: { label: 'Year (±3)', shortLabel: '±3 YRS', prompt: 'What year was it released? (±3 years)' },
    decade: { label: 'Decade', shortLabel: 'DECADE', prompt: 'Which decade is this song from?' },
    before_2000: { label: 'Before 2000?', shortLabel: '<2000?', prompt: 'Released before 2000 or from 2000 onwards?' },
    year_pm4: { label: 'Year (±4)', shortLabel: '±4 YRS', prompt: 'What year was it released? (±4 years)' },
    year_pm2: { label: 'Year (±2)', shortLabel: '±2 YRS', prompt: 'What year was it released? (±2 years)' },
    work_title: { label: 'Movie / TV', shortLabel: 'MOVIE/TV', prompt: 'Which movie or show is this from?' },
    anime_title: { label: 'Anime', shortLabel: 'ANIME', prompt: 'Which anime is this song from?' },
    game_title: { label: 'Video Game', shortLabel: 'GAME', prompt: 'Which video game or series is this from?' },
    lead_star: { label: 'Lead Star', shortLabel: 'LEAD', prompt: 'Who stars in this movie? (Actor or character)' },
    media_format: { label: 'Movie or TV?', shortLabel: 'MOVIE/TV?', prompt: 'Is this from a movie or a TV series?' },
    production_country: { label: 'Country', shortLabel: 'COUNTRY', prompt: 'Where was it produced?' },
    game_origin: { label: 'Company', shortLabel: 'COMPANY', prompt: 'Which company or platform is it from?' },
    eurovision_country: { label: 'Country', shortLabel: 'COUNTRY', prompt: 'Which country did this song represent?' },
    eurovision_winner: { label: 'Winner?', shortLabel: 'WINNER?', prompt: 'Did this song win Eurovision?' },
    composer: { label: 'Composer', shortLabel: 'COMPOSER', prompt: 'Who composed this piece?' },
    classical_century: { label: 'Century', shortLabel: 'CENTURY', prompt: 'Which century was this piece composed in?' },
    composer_country: { label: 'Origin', shortLabel: 'ORIGIN', prompt: 'Where was the composer from?' },
    before_1850: { label: 'Before 1850?', shortLabel: '<1850?', prompt: 'Composed before 1850 or from 1850 onwards?' },
    tv_kind: { label: 'Series or Show?', shortLabel: 'SERIES/TV', prompt: 'Is this a TV series or a TV show theme?' },
    christmas_kind: { label: 'Style', shortLabel: 'STYLE', prompt: 'Is it a Christmas pop hit or a classic carol?' },
    christmas_lang: { label: 'Language', shortLabel: 'LANG', prompt: 'Is it sung in Spanish or English?' },
  },
  packs: {
    international: 'Global Hits',
    spanish: 'Spanish Hits',
    pop: 'Pop Anthems',
    fiesta: 'Party & Fiesta',
    retro80s90s: 'Pure 80s & 90s',
    retro2000s: 'Pure 2000s & 2010s',
    rock: 'Rock Anthems',
    urbano: 'Urban & Reggaeton',
    dance: 'Dance & Electronic',
    indie_es: 'Spanish Indie',
    classics60s70s: '60s & 70s Classics',
    ballads: 'Power Ballads',
    disney: 'Disney & Kids',
    anime: 'Anime & Openings',
    videogames: 'Video Games',
    movies: 'Movies & TV',
    soundtracks: 'Movie Soundtracks',
    eurovision: 'Eurovision',
    classical: 'Classical Music',
    tv_spain: 'TV Themes',
    christmas: 'Christmas & Carols',
  },
};

const FR: TranslationBundle = {
  ...EN,
  tagline: 'Devinez la chanson et complétez une ligne',
  languageLabel: 'Langue',
  switchToLight: 'Passer en thème clair',
  switchToDark: 'Passer en thème sombre',
  roomLabel: 'Salon',
  fromHost: (host) => `Par ${host}`,
  playerSingular: 'joueur',
  playerPlural: 'joueurs',
  inProgress: 'En cours',
  roomInactive: 'Ce salon n’est plus actif. Entrez un autre code ou créez-en un nouveau.',
  yourNickname: 'Votre pseudo',
  nicknamePlaceholder: 'Ex : Léo, Luna...',
  createRoom: 'Créer un salon',
  creating: 'Création...',
  joinWithCode: 'Rejoindre avec un code',
  roomCodeLabel: 'Code du salon',
  newRoomCodeLabel: 'Nouveau code',
  enterRoom: 'Rejoindre',
  entering: 'Connexion...',
  createOwnRoom: 'Créer mon propre salon',
  back: 'Retour',
  howToPlay: 'Règles du jeu',
  mute: 'Couper',
  unmute: 'Activer',
  muteTooltip: 'Couper la musique sur cet appareil',
  unmuteTooltip: 'Activer le son sur cet appareil',
  hostMenu: 'Menu de l’hôte',
  qrCode: 'Code QR',
  invite: 'Inviter',
  inviteTooltip: 'Partager ou copier le lien d’invitation',
  copied: 'Copié',
  leaveRoom: 'Quitter le salon',
  roomCode: 'Code du salon',
  playersCount: (n) => `Joueurs (${n})`,
  youAreHost: 'Vous êtes l’hôte',
  waitingStart: 'En attente',
  music: 'Musique',
  tracksCount: (n) => `${n} titres`,
  change: 'Changer',
  done: 'OK',
  difficulty: 'Difficulté',
  expert: 'Expert',
  easy: 'Facile',
  options: 'Options',
  roomMode: 'Mode du salon',
  online: 'En ligne',
  onlineSub: 'Audio partout + chat',
  salonMode: 'Mode salon (tous ensemble)',
  salonShort: 'Mode salon',
  salonSub: 'Audio hôte seul · sans chat',
  roomChat: 'Chat du salon',
  chatOn: 'Chat activé',
  chatOff: 'Chat désactivé',
  noChatShort: 'Sans chat',
  winGoal: 'Objectif',
  oneLine: '1 ligne',
  twoLines: '2 lignes',
  fullCard: 'Carton plein',
  eraTitle: 'Époque',
  allEras: 'Toutes les époques',
  before2000Short: 'Avant 2000',
  modern2000Short: '2000 – auj.',
  roundTime: 'Durée par manche',
  myCard: 'Ma grille 5×5',
  hideCard: 'Masquer grille',
  startGame: 'Lancer la partie',
  waitingHostStart: 'En attente de l’hôte…',
  roundNum: (n) => `Manche ${n}`,
  tapToEnableAudio: 'Appuyez pour activer le son',
  spinningWheel: 'La roue tourne…',
  roundCategory: 'Catégorie de la manche',
  titlePlaceholder: 'Titre de la chanson...',
  artistPlaceholder: 'Artiste ou groupe...',
  workTitlePlaceholder: 'Film ou série...',
  animePlaceholder: 'Nom de l’anime...',
  gamePlaceholder: 'Jeu vidéo ou saga...',
  leadStarPlaceholder: 'Acteur, actrice ou personnage...',
  standardPacksTab: 'Standard',
  specialPacksTab: 'Spéciaux',
  specialPacksHint: 'Choisissez 1 thème spécial : les questions s’adaptent automatiquement.',
  mediaMovie: 'Film',
  mediaSeries: 'Série',
  countryUS: 'États-Unis',
  countryUK: 'Royaume-Uni',
  countryEU: 'Europe',
  countryOther: 'Japon / Autre',
  gameJapan: 'Japon (Sega/FF…)',
  confirmAnswer: 'Valider',
  updateAnswer: 'Mettre à jour',
  confirmVal: (val) => `Valider ${val}`,
  updateVal: (val) => `Mettre à jour (${val})`,
  before2000Btn: 'Avant 2000',
  after2000Btn: '2000 ou après',
  savedAnswer: (val) => `Envoyée : ${val}`,
  answeredCount: (a, total) => `${a}/${total} ont répondu`,
  skip: 'Passer',
  youGotIt: 'BIEN JOUÉ !',
  wrongAnswer: 'RATÉ',
  noAnswer: 'SANS RÉPONSE',
  pickTile: (cat) => `Cochez une case ${cat}`,
  tileMarked: 'Case cochée',
  markTimeUp: 'Temps écoulé',
  yourAnswerWas: (val) => `Votre réponse : ${val}`,
  correctAnswerWas: (val) => `Bonne réponse : ${val}`,
  noAnswerInTime: 'Aucune réponse envoyée à temps',
  tabMyCard: (best) => `Ma grille (${best}/5)`,
  tabAnswers: (n) => `Réponses (${n})`,
  tapTilePrompt: (cat) => `Touchez une case ${cat}`,
  tileMarkedThisRound: '✓ Case cochée cette manche',
  correctBtn: 'Bon',
  wrongBtn: 'Faux',
  noAnswerShort: 'Sans réponse',
  nextRound: 'Manche suivante',
  nextRoundWaiting: (n, sec) => `Manche suivante (${n} en cours · ${sec}s)`,
  pickGlowingTile: 'Touchez une case illuminée',
  waitingNextRound: 'En attente de la manche suivante…',
  bingoTitle: 'BINGO !',
  completedInRounds: (n) => `Terminé en ${n} manches`,
  playAgain: 'Rejouer',
  waitingNewGame: 'En attente d’une nouvelle partie…',
  tilesAndHits: (tiles, hits) => `${tiles} cases · ${hits} bonnes`,
  andWord: 'et',
  awardFastest: 'Le plus rapide',
  awardAccuracy: 'Meilleure précision',
  awardStreak: 'Série imparable',
  awardFastestDetail: (sec) => `${sec.toFixed(1).replace('.', ',')}s moy.`,
  awardAccuracyDetail: (pct) => `${pct}% de réussite`,
  awardStreakDetail: (count) => `${count} de suite`,
  leaveConfirmTitle: 'Quitter la partie ?',
  leaveConfirmDesc: 'Votre grille et votre score sont conservés si vous revenez depuis cet appareil.',
  stayInGame: 'Rester',
  leaveNow: 'Quitter',
  formatNotice: (code, params, fallback) => {
    switch (code) {
      case 'chat_enabled':
        return '💬 L’hôte a activé le chat.';
      case 'chat_disabled':
        return '🔕 L’hôte a désactivé le chat.';
      case 'one_away_bingo':
        return `🔥 Plus qu’1 case pour ${params?.player ?? ''} avant le BINGO !`;
      case 'host_disconnected_handover':
        return `👑 ${params?.prev ?? ''} s’est déconnecté. ${params?.next ?? ''} est maintenant l’hôte.`;
      case 'host_transferred':
        return `👑 ${params?.prev ?? ''} a passé le rôle d’hôte à ${params?.next ?? ''}.`;
      case 'player_kicked':
        return `🚫 ${params?.player ?? ''} a été exclu du salon.`;
      case 'host_left_handover':
        return `👑 ${params?.prev ?? ''} a quitté le salon. ${params?.next ?? ''} est maintenant l’hôte.`;
      default:
        return fallback;
    }
  },
  chatEmpty: 'Aucun message…',
  chatPlaceholder: 'Écrire un message...',
  typingOne: (name) => `${name} écrit…`,
  typingMany: (names) => `${names} écrivent…`,
  reconnecting: 'Reconnexion…',
  raceLabel: 'Course',
  reactTooltip: 'Envoyer une réaction',
  historyTitle: 'Historique',
  historyEmpty: 'Aucune chanson jouée.',
  viewHistoryBtn: (n) => `Voir l’historique (${n})`,
  winnerBoardTitle: (name) => `Grille gagnante de ${name}`,
  autoNextTitle: 'Passage auto',
  autoNextDesc: 'Passe à la suivante 3s après que tous ont coché',
  autoNextShort: 'Auto (3s)',
  manualMode: 'Manuel',
  autoNextCountdown: (sec) => `Chanson suivante dans ${sec}s…`,
  forceNextTitle: 'Forcer la catégorie',
  forceRandom: 'Aléatoire',
  forceNextHint: 'Visible par tous comme choix manuel.',
  manualPickBadge: 'Choisie manuellement par l’hôte',
  close: 'Fermer',
  scanToJoin: 'Scannez pour rejoindre',
  shareLink: 'Partager le lien',
  linkCopied: 'Lien copié',
  createdBy: 'Créé par',
  aboutTrigger: 'pacotato · À propos',
  feedbackTitle: 'Bugs et suggestions',
  feedbackBug: 'Bug',
  feedbackSuggestion: 'Suggestion',
  feedbackPlaceholder: 'Signalez un bug ou proposez une amélioration...',
  feedbackSend: 'Envoyer',
  feedbackSending: 'Envoi...',
  feedbackSent: 'Merci ! Votre message a bien été envoyé.',
  feedbackError: 'Impossible d’envoyer. Réessayez.',
  gotIt: 'Compris !',
  enable: 'Activer',
  disable: 'Désactiver',
  handOver: 'Nommer hôte',
  confirmBan: 'Confirmer ban',
  no: 'Non',
  categories: {
    title: { label: 'Titre', shortLabel: 'TITRE', prompt: 'Quel est le titre de la chanson ?' },
    artist: { label: 'Artiste / Groupe', shortLabel: 'ARTISTE', prompt: 'Qui chante ou joue ce morceau ?' },
    exact_year: { label: 'Année exacte', shortLabel: 'ANNÉE', prompt: 'En quelle année exacte est-elle sortie ?' },
    year_pm3: { label: 'Année (±3)', shortLabel: '±3 ANS', prompt: 'En quelle année est-elle sortie ? (±3 ans)' },
    decade: { label: 'Décennie', shortLabel: 'DÉCENNIE', prompt: 'De quelle décennie date cette chanson ?' },
    before_2000: { label: 'Avant 2000 ?', shortLabel: '<2000 ?', prompt: 'Sortie avant 2000 ou à partir de 2000 ?' },
    year_pm4: { label: 'Année (±4)', shortLabel: '±4 ANS', prompt: 'En quelle année est-elle sortie ? (±4 ans)' },
    year_pm2: { label: 'Année (±2)', shortLabel: '±2 ANS', prompt: 'En quelle année est-elle sortie ? (±2 ans)' },
    work_title: { label: 'Film / Série', shortLabel: 'FILM/SÉRIE', prompt: 'De quel film ou série vient ce thème ?' },
    anime_title: { label: 'Anime', shortLabel: 'ANIME', prompt: 'De quel anime vient ce morceau ?' },
    game_title: { label: 'Jeu Vidéo', shortLabel: 'JEU', prompt: 'De quel jeu vidéo ou saga vient ce thème ?' },
    lead_star: { label: 'Acteur / Héros', shortLabel: 'HÉROS', prompt: 'Qui joue le rôle principal ?' },
    media_format: { label: 'Film ou Série ?', shortLabel: 'FILM/SÉRIE', prompt: 'Est-ce un film ou une série ?' },
    production_country: { label: 'Pays', shortLabel: 'PAYS', prompt: 'D’où vient la production ?' },
    game_origin: { label: 'Éditeur', shortLabel: 'ÉDITEUR', prompt: 'De quel éditeur ou plateforme vient ce jeu ?' },
    eurovision_country: { label: 'Pays', shortLabel: 'PAYS', prompt: 'Quel pays représentait cette chanson ?' },
    eurovision_winner: { label: 'Gagnant ?', shortLabel: 'GAGNÉ ?', prompt: 'Cette chanson a-t-elle gagné l’Eurovision ?' },
    composer: { label: 'Compositeur', shortLabel: 'AUTEUR', prompt: 'Qui a composé cette œuvre ?' },
    classical_century: { label: 'Siècle', shortLabel: 'SIÈCLE', prompt: 'Au cours de quel siècle a-t-elle été composée ?' },
    composer_country: { label: 'Origine', shortLabel: 'ORIGINE', prompt: 'D’où venait le compositeur ?' },
    before_1850: { label: 'Avant 1850 ?', shortLabel: '<1850 ?', prompt: 'Composée avant 1850 ou à partir de 1850 ?' },
    tv_kind: { label: 'Série ou Émission ?', shortLabel: 'SÉRIE/TV', prompt: 'Est-ce une série ou une émission TV ?' },
    christmas_kind: { label: 'Style', shortLabel: 'STYLE', prompt: 'Tube pop de Noël ou chant traditionnel ?' },
    christmas_lang: { label: 'Langue', shortLabel: 'LANGUE', prompt: 'Chantée en espagnol ou en anglais ?' },
  },
  packs: {
    international: 'Hits Mondiaux',
    spanish: 'Hits Espagnols',
    pop: 'Pop & Hymnes',
    fiesta: 'Fête & Fiesta',
    retro80s90s: 'Pur 80s & 90s',
    retro2000s: 'Pur 2000s & 2010s',
    rock: 'Rock & Hymnes',
    urbano: 'Urbain & Reggaeton',
    dance: 'Dance & Électro',
    indie_es: 'Indie Espagnol',
    classics60s70s: 'Classiques 60s & 70s',
    ballads: 'Ballades & Hymnes',
    disney: 'Disney & Enfance',
    anime: 'Anime & Openings',
    videogames: 'Jeux Vidéo',
    movies: 'Ciné & Séries',
    soundtracks: 'Bandes Originales',
    eurovision: 'Eurovision',
    classical: 'Musique Classique',
    tv_spain: 'Génériques TV',
    christmas: 'Noël & Chants',
  },
};

const DE: TranslationBundle = {
  ...EN,
  tagline: 'Errate den Song und vervollständige eine Reihe',
  languageLabel: 'Sprache',
  switchToLight: 'Zum hellen Design wechseln',
  switchToDark: 'Zum dunklen Design wechseln',
  roomLabel: 'Raum',
  fromHost: (host) => `Von ${host}`,
  playerSingular: 'Spieler',
  playerPlural: 'Spieler',
  inProgress: 'Läuft',
  roomInactive: 'Dieser Raum ist nicht mehr aktiv. Gib unten einen anderen Code ein.',
  yourNickname: 'Dein Spitzname',
  createRoom: 'Raum erstellen',
  creating: 'Erstelle...',
  joinWithCode: 'Mit Code beitreten',
  roomCodeLabel: 'Raumcode',
  newRoomCodeLabel: 'Neuer Raumcode',
  enterRoom: 'Beitreten',
  entering: 'Beitreten...',
  createOwnRoom: 'Eigenen Raum erstellen',
  back: 'Zurück',
  howToPlay: 'Spielregeln',
  mute: 'Stumm',
  unmute: 'Ton an',
  hostMenu: 'Host-Menü',
  invite: 'Einladen',
  copied: 'Kopiert',
  leaveRoom: 'Raum verlassen',
  roomCode: 'Raumcode',
  playersCount: (n) => `Spieler (${n})`,
  youAreHost: 'Du bist Host',
  waitingStart: 'Warten auf Start',
  music: 'Musik',
  tracksCount: (n) => `${n} Songs`,
  change: 'Ändern',
  done: 'Fertig',
  difficulty: 'Schwierigkeit',
  expert: 'Experte',
  easy: 'Einfach',
  options: 'Optionen',
  roomMode: 'Raummodus',
  online: 'Online',
  salonMode: 'Wohnzimmer (zusammen)',
  salonShort: 'Wohnzimmer',
  roomChat: 'Raum-Chat',
  chatOn: 'Chat an',
  chatOff: 'Chat aus',
  noChatShort: 'Kein Chat',
  winGoal: 'Gewinnziel',
  oneLine: '1 Reihe',
  twoLines: '2 Reihen',
  fullCard: 'Volle Karte',
  eraTitle: 'Musikepoche',
  allEras: 'Alle Epochen',
  before2000Short: 'Vor 2000',
  modern2000Short: '2000 – heute',
  roundTime: 'Zeit pro Runde',
  myCard: 'Meine 5×5-Karte',
  hideCard: 'Karte ausblenden',
  startGame: 'Spiel starten',
  waitingHostStart: 'Warte auf den Host…',
  roundNum: (n) => `Runde ${n}`,
  tapToEnableAudio: 'Tippen für Ton',
  spinningWheel: 'Glücksrad dreht sich…',
  roundCategory: 'Kategorie der Runde',
  titlePlaceholder: 'Songtitel...',
  artistPlaceholder: 'Künstler oder Band...',
  workTitlePlaceholder: 'Film oder Serie...',
  animePlaceholder: 'Anime-Name...',
  gamePlaceholder: 'Videospiel oder Reihe...',
  leadStarPlaceholder: 'Hauptdarsteller oder Figur...',
  standardPacksTab: 'Standard',
  specialPacksTab: 'Spezial',
  specialPacksHint: 'Wähle 1 Spezial-Pack: Fragen und Bingo-Karte passen sich dem Thema an.',
  mediaMovie: 'Film',
  mediaSeries: 'Serie',
  countryUS: 'USA',
  countryUK: 'UK',
  countryEU: 'Europa',
  countryOther: 'Japan / Andere',
  gameJapan: 'Japan (Sega/FF…)',
  confirmAnswer: 'Bestätigen',
  updateAnswer: 'Aktualisieren',
  confirmVal: (val) => `${val} bestätigen`,
  updateVal: (val) => `Auf ${val} ändern`,
  before2000Btn: 'Vor 2000',
  after2000Btn: 'Ab 2000',
  savedAnswer: (val) => `Gespeichert: ${val}`,
  answeredCount: (a, total) => `${a}/${total} geantwortet`,
  skip: 'Überspringen',
  youGotIt: 'RICHTIG!',
  wrongAnswer: 'FALSCH',
  noAnswer: 'KEINE ANTWORT',
  pickTile: (cat) => `Wähle ein ${cat}-Feld`,
  tileMarked: 'Feld markiert',
  markTimeUp: 'Zeit abgelaufen',
  yourAnswerWas: (val) => `Deine Antwort: ${val}`,
  correctAnswerWas: (val) => `Richtige Antwort: ${val}`,
  noAnswerInTime: 'Keine Antwort rechtzeitig gesendet',
  tabMyCard: (best) => `Meine Karte (${best}/5)`,
  tabAnswers: (n) => `Antworten (${n})`,
  tapTilePrompt: (cat) => `Tippe auf ein ${cat}-Feld`,
  correctBtn: 'Richtig',
  wrongBtn: 'Falsch',
  noAnswerShort: 'Keine Antwort',
  nextRound: 'Nächste Runde',
  nextRoundWaiting: (n, sec) => `Nächste Runde (${n} wählen · ${sec}s)`,
  pickGlowingTile: 'Tippe auf ein leuchtendes Feld',
  waitingNextRound: 'Warte auf die nächste Runde…',
  bingoTitle: 'BINGO!',
  completedInRounds: (n) => `In ${n} Runden gewonnen`,
  playAgain: 'Nochmal spielen',
  waitingNewGame: 'Warte auf ein neues Spiel…',
  tilesAndHits: (tiles, hits) => `${tiles} Felder · ${hits} Treffer`,
  andWord: 'und',
  awardFastest: 'Am schnellsten',
  awardAccuracy: 'Beste Trefferquote',
  awardStreak: 'Längste Serie',
  chatEmpty: 'Noch keine Nachrichten…',
  typingOne: (name) => `${name} schreibt…`,
  typingMany: (names) => `${names} schreiben…`,
  reconnecting: 'Verbinde neu…',
  raceLabel: 'Rennen',
  reactTooltip: 'Reaktion senden',
  historyTitle: 'Verlauf',
  historyEmpty: 'Noch keine Songs gespielt.',
  viewHistoryBtn: (n) => `Song-Verlauf ansehen (${n})`,
  winnerBoardTitle: (name) => `Gewinnerkarte von ${name}`,
  autoNextTitle: 'Auto-Weiter',
  autoNextDesc: 'Startet 3s nach allen Markierungen automatisch',
  autoNextShort: 'Auto (3s)',
  manualMode: 'Manuell',
  autoNextCountdown: (sec) => `Nächster Song in ${sec}s…`,
  forceNextTitle: 'Nächste Kategorie festlegen',
  forceRandom: 'Zufällig',
  forceNextHint: 'Für alle als manuelle Wahl sichtbar.',
  manualPickBadge: 'Manuell vom Host gewählt',
  awardFastestDetail: (sec) => `Ø ${sec.toFixed(1).replace('.', ',')}s`,
  awardAccuracyDetail: (pct) => `${pct}% Treffer`,
  awardStreakDetail: (count) => `${count} in Folge`,
  leaveConfirmTitle: 'Spiel verlassen?',
  leaveConfirmDesc: 'Deine Karte und Punkte bleiben gespeichert, wenn du von diesem Gerät zurückkehrst.',
  stayInGame: 'Weiterspielen',
  leaveNow: 'Verlassen',
  formatNotice: (code, params, fallback) => {
    switch (code) {
      case 'chat_enabled':
        return '💬 Der Host hat den Chat aktiviert.';
      case 'chat_disabled':
        return '🔕 Der Host hat den Chat deaktiviert.';
      case 'one_away_bingo':
        return `🔥 ${params?.player ?? ''} fehlt nur noch 1 Feld zum BINGO!`;
      case 'host_disconnected_handover':
        return `👑 ${params?.prev ?? ''} hat die Verbindung verloren. ${params?.next ?? ''} ist jetzt Host.`;
      case 'host_transferred':
        return `👑 ${params?.prev ?? ''} hat die Host-Rolle an ${params?.next ?? ''} übergeben.`;
      case 'player_kicked':
        return `🚫 ${params?.player ?? ''} wurde aus dem Raum entfernt.`;
      case 'host_left_handover':
        return `👑 ${params?.prev ?? ''} hat den Raum verlassen. ${params?.next ?? ''} ist jetzt Host.`;
      default:
        return fallback;
    }
  },
  chatPlaceholder: 'Nachricht schreiben...',
  close: 'Schließen',
  scanToJoin: 'Scannen zum Beitreten',
  shareLink: 'Link teilen',
  linkCopied: 'Link kopiert',
  createdBy: 'Erstellt von',
  aboutTrigger: 'pacotato · Info',
  feedbackTitle: 'Bugs & Vorschläge',
  feedbackBug: 'Bug',
  feedbackSuggestion: 'Vorschlag',
  feedbackPlaceholder: 'Melde einen Fehler oder schlage etwas vor...',
  feedbackSend: 'Senden',
  feedbackSending: 'Sende...',
  feedbackSent: 'Danke! Deine Nachricht wurde gesendet.',
  feedbackError: 'Konnte nicht gesendet werden.',
  gotIt: 'Verstanden!',
  enable: 'Aktivieren',
  disable: 'Deaktivieren',
  handOver: 'Host geben',
  confirmBan: 'Ban bestätigen',
  no: 'Nein',
  categories: {
    title: { label: 'Titel', shortLabel: 'TITEL', prompt: 'Wie heißt der Song?' },
    artist: { label: 'Künstler / Band', shortLabel: 'KÜNSTLER', prompt: 'Wer singt oder spielt diesen Song?' },
    exact_year: { label: 'Genaues Jahr', shortLabel: 'JAHR', prompt: 'In welchem genauen Jahr erschien er?' },
    year_pm3: { label: 'Jahr (±3)', shortLabel: '±3 J.', prompt: 'In welchem Jahr erschien er? (±3 Jahre)' },
    decade: { label: 'Jahrzehnt', shortLabel: 'DEKADE', prompt: 'Aus welchem Jahrzehnt stammt der Song?' },
    before_2000: { label: 'Vor 2000?', shortLabel: '<2000?', prompt: 'Vor 2000 oder ab 2000 erschienen?' },
    year_pm4: { label: 'Jahr (±4)', shortLabel: '±4 J.', prompt: 'In welchem Jahr erschien er? (±4 Jahre)' },
    year_pm2: { label: 'Jahr (±2)', shortLabel: '±2 J.', prompt: 'In welchem Jahr erschien er? (±2 Jahre)' },
    work_title: { label: 'Film / Serie', shortLabel: 'FILM/SERIE', prompt: 'Aus welchem Film oder welcher Serie ist das?' },
    anime_title: { label: 'Anime', shortLabel: 'ANIME', prompt: 'Aus welchem Anime stammt dieser Song?' },
    game_title: { label: 'Videospiel', shortLabel: 'SPIEL', prompt: 'Aus welchem Videospiel stammt das?' },
    lead_star: { label: 'Hauptrolle', shortLabel: 'STAR', prompt: 'Wer spielt die Hauptrolle? (Star oder Figur)' },
    media_format: { label: 'Film oder Serie?', shortLabel: 'FILM/SERIE', prompt: 'Stammt es aus einem Film oder einer Serie?' },
    production_country: { label: 'Land', shortLabel: 'LAND', prompt: 'Wo wurde es produziert?' },
    game_origin: { label: 'Hersteller', shortLabel: 'PLATTFORM', prompt: 'Von welcher Firma oder Plattform stammt es?' },
    eurovision_country: { label: 'Land', shortLabel: 'LAND', prompt: 'Welches Land hat dieser Song vertreten?' },
    eurovision_winner: { label: 'Gewinner?', shortLabel: 'SIEGER?', prompt: 'Hat dieser Song den ESC gewonnen?' },
    composer: { label: 'Komponist', shortLabel: 'AUTOR', prompt: 'Wer hat dieses Werk komponiert?' },
    classical_century: { label: 'Jahrhundert', shortLabel: 'JH.', prompt: 'In welchem Jahrhundert wurde es komponiert?' },
    composer_country: { label: 'Herkunft', shortLabel: 'HERKUNFT', prompt: 'Woher stammte der Komponist?' },
    before_1850: { label: 'Vor 1850?', shortLabel: '<1850?', prompt: 'Vor 1850 oder ab 1850 komponiert?' },
    tv_kind: { label: 'Serie oder Show?', shortLabel: 'SERIE/TV', prompt: 'Aus einer Serie oder einer TV-Show?' },
    christmas_kind: { label: 'Stil', shortLabel: 'STIL', prompt: 'Weihnachts-Pop oder klassisches Lied?' },
    christmas_lang: { label: 'Sprache', shortLabel: 'SPRACHE', prompt: 'Auf Spanisch oder Englisch gesungen?' },
  },
  packs: {
    international: 'Welt-Hits',
    spanish: 'Spanische Hits',
    pop: 'Pop-Hymnen',
    fiesta: 'Party & Fiesta',
    retro80s90s: '80er & 90er Pur',
    retro2000s: '2000er & 2010er',
    rock: 'Rock-Hymnen',
    urbano: 'Urban & Reggaeton',
    dance: 'Dance & Elektro',
    indie_es: 'Spanischer Indie',
    classics60s70s: '60er & 70er Klassiker',
    ballads: 'Balladen & Hymnen',
    disney: 'Disney & Kinder',
    anime: 'Anime & Openings',
    videogames: 'Videospiele',
    movies: 'Film & Serie',
    soundtracks: 'Filmmusik',
    eurovision: 'Eurovision',
    classical: 'Klassische Musik',
    tv_spain: 'TV-Melodien',
    christmas: 'Weihnachten',
  },
};

const IT: TranslationBundle = {
  ...EN,
  tagline: 'Indovina la canzone e completa una linea',
  languageLabel: 'Lingua',
  switchToLight: 'Passa al tema chiaro',
  switchToDark: 'Passa al tema scuro',
  roomLabel: 'Stanza',
  fromHost: (host) => `Di ${host}`,
  playerSingular: 'giocatore',
  playerPlural: 'giocatori',
  inProgress: 'In corso',
  roomInactive: 'Questa stanza non è più attiva. Inserisci un altro codice qui sotto.',
  yourNickname: 'Il tuo soprannome',
  createRoom: 'Crea stanza',
  creating: 'Creazione...',
  joinWithCode: 'Unisciti con codice',
  roomCodeLabel: 'Codice stanza',
  newRoomCodeLabel: 'Nuovo codice stanza',
  enterRoom: 'Entra',
  entering: 'Accesso...',
  createOwnRoom: 'Crea la mia stanza',
  back: 'Indietro',
  howToPlay: 'Come si gioca',
  mute: 'Muta',
  unmute: 'Audio on',
  hostMenu: 'Menu host',
  invite: 'Invita',
  copied: 'Copiato',
  leaveRoom: 'Esci dalla stanza',
  roomCode: 'Codice stanza',
  playersCount: (n) => `Giocatori (${n})`,
  youAreHost: 'Sei l’host',
  waitingStart: 'In attesa',
  music: 'Musica',
  tracksCount: (n) => `${n} brani`,
  change: 'Cambia',
  done: 'Fatto',
  difficulty: 'Difficoltà',
  expert: 'Esperto',
  easy: 'Facile',
  options: 'Opzioni',
  roomMode: 'Modalità stanza',
  online: 'Online',
  salonMode: 'Salotto (tutti insieme)',
  salonShort: 'Salotto',
  roomChat: 'Chat stanza',
  chatOn: 'Chat attiva',
  chatOff: 'Chat disattiva',
  noChatShort: 'No chat',
  winGoal: 'Obiettivo',
  oneLine: '1 linea',
  twoLines: '2 linee',
  fullCard: 'Cartella piena',
  eraTitle: 'Epoca musicale',
  allEras: 'Tutte le epoche',
  before2000Short: 'Prima 2000',
  modern2000Short: '2000 – oggi',
  roundTime: 'Tempo per round',
  myCard: 'La mia cartella 5×5',
  hideCard: 'Nascondi cartella',
  startGame: 'Inizia partita',
  waitingHostStart: 'In attesa che l’host inizi…',
  roundNum: (n) => `Round ${n}`,
  tapToEnableAudio: 'Tocca per attivare l’audio',
  spinningWheel: 'La ruota gira…',
  roundCategory: 'Categoria del round',
  titlePlaceholder: 'Titolo della canzone...',
  artistPlaceholder: 'Artista o band...',
  workTitlePlaceholder: 'Film o serie...',
  animePlaceholder: 'Nome dell’anime...',
  gamePlaceholder: 'Videogioco o saga...',
  leadStarPlaceholder: 'Attore, attrice o personaggio...',
  standardPacksTab: 'Standard',
  specialPacksTab: 'Speciali',
  specialPacksHint: 'Scegli 1 tema speciale: le domande si adattano automaticamente.',
  mediaMovie: 'Film',
  mediaSeries: 'Serie TV',
  countryUS: 'USA',
  countryUK: 'Regno Unito',
  countryEU: 'Europa',
  countryOther: 'Giappone / Altro',
  gameJapan: 'Giappone (Sega/FF…)',
  confirmAnswer: 'Conferma',
  updateAnswer: 'Aggiorna',
  confirmVal: (val) => `Conferma ${val}`,
  updateVal: (val) => `Aggiorna a ${val}`,
  before2000Btn: 'Prima del 2000',
  after2000Btn: '2000 o dopo',
  savedAnswer: (val) => `Salvata: ${val}`,
  answeredCount: (a, total) => `${a}/${total} hanno risposto`,
  skip: 'Salta',
  youGotIt: 'ESATTO!',
  wrongAnswer: 'SBAGLIATO',
  noAnswer: 'NESSUNA RISPOSTA',
  pickTile: (cat) => `Scegli una casella ${cat}`,
  tileMarked: 'Casella segnata',
  markTimeUp: 'Tempo scaduto',
  yourAnswerWas: (val) => `La tua risposta: ${val}`,
  correctAnswerWas: (val) => `Risposta corretta: ${val}`,
  noAnswerInTime: 'Nessuna risposta inviata in tempo',
  tabMyCard: (best) => `Cartella (${best}/5)`,
  tabAnswers: (n) => `Risposte (${n})`,
  tapTilePrompt: (cat) => `Tocca una casella ${cat}`,
  correctBtn: 'Giusto',
  wrongBtn: 'Errato',
  noAnswerShort: 'Nessuna risposta',
  nextRound: 'Prossimo round',
  nextRoundWaiting: (n, sec) => `Prossimo round (${n} segnano · ${sec}s)`,
  pickGlowingTile: 'Tocca una casella illuminata',
  waitingNextRound: 'In attesa del prossimo round…',
  bingoTitle: 'BINGO!',
  completedInRounds: (n) => `Completato in ${n} round`,
  playAgain: 'Gioca ancora',
  waitingNewGame: 'In attesa di una nuova partita…',
  tilesAndHits: (tiles, hits) => `${tiles} caselle · ${hits} esatte`,
  andWord: 'e',
  awardFastest: 'Più veloce',
  awardAccuracy: 'Migliore precisione',
  awardStreak: 'Serie imbattibile',
  awardFastestDetail: (sec) => `${sec.toFixed(1).replace('.', ',')}s media`,
  awardAccuracyDetail: (pct) => `${pct}% precisione`,
  awardStreakDetail: (count) => `${count} di fila`,
  leaveConfirmTitle: 'Uscire dalla partita?',
  leaveConfirmDesc: 'La tua cartella e i punti restano salvati se rientri da questo dispositivo.',
  stayInGame: 'Resta',
  leaveNow: 'Esci',
  formatNotice: (code, params, fallback) => {
    switch (code) {
      case 'chat_enabled':
        return '💬 L’host ha attivato la chat.';
      case 'chat_disabled':
        return '🔕 L’host ha disattivato la chat.';
      case 'one_away_bingo':
        return `🔥 A ${params?.player ?? ''} manca solo 1 casella per BINGO!`;
      case 'host_disconnected_handover':
        return `👑 ${params?.prev ?? ''} si è disconnesso. ${params?.next ?? ''} è ora l’host.`;
      case 'host_transferred':
        return `👑 ${params?.prev ?? ''} ha passato il ruolo di host a ${params?.next ?? ''}.`;
      case 'player_kicked':
        return `🚫 ${params?.player ?? ''} è stato espulso dalla stanza.`;
      case 'host_left_handover':
        return `👑 ${params?.prev ?? ''} ha lasciato la stanza. ${params?.next ?? ''} è ora l’host.`;
      default:
        return fallback;
    }
  },
  chatEmpty: 'Nessun messaggio…',
  chatPlaceholder: 'Scrivi un messaggio...',
  typingOne: (name) => `${name} sta scrivendo…`,
  typingMany: (names) => `${names} stanno scrivendo…`,
  reconnecting: 'Riconnessione…',
  raceLabel: 'Corsa',
  reactTooltip: 'Invia reazione',
  historyTitle: 'Cronologia',
  historyEmpty: 'Nessun brano riprodotto.',
  viewHistoryBtn: (n) => `Vedi cronologia (${n})`,
  winnerBoardTitle: (name) => `Cartella vincente di ${name}`,
  autoNextTitle: 'Avanzamento auto',
  autoNextDesc: 'Prossimo round 3s dopo che tutti hanno segnato',
  autoNextShort: 'Auto (3s)',
  manualMode: 'Manuale',
  autoNextCountdown: (sec) => `Prossimo brano tra ${sec}s…`,
  forceNextTitle: 'Forza prossima categoria',
  forceRandom: 'Casuale',
  forceNextHint: 'Visibile a tutti come scelta manuale.',
  manualPickBadge: 'Scelta manualmente dall’host',
  close: 'Chiudi',
  scanToJoin: 'Scansiona per entrare',
  shareLink: 'Condividi link',
  linkCopied: 'Link copiato',
  createdBy: 'Creato da',
  aboutTrigger: 'pacotato · Info',
  feedbackTitle: 'Bug e suggerimenti',
  feedbackBug: 'Bug',
  feedbackSuggestion: 'Suggerimento',
  feedbackPlaceholder: 'Segnala un problema o proponi un’idea...',
  feedbackSend: 'Invia',
  feedbackSending: 'Invio...',
  feedbackSent: 'Grazie! Messaggio inviato.',
  feedbackError: 'Impossibile inviare. Riprova.',
  gotIt: 'Capito!',
  enable: 'Attiva',
  disable: 'Disattiva',
  handOver: 'Passa host',
  confirmBan: 'Conferma ban',
  no: 'No',
  categories: {
    title: { label: 'Titolo', shortLabel: 'TITOLO', prompt: 'Qual è il titolo della canzone?' },
    artist: { label: 'Artista / Band', shortLabel: 'ARTISTA', prompt: 'Chi canta o suona questa canzone?' },
    exact_year: { label: 'Anno esatto', shortLabel: 'ANNO', prompt: 'In che anno esatto è uscita?' },
    year_pm3: { label: 'Anno (±3)', shortLabel: '±3 ANNI', prompt: 'In che anno è uscita? (±3 anni)' },
    decade: { label: 'Decennio', shortLabel: 'DECENNIO', prompt: 'Di quale decennio è questa canzone?' },
    before_2000: { label: 'Prima del 2000?', shortLabel: '<2000?', prompt: 'Uscita prima del 2000 o dal 2000 in poi?' },
    year_pm4: { label: 'Anno (±4)', shortLabel: '±4 ANNI', prompt: 'In che anno è uscita? (±4 anni)' },
    year_pm2: { label: 'Anno (±2)', shortLabel: '±2 ANNI', prompt: 'In che anno è uscita? (±2 anni)' },
    work_title: { label: 'Film / Serie', shortLabel: 'FILM/SERIE', prompt: 'Di quale film o serie è questo brano?' },
    anime_title: { label: 'Anime', shortLabel: 'ANIME', prompt: 'Di quale anime è questa sigla?' },
    game_title: { label: 'Videogioco', shortLabel: 'GIOCO', prompt: 'Di quale videogioco o saga è?' },
    lead_star: { label: 'Protagonista', shortLabel: 'PROTA', prompt: 'Chi è il protagonista? (Attore o personaggio)' },
    media_format: { label: 'Film o Serie?', shortLabel: 'FILM/SERIE', prompt: 'È di un film o di una serie TV?' },
    production_country: { label: 'Paese', shortLabel: 'PAESE', prompt: 'Di dov’è la produzione?' },
    game_origin: { label: 'Azienda', shortLabel: 'AZIENDA', prompt: 'Da quale azienda o piattaforma nasce?' },
    eurovision_country: { label: 'Paese', shortLabel: 'PAESE', prompt: 'Quale paese ha rappresentato?' },
    eurovision_winner: { label: 'Vincitore?', shortLabel: 'VINTO?', prompt: 'Ha vinto l’Eurovision?' },
    composer: { label: 'Compositore', shortLabel: 'AUTORE', prompt: 'Chi ha composto quest’opera?' },
    classical_century: { label: 'Secolo', shortLabel: 'SECOLO', prompt: 'In quale secolo è stata composta?' },
    composer_country: { label: 'Origine', shortLabel: 'ORIGINE', prompt: 'Di dov’era il compositore?' },
    before_1850: { label: 'Prima 1850?', shortLabel: '<1850?', prompt: 'Composta prima del 1850 o dal 1850 in poi?' },
    tv_kind: { label: 'Serie o Show?', shortLabel: 'SERIE/TV', prompt: 'È di una serie TV o di un programma?' },
    christmas_kind: { label: 'Stile', shortLabel: 'STILE', prompt: 'Pop natalizio o canto tradizionale?' },
    christmas_lang: { label: 'Lingua', shortLabel: 'LINGUA', prompt: 'Cantata in spagnolo o in inglese?' },
  },
  packs: {
    international: 'Hit Globali',
    spanish: 'Hit Spagnole',
    pop: 'Pop & Inni',
    fiesta: 'Festa & Fiesta',
    retro80s90s: 'Puro 80s & 90s',
    retro2000s: 'Puro 2000s & 2010s',
    rock: 'Rock & Inni',
    urbano: 'Urban & Reggaeton',
    dance: 'Dance & Elettronica',
    indie_es: 'Indie Spagnolo',
    classics60s70s: 'Classici 60s & 70s',
    ballads: 'Ballate & Inni',
    disney: 'Disney & Infanzia',
    anime: 'Anime & Sigle',
    videogames: 'Videogiochi',
    movies: 'Cinema & Serie',
    soundtracks: 'Colonne Sonore',
    eurovision: 'Eurovision',
    classical: 'Musica Classica',
    tv_spain: 'Sigle TV',
    christmas: 'Natale & Canti',
  },
};

const PT: TranslationBundle = {
  ...ES,
  tagline: 'Adivinhe a música e complete uma linha',
  languageLabel: 'Idioma',
  switchToLight: 'Mudar para tema claro',
  switchToDark: 'Mudar para tema escuro',
  roomLabel: 'Sala',
  fromHost: (host) => `De ${host}`,
  playerSingular: 'jogador',
  playerPlural: 'jogadores',
  inProgress: 'Em andamento',
  roomInactive: 'Esta sala não está mais ativa. Digite outro código abaixo.',
  yourNickname: 'Seu apelido',
  createRoom: 'Criar sala',
  creating: 'Criando...',
  joinWithCode: 'Entrar com código',
  roomCodeLabel: 'Código da sala',
  newRoomCodeLabel: 'Novo código da sala',
  enterRoom: 'Entrar na sala',
  entering: 'Entrando...',
  createOwnRoom: 'Criar minha sala',
  back: 'Voltar',
  howToPlay: 'Como jogar',
  mute: 'Silenciar',
  unmute: 'Ativar som',
  hostMenu: 'Menu do anfitrião',
  invite: 'Convidar',
  copied: 'Copiado',
  leaveRoom: 'Sair da sala',
  playersCount: (n) => `Jogadores (${n})`,
  youAreHost: 'Você é o anfitrião',
  waitingStart: 'Aguardando início',
  music: 'Música',
  tracksCount: (n) => `${n} músicas`,
  change: 'Alterar',
  done: 'Pronto',
  difficulty: 'Dificuldade',
  expert: 'Experiente',
  easy: 'Fácil',
  options: 'Opções',
  roomMode: 'Modo da sala',
  online: 'Online',
  salonMode: 'Modo sala (todos juntos)',
  salonShort: 'Modo sala',
  roomChat: 'Chat da sala',
  chatOn: 'Chat ativado',
  chatOff: 'Chat desativado',
  noChatShort: 'Sem chat',
  winGoal: 'Objetivo',
  oneLine: '1 linha',
  twoLines: '2 linhas',
  fullCard: 'Cartela cheia',
  eraTitle: 'Época musical',
  allEras: 'Todas as épocas',
  before2000Short: 'Antes 2000',
  modern2000Short: '2000 – hoje',
  roundTime: 'Tempo por rodada',
  myCard: 'Minha cartela 5×5',
  hideCard: 'Ocultar cartela',
  startGame: 'Iniciar partida',
  waitingHostStart: 'Aguardando o anfitrião iniciar…',
  roundNum: (n) => `Rodada ${n}`,
  tapToEnableAudio: 'Toque para ativar o áudio',
  spinningWheel: 'Girando a roleta…',
  roundCategory: 'Categoria da rodada',
  titlePlaceholder: 'Título da música...',
  artistPlaceholder: 'Artista ou banda...',
  workTitlePlaceholder: 'Filme ou série...',
  animePlaceholder: 'Nome do anime...',
  gamePlaceholder: 'Jogo ou saga...',
  leadStarPlaceholder: 'Ator, atriz ou personagem...',
  standardPacksTab: 'Padrão',
  specialPacksTab: 'Especiais',
  specialPacksHint: 'Escolha 1 categoria especial: as perguntas e a cartela se adaptam ao tema.',
  mediaMovie: 'Filme',
  mediaSeries: 'Série',
  countryUS: 'EUA',
  countryUK: 'Reino Unido',
  countryEU: 'Europa',
  countryOther: 'Japão / Outros',
  gameJapan: 'Japão (Sega/FF…)',
  confirmAnswer: 'Confirmar',
  updateAnswer: 'Atualizar',
  confirmVal: (val) => `Confirmar ${val}`,
  updateVal: (val) => `Atualizar para ${val}`,
  before2000Btn: 'Antes de 2000',
  after2000Btn: '2000 ou depois',
  savedAnswer: (val) => `Salva: ${val}`,
  answeredCount: (a, total) => `${a}/${total} responderam`,
  skip: 'Pular',
  youGotIt: 'ACERTOU!',
  wrongAnswer: 'ERROU',
  noAnswer: 'SEM RESPOSTA',
  pickTile: (cat) => `Escolha uma casa ${cat}`,
  tileMarked: 'Casa marcada',
  markTimeUp: 'Tempo esgotado',
  yourAnswerWas: (val) => `Sua resposta: ${val}`,
  correctAnswerWas: (val) => `Resposta correta: ${val}`,
  noAnswerInTime: 'Nenhuma resposta enviada a tempo',
  tabMyCard: (best) => `Cartela (${best}/5)`,
  tabAnswers: (n) => `Respostas (${n})`,
  tapTilePrompt: (cat) => `Toque em uma casa ${cat}`,
  correctBtn: 'Certo',
  wrongBtn: 'Errado',
  noAnswerShort: 'Sem resposta',
  nextRound: 'Próxima rodada',
  nextRoundWaiting: (n, sec) => `Próxima rodada (${n} marcando · ${sec}s)`,
  pickGlowingTile: 'Toque em uma casa iluminada',
  waitingNextRound: 'Aguardando próxima rodada…',
  bingoTitle: 'BINGO!',
  completedInRounds: (n) => `Concluído em ${n} rodadas`,
  playAgain: 'Jogar novamente',
  waitingNewGame: 'Aguardando nova partida…',
  tilesAndHits: (tiles, hits) => `${tiles} casas · ${hits} acertos`,
  andWord: 'e',
  awardFastest: 'Mais rápido',
  awardAccuracy: 'Melhor precisão',
  awardStreak: 'Sequência imbatível',
  awardFastestDetail: (sec) => `${sec.toFixed(1).replace('.', ',')}s média`,
  awardAccuracyDetail: (pct) => `${pct}% de acertos`,
  awardStreakDetail: (count) => `${count} seguidos`,
  leaveConfirmTitle: 'Sair da partida?',
  leaveConfirmDesc: 'Sua cartela e pontuação ficam salvas se você voltar deste dispositivo.',
  stayInGame: 'Continuar',
  leaveNow: 'Sair',
  formatNotice: (code, params, fallback) => {
    switch (code) {
      case 'chat_enabled':
        return '💬 O anfitrião ativou o chat.';
      case 'chat_disabled':
        return '🔕 O anfitrião desativou o chat.';
      case 'one_away_bingo':
        return `🔥 Falta só 1 casa para ${params?.player ?? ''} fazer BINGO!`;
      case 'host_disconnected_handover':
        return `👑 ${params?.prev ?? ''} desconectou. ${params?.next ?? ''} agora é o anfitrião.`;
      case 'host_transferred':
        return `👑 ${params?.prev ?? ''} passou o controle para ${params?.next ?? ''}.`;
      case 'player_kicked':
        return `🚫 ${params?.player ?? ''} foi expulso da sala.`;
      case 'host_left_handover':
        return `👑 ${params?.prev ?? ''} saiu da sala. ${params?.next ?? ''} agora é o anfitrião.`;
      default:
        return fallback;
    }
  },
  chatEmpty: 'Nenhuma mensagem ainda…',
  chatPlaceholder: 'Escreva uma mensagem...',
  typingOne: (name) => `${name} está digitando…`,
  typingMany: (names) => `${names} estão digitando…`,
  reconnecting: 'Reconectando…',
  raceLabel: 'Corrida',
  reactTooltip: 'Enviar reação',
  historyTitle: 'Histórico',
  historyEmpty: 'Nenhuma música tocada ainda.',
  viewHistoryBtn: (n) => `Ver histórico (${n})`,
  winnerBoardTitle: (name) => `Cartela vencedora de ${name}`,
  autoNextTitle: 'Avanço automático',
  autoNextDesc: 'Próxima rodada 3s após todos marcarem',
  autoNextShort: 'Auto (3s)',
  manualMode: 'Manual',
  autoNextCountdown: (sec) => `Próxima música em ${sec}s…`,
  forceNextTitle: 'Forçar próxima categoria',
  forceRandom: 'Aleatória',
  forceNextHint: 'Todos verão que foi escolha manual.',
  manualPickBadge: 'Escolhida manualmente pelo anfitrião',
  close: 'Fechar',
  scanToJoin: 'Escaneie para entrar',
  shareLink: 'Compartilhar link',
  linkCopied: 'Link copiado',
  createdBy: 'Criado por',
  aboutTrigger: 'pacotato · Sobre',
  feedbackTitle: 'Bugs e sugestões',
  feedbackBug: 'Bug',
  feedbackSuggestion: 'Sugestão',
  feedbackPlaceholder: 'Conte-nos o que melhorar ou relate um erro...',
  feedbackSend: 'Enviar',
  feedbackSending: 'Enviando...',
  feedbackSent: 'Obrigado! Mensagem enviada.',
  feedbackError: 'Não foi possível enviar. Tente novamente.',
  gotIt: 'Entendi!',
  enable: 'Ativar',
  disable: 'Desativar',
  handOver: 'Passar',
  confirmBan: 'Confirmar ban',
  no: 'Não',
  categories: {
    title: { label: 'Título', shortLabel: 'TÍTULO', prompt: 'Qual é o título da música?' },
    artist: { label: 'Artista / Banda', shortLabel: 'ARTISTA', prompt: 'Quem canta ou toca esta música?' },
    exact_year: { label: 'Ano exato', shortLabel: 'ANO', prompt: 'Em que ano exato foi lançada?' },
    year_pm3: { label: 'Ano (±3)', shortLabel: '±3 ANOS', prompt: 'Em que ano foi lançada? (±3 anos)' },
    decade: { label: 'Década', shortLabel: 'DÉCADA', prompt: 'De qual década é esta música?' },
    before_2000: { label: 'Antes de 2000?', shortLabel: '<2000?', prompt: 'Lançada antes de 2000 ou de 2000 em diante?' },
    year_pm4: { label: 'Ano (±4)', shortLabel: '±4 ANOS', prompt: 'Em que ano foi lançada? (±4 anos)' },
    year_pm2: { label: 'Ano (±2)', shortLabel: '±2 ANOS', prompt: 'Em que ano foi lançada? (±2 anos)' },
    work_title: { label: 'Filme / Série', shortLabel: 'FILME/SÉRIE', prompt: 'De qual filme ou série é esta música?' },
    anime_title: { label: 'Anime', shortLabel: 'ANIME', prompt: 'De qual anime é este tema?' },
    game_title: { label: 'Videogame', shortLabel: 'JOGO', prompt: 'De qual jogo ou saga é este tema?' },
    lead_star: { label: 'Protagonista', shortLabel: 'PROTA', prompt: 'Quem protagoniza o filme? (Ator ou personagem)' },
    media_format: { label: 'Filme ou Série?', shortLabel: 'FILME/SÉRIE', prompt: 'É de um filme ou de uma série?' },
    production_country: { label: 'País', shortLabel: 'PAÍS', prompt: 'De onde é a produção?' },
    game_origin: { label: 'Empresa', shortLabel: 'EMPRESA', prompt: 'De qual empresa ou plataforma nasce o jogo?' },
    eurovision_country: { label: 'País', shortLabel: 'PAÍS', prompt: 'Qual país esta música representou?' },
    eurovision_winner: { label: 'Venceu?', shortLabel: 'VENCEU?', prompt: 'Esta música venceu o Eurovision?' },
    composer: { label: 'Compositor', shortLabel: 'AUTOR', prompt: 'Quem compôs esta obra?' },
    classical_century: { label: 'Século', shortLabel: 'SÉCULO', prompt: 'Em que século foi composta?' },
    composer_country: { label: 'Origem', shortLabel: 'ORIGEM', prompt: 'De onde era o compositor?' },
    before_1850: { label: 'Antes 1850?', shortLabel: '<1850?', prompt: 'Composta antes de 1850 ou de 1850 em diante?' },
    tv_kind: { label: 'Série ou Show?', shortLabel: 'SÉRIE/TV', prompt: 'É tema de uma série ou de um programa?' },
    christmas_kind: { label: 'Estilo', shortLabel: 'ESTILO', prompt: 'Hit pop de Natal ou canção tradicional?' },
    christmas_lang: { label: 'Idioma', shortLabel: 'IDIOMA', prompt: 'É cantada em espanhol ou em inglês?' },
  },
  packs: {
    international: 'Hits Globais',
    spanish: 'Em Espanhol',
    pop: 'Pop & Hinos',
    fiesta: 'Festa & Pista',
    retro80s90s: 'Puro 80s & 90s',
    retro2000s: 'Puro 2000s & 2010s',
    rock: 'Rock & Hinos',
    urbano: 'Urbano & Reggaeton',
    dance: 'Dance & Eletrônica',
    indie_es: 'Indie Espanhol',
    classics60s70s: 'Clássicos 60s & 70s',
    ballads: 'Baladas & Hinos',
    disney: 'Disney & Infância',
    anime: 'Anime & Openings',
    videogames: 'Videogames',
    movies: 'Cinema & Séries',
    soundtracks: 'Trilhas Sonoras',
    eurovision: 'Eurovision',
    classical: 'Música Clássica',
    tv_spain: 'Temas de TV',
    christmas: 'Natal & Canções',
  },
};

const BUNDLES: Record<LangCode, TranslationBundle> = {
  es: ES,
  en: EN,
  fr: FR,
  de: DE,
  it: IT,
  pt: PT,
};

interface I18nContextValue {
  lang: LangCode;
  setLang: (code: LangCode) => void;
  t: TranslationBundle;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'es',
  setLang: () => {},
  t: ES,
});

function detectSystemLang(): LangCode {
  if (typeof navigator === 'undefined') return 'es';
  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : navigator.language
      ? [navigator.language]
      : [];

  for (const raw of candidates) {
    const base = raw.toLowerCase().split('-')[0];
    if (base in BUNDLES) {
      return base as LangCode;
    }
    // Regional languages in Spain fall back naturally to Spanish
    if (base === 'ca' || base === 'gl' || base === 'eu') {
      return 'es';
    }
  }
  return 'en';
}

function loadInitialLang(): LangCode {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY) as LangCode | null;
    if (saved && saved in BUNDLES) return saved;
  } catch {
    // ignore storage errors
  }
  return detectSystemLang();
}

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [lang, setLangState] = useState<LangCode>(loadInitialLang);

  const setLang = (code: LangCode) => {
    setLangState(code);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, code);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo(
    () => ({ lang, setLang, t: BUNDLES[lang] }),
    [lang]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
