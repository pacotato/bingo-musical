import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Check,
  CheckCircle2,
  Crown,
  Dices,
  FastForward,
  Grid3X3,
  History,
  LogOut,
  Music2,
  Play,
  RotateCcw,
  Share2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  getCategoriesForRoom,
  type CategoryId,
  type ChristmasKindCode,
  type ChristmasLangCode,
  type ClassicalCenturyCode,
  type ComposerCountryCode,
  type CountryCode,
  type EndGameAward,
  type GameOriginCode,
  type MediaFormatCode,
  type PlayerPublic,
  type ReactionEmoji,
  type RoomPublicState,
  type RoomSettings,
  type TvKindCode,
} from '@bingo-musical/shared';
import { BingoBoard } from './BingoBoard';
import { CategoryRoulette } from './CategoryRoulette';
import { DecadeWheelPicker, YearWheelPicker } from './WheelPicker';
import { RoomChat } from './RoomChat';
import { ReactionBar } from './ReactionBar';
import { HostMenuModal } from './HostMenuModal';
import { HistoryModal } from './HistoryModal';
import { QrModal } from './QrModal';
import { LanguagePicker } from './LanguagePicker';
import { ThemeToggle } from './ThemeToggle';
import { audioController } from '../lib/audioPlayer';
import { useI18n } from '../lib/i18n';

interface GameViewProps {
  room: RoomPublicState;
  me: PlayerPublic;
  muted: boolean;
  copied: boolean;
  audioBlocked: boolean;
  audioPlaying: boolean;
  serverTimeOffsetMs: number;
  typingNames: string[];
  onToggleMute: () => void;
  onSubmitAnswer: (answer: string) => void;
  onEndRoundNow: () => void;
  onToggleOverride: (playerId: string) => void;
  onMarkCell: (row: number, col: number) => void;
  onNextRound: () => void;
  onResetGame: () => void;
  onSendChat: (text: string) => void;
  onChatTyping: (isTyping: boolean) => void;
  onSendReaction: (emoji: ReactionEmoji) => void;
  onForceNextCategory: (categoryId: CategoryId | null) => void;
  onUpdateSettings: (partial: Partial<RoomSettings>) => void;
  onTransferHost: (targetPlayerId: string) => void;
  onKickPlayer: (targetPlayerId: string) => void;
  onShareLink: () => void;
  onLeave: () => void;
}

export const GameView: React.FC<GameViewProps> = ({
  room,
  me,
  muted,
  copied,
  audioBlocked,
  audioPlaying,
  serverTimeOffsetMs,
  typingNames,
  onToggleMute,
  onSubmitAnswer,
  onEndRoundNow,
  onToggleOverride,
  onMarkCell,
  onNextRound,
  onResetGame,
  onSendChat,
  onChatTyping,
  onSendReaction,
  onForceNextCategory,
  onUpdateSettings,
  onTransferHost,
  onKickPlayer,
  onShareLink,
  onLeave,
}) => {
  const { t } = useI18n();
  const round = room.currentRound;
  const catMeta = round ? CATEGORIES[round.category] : null;
  const catStr = round ? t.categories[round.category] : null;

  const [textAnswer, setTextAnswer] = useState('');
  const [yearAnswer, setYearAnswer] = useState(1995);
  const [decadeAnswer, setDecadeAnswer] = useState(1990);
  const [before2000Answer, setBefore2000Answer] = useState<
    'before' | 'after' | null
  >(null);
  const [choiceAnswer, setChoiceAnswer] = useState<string | null>(null);
  const [submittedDisplay, setSubmittedDisplay] = useState<string | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(
    room.settings.roundDurationSec
  );
  const [markRemainingSec, setMarkRemainingSec] = useState<number>(0);
  const [autoNextRemainingSec, setAutoNextRemainingSec] = useState<number>(0);
  const [showCardDuringPlay, setShowCardDuringPlay] = useState(false);
  const [revealTab, setRevealTab] = useState<'board' | 'answers'>('board');
  const [showHostMenu, setShowHostMenu] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

  // Refs for reliable auto-submit right as timer reaches 0s & keyboard dismiss
  const textInputRef = React.useRef<HTMLInputElement | null>(null);
  const textAnswerRef = React.useRef('');
  const yearAnswerRef = React.useRef(1995);
  const decadeAnswerRef = React.useRef(1990);
  const lastSubmittedRawRef = React.useRef<string | null>(null);
  const autoSubmittedRoundRef = React.useRef<number>(0);

  textAnswerRef.current = textAnswer;
  yearAnswerRef.current = yearAnswer;
  decadeAnswerRef.current = decadeAnswer;

  const canTransferHost = false; // replaced by full HostMenuModal for me.isHost

  // Reset local inputs on new round
  useEffect(() => {
    setTextAnswer('');
    setYearAnswer(1995);
    setDecadeAnswer(1990);
    setBefore2000Answer(null);
    setChoiceAnswer(null);
    setSubmittedDisplay(null);
    setShowCardDuringPlay(false);
    lastSubmittedRawRef.current = null;
    autoSubmittedRoundRef.current = 0;
  }, [round?.roundNumber]);

  // Auto-focus the right tab in Reveal:
  // If player needs to mark a cell -> show board first; otherwise show answers!
  useEffect(() => {
    if (room.phase === 'reveal') {
      setRevealTab(me.canMarkThisRound ? 'board' : 'answers');
    }
  }, [room.phase, round?.roundNumber, me.canMarkThisRound]);

  // Countdown tick synced to server time + auto-submit current draft/wheel value at 0s
  useEffect(() => {
    if (room.phase !== 'playing' || !round?.playEndsAt || !catMeta) {
      setRemainingSec(0);
      return;
    }
    const update = () => {
      const nowServer = Date.now() + serverTimeOffsetMs;
      const msLeft = Math.max(0, round.playEndsAt! - nowServer);
      setRemainingSec(Math.ceil(msLeft / 1000));

      // Auto-submit whatever is typed or dialed on screen right when time expires
      if (
        msLeft <= 450 &&
        autoSubmittedRoundRef.current !== round.roundNumber
      ) {
        autoSubmittedRoundRef.current = round.roundNumber;
        let autoVal = '';
        let autoLabel = '';
        if (catMeta.inputType === 'text') {
          autoVal = textAnswerRef.current.trim();
          autoLabel = autoVal;
        } else if (catMeta.inputType === 'year_wheel') {
          autoVal = String(yearAnswerRef.current);
          autoLabel = autoVal;
        } else if (catMeta.inputType === 'decade_wheel') {
          autoVal = String(decadeAnswerRef.current);
          autoLabel = `${autoVal}s`;
        }

        if (autoVal && autoVal !== lastSubmittedRawRef.current) {
          lastSubmittedRawRef.current = autoVal;
          onSubmitAnswer(autoVal);
          setSubmittedDisplay(autoLabel);
        }
      }
    };
    update();
    const id = window.setInterval(update, 150);
    return () => window.clearInterval(id);
  }, [room.phase, round?.playEndsAt, round?.roundNumber, catMeta, serverTimeOffsetMs, onSubmitAnswer]);

  // Countdown tick for 20s bingo cell marking window during reveal
  useEffect(() => {
    if (room.phase !== 'reveal' || !round?.markEndsAt) {
      setMarkRemainingSec(0);
      return;
    }
    const update = () => {
      const nowServer = Date.now() + serverTimeOffsetMs;
      const msLeft = Math.max(0, round.markEndsAt! - nowServer);
      setMarkRemainingSec(Math.ceil(msLeft / 1000));
    };
    update();
    const id = window.setInterval(update, 200);
    return () => window.clearInterval(id);
  }, [room.phase, round?.markEndsAt, serverTimeOffsetMs]);

  // Countdown tick for auto-next 3s transition
  useEffect(() => {
    if (room.phase !== 'reveal' || !round?.autoNextEndsAt) {
      setAutoNextRemainingSec(0);
      return;
    }
    const update = () => {
      const nowServer = Date.now() + serverTimeOffsetMs;
      const msLeft = Math.max(0, round.autoNextEndsAt! - nowServer);
      setAutoNextRemainingSec(Math.ceil(msLeft / 1000));
    };
    update();
    const id = window.setInterval(update, 150);
    return () => window.clearInterval(id);
  }, [room.phase, round?.autoNextEndsAt, serverTimeOffsetMs]);

  // Confetti celebration on BINGO!
  useEffect(() => {
    if (room.phase !== 'finished') return;
    const fire = () => {
      confetti({
        particleCount: 70,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#ec4899', '#06b6d4', '#f59e0b', '#10b981', '#8b5cf6'],
      });
    };
    fire();
    const t = window.setTimeout(fire, 550);
    return () => window.clearTimeout(t);
  }, [room.phase]);

  const progressPct = useMemo(() => {
    if (
      room.phase !== 'playing' ||
      !round?.playStartedAt ||
      !round?.playEndsAt
    ) {
      return 0;
    }
    const total = Math.max(1, (round.playEndsAt - round.playStartedAt) / 1000);
    return Math.max(0, Math.min(100, (remainingSec / total) * 100));
  }, [room.phase, round?.playStartedAt, round?.playEndsAt, remainingSec]);

  const formatChoiceLabel = (
    inputType: string | undefined,
    val: string
  ): string => {
    if (inputType === 'before_2000') {
      return val === 'before' ? t.before2000Btn : t.after2000Btn;
    }
    if (inputType === 'media_format') {
      return val === 'series' ? `📺 ${t.mediaSeries}` : `🎬 ${t.mediaMovie}`;
    }
    if (inputType === 'production_country') {
      switch (val as CountryCode) {
        case 'us':
          return `🇺🇸 ${t.countryUS}`;
        case 'uk':
          return `🇬🇧 ${t.countryUK}`;
        case 'eu':
          return `🇪🇺 ${t.countryEU}`;
        case 'other':
          return `🌏 ${t.countryOther}`;
      }
    }
    if (inputType === 'game_origin') {
      switch (val as GameOriginCode) {
        case 'nintendo':
          return `🍄 ${t.gameNintendo}`;
        case 'playstation':
          return `🎮 ${t.gamePlayStation}`;
        case 'japan':
          return `🕹️ ${t.gameJapan}`;
        case 'pc_multi':
          return `💻 ${t.gamePcMulti}`;
      }
    }
    if (inputType === 'eurovision_winner') {
      return val === 'yes' ? `🏆 ${t.euroWon}` : `🎤 ${t.euroNotWon}`;
    }
    if (inputType === 'classical_century') {
      switch (val as ClassicalCenturyCode) {
        case '17':
          return `${t.centuryPrefix} XVII (1600s)`;
        case '18':
          return `${t.centuryPrefix} XVIII (1700s)`;
        case '19':
          return `${t.centuryPrefix} XIX (1800s)`;
        case '20':
          return `${t.centuryPrefix} XX (1900s)`;
      }
    }
    if (inputType === 'composer_country') {
      switch (val as ComposerCountryCode) {
        case 'de_at':
          return `🇩🇪 ${t.composerDeAt}`;
        case 'it':
          return `🇮🇹 ${t.composerIt}`;
        case 'fr':
          return `🇫🇷 ${t.composerFr}`;
        case 'other':
          return `🌍 ${t.composerOther}`;
      }
    }
    if (inputType === 'before_1850') {
      return val === 'before' ? t.before1850Btn : t.after1850Btn;
    }
    if (inputType === 'tv_kind') {
      return val === 'show' ? `🎙️ ${t.tvShow}` : `📺 ${t.tvSeries}`;
    }
    if (inputType === 'christmas_kind') {
      return val === 'carol' ? `🕯️ ${t.christmasCarol}` : `✨ ${t.christmasPop}`;
    }
    if (inputType === 'christmas_lang') {
      return val === 'es' ? `🇪🇸 ${t.langSpanish}` : `🇬🇧 ${t.langEnglish}`;
    }
    return val;
  };

  const handleSendAnswer = (overrideVal?: string) => {
    if (!catMeta) return;
    audioController.unlock();
    let val = overrideVal ?? '';
    let label = val;

    if (!overrideVal) {
      if (catMeta.inputType === 'text') {
        val = textAnswer.trim();
        label = val;
      } else if (catMeta.inputType === 'year_wheel') {
        val = String(yearAnswer);
        label = String(yearAnswer);
      } else if (catMeta.inputType === 'decade_wheel') {
        val = String(decadeAnswer);
        label = `${decadeAnswer}s`;
      } else if (catMeta.inputType === 'before_2000' && before2000Answer) {
        val = before2000Answer;
        label = formatChoiceLabel('before_2000', before2000Answer);
      }
    } else {
      label = formatChoiceLabel(catMeta.inputType, overrideVal);
    }

    if (!val) return;
    lastSubmittedRawRef.current = val;
    textInputRef.current?.blur();
    onSubmitAnswer(val);
    setSubmittedDisplay(label);
  };

  const pendingMarkersCount = useMemo(
    () => room.players.filter((p) => p.connected && p.canMarkThisRound).length,
    [room.players]
  );

  const winners = useMemo(
    () => room.players.filter((p) => room.winnerIds.includes(p.id)),
    [room.players, room.winnerIds]
  );

  const myRevealAnswer = useMemo(
    () => round?.answers.find((a) => a.playerId === me.id) ?? null,
    [round?.answers, me.id]
  );

  const racePlayers = useMemo(
    () =>
      [...room.players].sort(
        (a, b) =>
          b.completedLinesCount - a.completedLinesCount ||
          b.bestLineCount - a.bestLineCount ||
          b.markedCount - a.markedCount ||
          b.correctCount - a.correctCount
      ),
    [room.players]
  );

  const connectedPlayers = useMemo(
    () => room.players.filter((p) => p.connected),
    [room.players]
  );

  // Subtle sound & haptic feedback once per round reveal
  const soundRoundRef = React.useRef<number>(0);
  useEffect(() => {
    if (
      room.phase === 'reveal' &&
      round &&
      soundRoundRef.current !== round.roundNumber
    ) {
      soundRoundRef.current = round.roundNumber;
      if (myRevealAnswer?.isCorrect) {
        audioController.playCorrectSound();
      } else {
        audioController.playWrongSound();
      }
    }
  }, [room.phase, round?.roundNumber, myRevealAnswer?.isCorrect]);

  const isTextCategory = catMeta?.inputType === 'text';

  const activeCategories = useMemo(
    () => getCategoriesForRoom(room.settings.difficulty, room.settings.packs),
    [room.settings.difficulty, room.settings.packs]
  );

  const textPlaceholderForCategory = () => {
    switch (round?.category) {
      case 'title':
        return t.titlePlaceholder;
      case 'artist':
        return t.artistPlaceholder;
      case 'work_title':
        return t.workTitlePlaceholder;
      case 'anime_title':
        return t.animePlaceholder;
      case 'game_title':
        return t.gamePlaceholder;
      case 'lead_star':
        return t.leadStarPlaceholder;
      case 'eurovision_country':
        return t.euroCountryPlaceholder;
      case 'composer':
        return t.composerPlaceholder;
      default:
        return t.titlePlaceholder;
    }
  };

  const formatRawAnswer = (raw: string) => {
    if (!raw) return t.noAnswerShort;
    if (
      round?.category === 'before_2000' ||
      round?.category === 'media_format' ||
      round?.category === 'production_country' ||
      round?.category === 'game_origin' ||
      round?.category === 'eurovision_winner' ||
      round?.category === 'classical_century' ||
      round?.category === 'composer_country' ||
      round?.category === 'before_1850' ||
      round?.category === 'tv_kind' ||
      round?.category === 'christmas_kind' ||
      round?.category === 'christmas_lang'
    ) {
      return formatChoiceLabel(catMeta?.inputType, raw);
    }
    if (round?.category === 'decade') {
      return `${raw}s`;
    }
    return raw;
  };

  const formatCorrectAnswer = () => {
    const song = round?.revealedSong;
    if (!round || !song) return '';
    switch (round.category) {
      case 'title':
        return song.title;
      case 'artist':
      case 'composer':
        return song.artist;
      case 'work_title':
      case 'anime_title':
      case 'game_title':
        return song.workTitle ?? song.title;
      case 'lead_star':
        return song.leadStar ?? song.artist;
      case 'media_format':
        return formatChoiceLabel('media_format', song.mediaFormat ?? 'movie');
      case 'production_country':
        return formatChoiceLabel('production_country', song.country ?? 'us');
      case 'game_origin':
        return formatChoiceLabel('game_origin', song.gameOrigin ?? 'pc_multi');
      case 'eurovision_country':
        return song.eurovisionCountry ?? '';
      case 'eurovision_winner':
        return formatChoiceLabel(
          'eurovision_winner',
          song.eurovisionWinner ? 'yes' : 'no'
        );
      case 'classical_century':
        return formatChoiceLabel(
          'classical_century',
          song.classicalCentury ?? '19'
        );
      case 'composer_country':
        return formatChoiceLabel(
          'composer_country',
          song.composerCountry ?? 'de_at'
        );
      case 'before_1850':
        return `${song.year < 1850 ? t.before1850Btn : t.after1850Btn} (${song.year})`;
      case 'tv_kind':
        return formatChoiceLabel('tv_kind', song.tvKind ?? 'series');
      case 'christmas_kind':
        return formatChoiceLabel('christmas_kind', song.christmasKind ?? 'pop');
      case 'christmas_lang':
        return formatChoiceLabel('christmas_lang', song.christmasLang ?? 'en');
      case 'exact_year':
        return String(song.year);
      case 'year_pm2':
        return `${song.year} (${song.year - 2}–${song.year + 2})`;
      case 'year_pm3':
        return `${song.year} (${song.year - 3}–${song.year + 3})`;
      case 'year_pm4':
        return `${song.year} (${song.year - 4}–${song.year + 4})`;
      case 'decade':
        return `${song.decade}s`;
      case 'before_2000':
        return `${song.year < 2000 ? t.before2000Btn : t.after2000Btn} (${song.year})`;
    }
  };

  const awardTitleFor = (id: string, fallback: string) => {
    if (id === 'fastest') return t.awardFastest;
    if (id === 'accuracy') return t.awardAccuracy;
    if (id === 'streak') return t.awardStreak;
    return fallback;
  };

  const awardDetailFor = (award: EndGameAward) => {
    if (typeof award.value === 'number') {
      if (award.id === 'fastest') return t.awardFastestDetail(award.value);
      if (award.id === 'accuracy') return t.awardAccuracyDetail(award.value);
      if (award.id === 'streak') return t.awardStreakDetail(award.value);
    }
    return award.detail;
  };

  const handleLeaveClick = () => {
    if (room.phase === 'finished') {
      onLeave();
    } else {
      setShowLeaveConfirm(true);
    }
  };

  return (
    <div className="min-h-dvh bg-disco pb-28">
      {/* Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#0b0c14]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-2.5">
          <div className="flex items-center gap-2">
            {round && (
              <span className="text-xs font-bold text-white/85">
                {t.roundNum(round.roundNumber)}
              </span>
            )}
            <span className="font-mono text-[11px] text-white/35">
              · {room.code}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? t.unmute : t.mute}
              title={muted ? t.unmuteTooltip : t.muteTooltip}
              className={`flex h-8 items-center gap-1.5 rounded-xl px-2 min-[420px]:px-2.5 text-xs font-semibold transition active:scale-95 ${
                muted
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40'
                  : 'bg-white/[0.06] text-white/75 hover:bg-white/10'
              }`}
            >
              {muted ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden min-[420px]:inline">{t.unmute}</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden min-[420px]:inline">{t.mute}</span>
                </>
              )}
            </button>

            <ThemeToggle />
            <LanguagePicker />

            {room.roundHistory.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHistory(true)}
                aria-label={t.historyTitle}
                title={t.historyTitle}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.05] text-white/65 hover:text-white transition"
              >
                <History className="h-4 w-4" />
              </button>
            )}

            {me.isHost && (
              <button
                type="button"
                onClick={() => setShowHostMenu(true)}
                aria-label={t.hostMenu}
                title={t.hostMenu}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/30 hover:bg-amber-500/25 transition"
              >
                <Crown className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              aria-label={t.invite}
              title={t.inviteTooltip}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.05] text-white/60 hover:text-white transition"
            >
              <Share2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleLeaveClick}
              aria-label={t.leaveRoom}
              title={t.leaveRoom}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.05] text-white/45 hover:text-white transition"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Thin peripheral countdown bar during play */}
        {room.phase === 'playing' && catMeta && (
          <div className="h-1 w-full bg-white/[0.05]">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${progressPct}%`,
                backgroundColor: remainingSec <= 5 ? '#fb7185' : catMeta.colorHex,
              }}
            />
          </div>
        )}
      </header>

      <main className="mx-auto max-w-md space-y-5 px-4 pt-5">
        {/* Autoplay blocked rescue pill */}
        {audioBlocked &&
          !muted &&
          (room.phase === 'playing' || room.phase === 'reveal') && (
            <button
              type="button"
              onClick={() => {
                audioController.unlock();
                audioController.tryPlay();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500/20 px-4 py-3 text-xs font-bold text-amber-200 ring-1 ring-amber-400/50"
            >
              <Volume2 className="h-4 w-4" />
              <span>{t.tapToEnableAudio}</span>
            </button>
          )}

        {/* ==================== PHASE: SPINNING ==================== */}
        {room.phase === 'spinning' && round && (
          <div key={`spin-${round.roundNumber}`} className="animate-phase-in">
            <CategoryRoulette
              difficulty={room.settings.difficulty}
              categories={activeCategories}
              targetCategory={round.category}
              roundNumber={round.roundNumber}
              forcedByHost={Boolean(round.forcedByHost)}
            />
          </div>
        )}

        {/* ==================== PHASE: PLAYING ==================== */}
        {room.phase === 'playing' && round && catMeta && catStr && (
          <div key={`play-${round.roundNumber}`} className="space-y-5 animate-phase-in">
            {/* Compact Question Header */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span
                  className="on-color inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white"
                  style={{ backgroundColor: catMeta.colorHex }}
                >
                  {catStr.label}
                </span>

                <div className="flex items-center gap-2.5">
                  <div className="flex h-3.5 items-end gap-0.5">
                    {[0, 140, 280].map((delay, idx) => (
                      <span
                        key={idx}
                        className={`w-1 rounded-full ${
                          audioPlaying && !muted
                            ? 'eq-bar bg-emerald-400 h-3.5'
                            : 'bg-white/20 h-1'
                        }`}
                        style={{ animationDelay: `${delay}ms` }}
                      />
                    ))}
                  </div>
                  <span
                    className={`font-mono text-xl font-black tabular-nums ${
                      remainingSec <= 5 ? 'text-rose-400' : 'text-white'
                    }`}
                  >
                    {remainingSec}s
                  </span>
                </div>
              </div>

              <h2 className="text-xl font-extrabold tracking-tight text-white">
                {catStr.prompt}
              </h2>

              {(!round.audioReady || muted) && (
                <p className="text-xs text-white/45">
                  {!round.audioReady ? t.audioUnavailable : t.mutedHint}
                </p>
              )}
            </div>

            {/* Clean Answer Stage */}
            <div className="space-y-4">
              {catMeta.inputType === 'text' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendAnswer();
                  }}
                  className="space-y-3"
                >
                  <input
                    ref={textInputRef}
                    type="text"
                    value={textAnswer}
                    onChange={(e) => setTextAnswer(e.target.value)}
                    placeholder={textPlaceholderForCategory()}
                    autoFocus
                    className="w-full rounded-2xl bg-white/[0.06] px-4 py-4 text-base font-semibold text-white ring-1 ring-white/10 placeholder:text-white/25 focus:bg-white/[0.08] focus:ring-2 focus:ring-white/40 focus:outline-none transition"
                  />
                  <button
                    type="submit"
                    disabled={!textAnswer.trim()}
                    className="on-color flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-bold text-white shadow-lg active:scale-[0.98] disabled:opacity-35 transition"
                    style={{ backgroundColor: catMeta.colorHex }}
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    <span>
                      {me.hasAnsweredCurrentRound
                        ? t.updateAnswer
                        : t.confirmAnswer}
                    </span>
                  </button>
                </form>
              )}

              {catMeta.inputType === 'year_wheel' && (
                <div className="space-y-4">
                  <YearWheelPicker
                    year={yearAnswer}
                    onChange={setYearAnswer}
                    accentColor={catMeta.colorHex}
                  />
                  <button
                    type="button"
                    onClick={() => handleSendAnswer()}
                    className="on-color flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-bold text-white shadow-lg active:scale-[0.98] transition"
                    style={{ backgroundColor: catMeta.colorHex }}
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    <span>
                      {me.hasAnsweredCurrentRound
                        ? t.updateVal(String(yearAnswer))
                        : t.confirmVal(String(yearAnswer))}
                    </span>
                  </button>
                </div>
              )}

              {catMeta.inputType === 'decade_wheel' && (
                <div className="space-y-4">
                  <DecadeWheelPicker
                    decade={decadeAnswer}
                    onChange={setDecadeAnswer}
                    accentColor={catMeta.colorHex}
                  />
                  <button
                    type="button"
                    onClick={() => handleSendAnswer()}
                    className="on-color flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-bold text-white shadow-lg active:scale-[0.98] transition"
                    style={{ backgroundColor: catMeta.colorHex }}
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    <span>
                      {me.hasAnsweredCurrentRound
                        ? t.updateVal(`${decadeAnswer}s`)
                        : t.confirmVal(`${decadeAnswer}s`)}
                    </span>
                  </button>
                </div>
              )}

              {catMeta.inputType === 'before_2000' && (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setBefore2000Answer('before');
                      handleSendAnswer('before');
                    }}
                    className={`flex flex-col items-center justify-center rounded-2xl px-3 py-7 text-center transition active:scale-95 ${
                      before2000Answer === 'before'
                        ? 'bg-pink-500 text-white shadow-lg'
                        : 'bg-white/[0.05] text-white/85 ring-1 ring-white/10'
                    }`}
                  >
                    <span className="text-base font-extrabold">
                      {t.before2000Btn}
                    </span>
                    <span className="mt-1 text-xs opacity-65">≤ 1999</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setBefore2000Answer('after');
                      handleSendAnswer('after');
                    }}
                    className={`flex flex-col items-center justify-center rounded-2xl px-3 py-7 text-center transition active:scale-95 ${
                      before2000Answer === 'after'
                        ? 'bg-cyan-500 text-slate-950 shadow-lg'
                        : 'bg-white/[0.05] text-white/85 ring-1 ring-white/10'
                    }`}
                  >
                    <span className="text-base font-extrabold">
                      {t.after2000Btn}
                    </span>
                    <span className="mt-1 text-xs opacity-65">≥ 2000</span>
                  </button>
                </div>
              )}

              {catMeta.inputType === 'media_format' && (
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      { id: 'movie' as MediaFormatCode, emoji: '🎬', label: t.mediaMovie },
                      { id: 'series' as MediaFormatCode, emoji: '📺', label: t.mediaSeries },
                    ] as const
                  ).map((opt) => {
                    const active = choiceAnswer === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setChoiceAnswer(opt.id);
                          handleSendAnswer(opt.id);
                        }}
                        className={`flex flex-col items-center justify-center rounded-2xl px-3 py-7 text-center transition active:scale-95 ${
                          active
                            ? 'on-color bg-cyan-500 text-slate-950 shadow-lg'
                            : 'bg-white/[0.05] text-white/85 ring-1 ring-white/10'
                        }`}
                      >
                        <span className="text-2xl leading-none">{opt.emoji}</span>
                        <span className="mt-2 text-base font-extrabold">
                          {opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {catMeta.inputType === 'production_country' && (
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      { id: 'us' as CountryCode, emoji: '🇺🇸', label: t.countryUS },
                      { id: 'uk' as CountryCode, emoji: '🇬🇧', label: t.countryUK },
                      { id: 'eu' as CountryCode, emoji: '🇪🇺', label: t.countryEU },
                      { id: 'other' as CountryCode, emoji: '🌏', label: t.countryOther },
                    ] as const
                  ).map((opt) => {
                    const active = choiceAnswer === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setChoiceAnswer(opt.id);
                          handleSendAnswer(opt.id);
                        }}
                        className={`flex items-center justify-center gap-2 rounded-2xl px-3 py-5 text-center transition active:scale-95 ${
                          active
                            ? 'bg-amber-500 text-slate-950 shadow-lg'
                            : 'bg-white/[0.05] text-white/85 ring-1 ring-white/10'
                        }`}
                      >
                        <span className="text-xl leading-none">{opt.emoji}</span>
                        <span className="text-sm font-extrabold">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {catMeta.inputType === 'game_origin' && (
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      { id: 'nintendo' as GameOriginCode, emoji: '🍄', label: t.gameNintendo },
                      { id: 'playstation' as GameOriginCode, emoji: '🎮', label: t.gamePlayStation },
                      { id: 'japan' as GameOriginCode, emoji: '🕹️', label: t.gameJapan },
                      { id: 'pc_multi' as GameOriginCode, emoji: '💻', label: t.gamePcMulti },
                    ] as const
                  ).map((opt) => {
                    const active = choiceAnswer === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setChoiceAnswer(opt.id);
                          handleSendAnswer(opt.id);
                        }}
                        className={`flex items-center justify-center gap-2 rounded-2xl px-3 py-5 text-center transition active:scale-95 ${
                          active
                            ? 'bg-cyan-500 text-slate-950 shadow-lg'
                            : 'bg-white/[0.05] text-white/85 ring-1 ring-white/10'
                        }`}
                      >
                        <span className="text-xl leading-none">{opt.emoji}</span>
                        <span className="text-xs sm:text-sm font-extrabold leading-tight">
                          {opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {catMeta.inputType === 'eurovision_winner' && (
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { id: 'yes', emoji: '🏆', label: t.euroWon },
                    { id: 'no', emoji: '🎤', label: t.euroNotWon },
                  ].map((opt) => {
                    const active = choiceAnswer === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setChoiceAnswer(opt.id);
                          handleSendAnswer(opt.id);
                        }}
                        className={`flex flex-col items-center justify-center rounded-2xl px-3 py-7 text-center transition active:scale-95 ${
                          active
                            ? 'bg-amber-500 text-slate-950 shadow-lg'
                            : 'bg-white/[0.05] text-white/85 ring-1 ring-white/10'
                        }`}
                      >
                        <span className="text-2xl leading-none">{opt.emoji}</span>
                        <span className="mt-2 text-base font-extrabold">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {catMeta.inputType === 'classical_century' && (
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      { id: '17' as ClassicalCenturyCode, label: `${t.centuryPrefix} XVII`, sub: '1600 – 1699' },
                      { id: '18' as ClassicalCenturyCode, label: `${t.centuryPrefix} XVIII`, sub: '1700 – 1799' },
                      { id: '19' as ClassicalCenturyCode, label: `${t.centuryPrefix} XIX`, sub: '1800 – 1899' },
                      { id: '20' as ClassicalCenturyCode, label: `${t.centuryPrefix} XX`, sub: '1900 – 1999' },
                    ] as const
                  ).map((opt) => {
                    const active = choiceAnswer === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setChoiceAnswer(opt.id);
                          handleSendAnswer(opt.id);
                        }}
                        className={`flex flex-col items-center justify-center rounded-2xl px-3 py-5 text-center transition active:scale-95 ${
                          active
                            ? 'on-color bg-violet-500 text-white shadow-lg'
                            : 'bg-white/[0.05] text-white/85 ring-1 ring-white/10'
                        }`}
                      >
                        <span className="text-base font-extrabold">{opt.label}</span>
                        <span className="mt-0.5 text-[11px] opacity-65">{opt.sub}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {catMeta.inputType === 'composer_country' && (
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      { id: 'de_at' as ComposerCountryCode, emoji: '🇩🇪', label: t.composerDeAt },
                      { id: 'it' as ComposerCountryCode, emoji: '🇮🇹', label: t.composerIt },
                      { id: 'fr' as ComposerCountryCode, emoji: '🇫🇷', label: t.composerFr },
                      { id: 'other' as ComposerCountryCode, emoji: '🌍', label: t.composerOther },
                    ] as const
                  ).map((opt) => {
                    const active = choiceAnswer === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setChoiceAnswer(opt.id);
                          handleSendAnswer(opt.id);
                        }}
                        className={`flex items-center justify-center gap-2 rounded-2xl px-3 py-5 text-center transition active:scale-95 ${
                          active
                            ? 'bg-amber-500 text-slate-950 shadow-lg'
                            : 'bg-white/[0.05] text-white/85 ring-1 ring-white/10'
                        }`}
                      >
                        <span className="text-xl leading-none">{opt.emoji}</span>
                        <span className="text-xs sm:text-sm font-extrabold leading-tight">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {catMeta.inputType === 'before_1850' && (
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { id: 'before', label: t.before1850Btn, sub: '≤ 1849' },
                    { id: 'after', label: t.after1850Btn, sub: '≥ 1850' },
                  ].map((opt) => {
                    const active = choiceAnswer === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setChoiceAnswer(opt.id);
                          handleSendAnswer(opt.id);
                        }}
                        className={`flex flex-col items-center justify-center rounded-2xl px-3 py-7 text-center transition active:scale-95 ${
                          active
                            ? 'on-color bg-emerald-500 text-slate-950 shadow-lg'
                            : 'bg-white/[0.05] text-white/85 ring-1 ring-white/10'
                        }`}
                      >
                        <span className="text-base font-extrabold">{opt.label}</span>
                        <span className="mt-1 text-xs opacity-65">{opt.sub}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {catMeta.inputType === 'tv_kind' && (
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      { id: 'series' as TvKindCode, emoji: '📺', label: t.tvSeries },
                      { id: 'show' as TvKindCode, emoji: '🎙️', label: t.tvShow },
                    ] as const
                  ).map((opt) => {
                    const active = choiceAnswer === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setChoiceAnswer(opt.id);
                          handleSendAnswer(opt.id);
                        }}
                        className={`flex flex-col items-center justify-center rounded-2xl px-3 py-7 text-center transition active:scale-95 ${
                          active
                            ? 'bg-cyan-500 text-slate-950 shadow-lg'
                            : 'bg-white/[0.05] text-white/85 ring-1 ring-white/10'
                        }`}
                      >
                        <span className="text-2xl leading-none">{opt.emoji}</span>
                        <span className="mt-2 text-base font-extrabold">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {catMeta.inputType === 'christmas_kind' && (
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      { id: 'pop' as ChristmasKindCode, emoji: '✨', label: t.christmasPop },
                      { id: 'carol' as ChristmasKindCode, emoji: '🕯️', label: t.christmasCarol },
                    ] as const
                  ).map((opt) => {
                    const active = choiceAnswer === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setChoiceAnswer(opt.id);
                          handleSendAnswer(opt.id);
                        }}
                        className={`flex flex-col items-center justify-center rounded-2xl px-3 py-7 text-center transition active:scale-95 ${
                          active
                            ? 'bg-cyan-500 text-slate-950 shadow-lg'
                            : 'bg-white/[0.05] text-white/85 ring-1 ring-white/10'
                        }`}
                      >
                        <span className="text-2xl leading-none">{opt.emoji}</span>
                        <span className="mt-2 text-base font-extrabold">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {catMeta.inputType === 'christmas_lang' && (
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      { id: 'es' as ChristmasLangCode, emoji: '🇪🇸', label: t.langSpanish },
                      { id: 'en' as ChristmasLangCode, emoji: '🇬🇧', label: t.langEnglish },
                    ] as const
                  ).map((opt) => {
                    const active = choiceAnswer === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setChoiceAnswer(opt.id);
                          handleSendAnswer(opt.id);
                        }}
                        className={`flex flex-col items-center justify-center rounded-2xl px-3 py-7 text-center transition active:scale-95 ${
                          active
                            ? 'bg-amber-500 text-slate-950 shadow-lg'
                            : 'bg-white/[0.05] text-white/85 ring-1 ring-white/10'
                        }`}
                      >
                        <span className="text-2xl leading-none">{opt.emoji}</span>
                        <span className="mt-2 text-base font-extrabold">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {me.hasAnsweredCurrentRound && submittedDisplay && (
                <p className="text-center text-xs font-medium text-emerald-300">
                  ✓ {t.savedAnswer(submittedDisplay)}
                </p>
              )}
            </div>

            {/* Quiet Footer Meta Row */}
            <div className="space-y-2.5 border-t border-white/[0.07] pt-3">
              <div className="flex items-center justify-between text-xs text-white/45">
                <span>
                  {t.answeredCount(round.answeredCount, round.totalActivePlayers)}
                </span>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowCardDuringPlay((v) => !v)}
                    title={t.myCardTip}
                    className="inline-flex items-center gap-1 font-semibold text-white/60 hover:text-white transition"
                  >
                    <Grid3X3 className="h-3.5 w-3.5" />
                    <span>{me.bestLineCount}/5</span>
                  </button>

                  {me.isHost && (
                    <button
                      type="button"
                      onClick={onEndRoundNow}
                      title={t.skipTip}
                      className="inline-flex items-center gap-1 font-semibold text-white/65 hover:text-white transition"
                    >
                      <FastForward className="h-3.5 w-3.5" />
                      <span>{t.skip}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Live Player Answer Status Chips */}
              {connectedPlayers.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  {connectedPlayers.map((p) => (
                    <span
                      key={p.id}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition ${
                        p.hasAnsweredCurrentRound
                          ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/35'
                          : 'bg-white/[0.04] text-white/45'
                      }`}
                    >
                      {p.hasAnsweredCurrentRound ? (
                        <Check className="h-3 w-3 stroke-[3]" />
                      ) : (
                        <span className="h-1.5 w-1.5 rounded-full bg-white/30" />
                      )}
                      <span className="max-w-[90px] truncate">{p.name}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {showCardDuringPlay && (
              <div className="rounded-2xl bg-white/[0.035] p-3 ring-1 ring-white/[0.07]">
                <BingoBoard
                  card={me.card}
                  difficulty={room.settings.difficulty}
                  compact
                />
              </div>
            )}
          </div>
        )}

        {/* ==================== PHASE: REVEAL ==================== */}
        {room.phase === 'reveal' && round && catMeta && catStr && round.revealedSong && (
          <div key={`reveal-${round.roundNumber}`} className="space-y-4 animate-phase-in">
            {/* Prominent Acertaste / Fallaste Result Banner */}
            {myRevealAnswer && (
              <section
                className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 ring-1 ${
                  myRevealAnswer.isCorrect
                    ? 'bg-emerald-500/15 ring-emerald-400/45'
                    : 'bg-rose-500/15 ring-rose-400/40'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                      myRevealAnswer.isCorrect
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-rose-500 text-white'
                    }`}
                  >
                    {myRevealAnswer.isCorrect ? (
                      <Check className="h-6 w-6 stroke-[3]" />
                    ) : (
                      <X className="h-6 w-6 stroke-[3]" />
                    )}
                  </div>
                  <div>
                    <div
                      className={`text-xl font-black tracking-tight leading-none ${
                        myRevealAnswer.isCorrect
                          ? 'text-emerald-300'
                          : 'text-rose-300'
                      }`}
                    >
                      {myRevealAnswer.isCorrect
                        ? t.youGotIt
                        : myRevealAnswer.rawAnswer
                        ? t.wrongAnswer
                        : t.noAnswer}
                    </div>
                    <div className="mt-1 text-xs text-white/65 space-y-0.5">
                      <div>
                        {myRevealAnswer.isCorrect
                          ? me.canMarkThisRound && markRemainingSec > 0
                            ? t.pickTile(catStr.label)
                            : me.hasMarkedThisRound
                            ? t.tileMarked
                            : t.markTimeUp
                          : myRevealAnswer.rawAnswer
                          ? t.yourAnswerWas(formatRawAnswer(myRevealAnswer.rawAnswer))
                          : t.noAnswerInTime}
                      </div>
                      {!myRevealAnswer.isCorrect && (
                        <div className="font-bold text-white">
                          {t.correctAnswerWas(formatCorrectAnswer())}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {me.canMarkThisRound && markRemainingSec > 0 && (
                  <div className="shrink-0 rounded-xl bg-black/35 px-3 py-1.5 text-center ring-1 ring-emerald-400/40">
                    <span
                      className={`font-mono text-2xl font-black tabular-nums ${
                        markRemainingSec <= 5
                          ? 'text-amber-300 animate-pulse'
                          : 'text-white'
                      }`}
                    >
                      {markRemainingSec}s
                    </span>
                  </div>
                )}
              </section>
            )}

            {/* Compact Song Result Header */}
            <section className="flex items-center gap-3.5 rounded-2xl bg-white/[0.05] p-3.5 ring-1 ring-white/[0.08]">
              {round.revealedSong.artworkUrl ? (
                <img
                  src={round.revealedSong.artworkUrl}
                  alt={round.revealedSong.title}
                  className="h-14 w-14 shrink-0 rounded-xl object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white/10">
                  <Music2 className="h-6 w-6 text-white/70" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <h2 className="truncate text-base font-extrabold text-white leading-snug">
                  {round.revealedSong.title}
                </h2>
                <p className="truncate text-xs font-medium text-white/65">
                  {round.revealedSong.artist}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md bg-amber-400/15 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                    {round.revealedSong.year}
                  </span>
                  <span className="text-[11px] font-semibold text-white/45">
                    {round.revealedSong.decade}s
                  </span>
                  {round.revealedSong.workTitle &&
                    round.revealedSong.workTitle.toLowerCase() !==
                      round.revealedSong.title.toLowerCase() && (
                      <span className="truncate rounded-md bg-pink-500/15 px-2 py-0.5 text-[11px] font-bold text-pink-300">
                        {round.revealedSong.workTitle}
                      </span>
                    )}
                </div>
              </div>

              {round.revealedSong.audioUrl && (
                <button
                  type="button"
                  aria-label={t.replayAudio}
                  title={t.replayAudio}
                  onClick={() => {
                    audioController.unlock();
                    audioController.playTrack(round.revealedSong!.audioUrl!, 0);
                    audioController.replay();
                  }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20 active:scale-95 transition"
                >
                  <Play className="h-4 w-4 fill-current ml-0.5" />
                </button>
              )}
            </section>

            {/* Live BINGO Race Strip */}
            {racePlayers.length > 1 && (
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-white/40">
                  🏁 {t.raceLabel}
                </span>
                {racePlayers.map((p) => {
                  const oneAwayHex = p.oneAwayCategory
                    ? CATEGORIES[p.oneAwayCategory].colorHex
                    : null;
                  return (
                    <span
                      key={p.id}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition ${
                        oneAwayHex
                          ? 'on-color text-white ring-1 ring-white/40'
                          : p.hasMarkedThisRound
                          ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/35'
                          : 'bg-white/[0.045] text-white/65'
                      }`}
                      style={
                        oneAwayHex
                          ? { backgroundColor: oneAwayHex }
                          : undefined
                      }
                    >
                      <span className="max-w-[80px] truncate">{p.name}</span>
                      <span className="font-mono text-[10px] font-black">
                        {p.bestLineCount}/5
                      </span>
                    </span>
                  );
                })}
              </div>
            )}

            {/* Clean 2-Tab Switcher: Keeps screen calm & focused */}
            <div className="grid grid-cols-2 rounded-2xl bg-white/[0.045] p-1 ring-1 ring-white/[0.07]">
              <button
                type="button"
                onClick={() => setRevealTab('board')}
                className={`relative flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                  revealTab === 'board'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <span>{t.tabMyCard(me.bestLineCount)}</span>
                {me.canMarkThisRound && (
                  <span className="h-2 w-2 rounded-full bg-pink-500 animate-pulse" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setRevealTab('answers')}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                  revealTab === 'answers'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <span>{t.tabAnswers(round.answers.length)}</span>
              </button>
            </div>

            {/* Tab 1: Bingo Card */}
            {revealTab === 'board' && (
              <section className="space-y-3">
                {me.canMarkThisRound && markRemainingSec > 0 ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1 text-xs font-bold">
                      <span className="text-white">
                        {t.tapTilePrompt(catStr.label)}
                      </span>
                      <span
                        className={`font-mono ${
                          markRemainingSec <= 5
                            ? 'text-amber-300'
                            : 'text-white/70'
                        }`}
                      >
                        {markRemainingSec}s
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, (markRemainingSec / 20) * 100)}%`,
                          backgroundColor:
                            markRemainingSec <= 5
                              ? '#fbbf24'
                              : catMeta.colorHex,
                        }}
                      />
                    </div>
                  </div>
                ) : me.hasMarkedThisRound ? (
                  <p className="text-center text-xs font-medium text-emerald-300">
                    {t.tileMarkedThisRound}
                  </p>
                ) : null}

                <div className="rounded-2xl bg-white/[0.035] p-3 ring-1 ring-white/[0.07]">
                  <BingoBoard
                    card={me.card}
                    difficulty={room.settings.difficulty}
                    selectableCategory={
                      me.canMarkThisRound && markRemainingSec > 0
                        ? round.category
                        : null
                    }
                    winningLine={me.winningLine}
                    winningLines={me.winningLines}
                    onSelectCell={onMarkCell}
                  />
                </div>
              </section>
            )}

            {/* Tab 2: Players' Answers */}
            {revealTab === 'answers' && (
              <section className="space-y-2">
                {me.isHost && isTextCategory && (
                  <p className="px-1 text-[11px] text-white/45">
                    {t.hostOverrideHint}
                  </p>
                )}

                {round.answers.map((ans) => {
                  const p = room.players.find((pl) => pl.id === ans.playerId);
                  const isOnline = p?.connected ?? false;
                  return (
                    <div
                      key={ans.playerId}
                      className={`flex items-center justify-between gap-3 rounded-2xl bg-white/[0.04] px-3.5 py-2.5 ring-1 ring-white/[0.06] transition-opacity ${
                        isOnline ? 'opacity-100' : 'opacity-60'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${
                              isOnline ? 'bg-emerald-400' : 'bg-rose-500'
                            }`}
                          />
                          {p?.isHost && (
                            <Crown className="h-3 w-3 text-amber-400 shrink-0" />
                          )}
                          <span
                            className="truncate text-sm font-semibold"
                            style={
                              p?.oneAwayCategory
                                ? { color: CATEGORIES[p.oneAwayCategory].colorHex }
                                : undefined
                            }
                          >
                            {ans.playerName}
                          </span>
                          {!isOnline && (
                            <span className="text-[10px] font-medium text-rose-400">
                              {t.offline}
                            </span>
                          )}
                          {p?.oneAwayCategory && (
                            <span
                              className="on-color rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white"
                              style={{
                                backgroundColor: CATEGORIES[p.oneAwayCategory].colorHex,
                              }}
                            >
                              {t.categories[p.oneAwayCategory].shortLabel}
                            </span>
                          )}
                        </div>
                        <div className="truncate text-xs text-white/55">
                          {formatRawAnswer(ans.rawAnswer)}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {p?.canMarkThisRound && (
                          <span className="text-[11px] font-medium text-amber-300">
                            {t.marking}
                          </span>
                        )}

                        {me.isHost &&
                        isTextCategory &&
                        ans.rawAnswer &&
                        !p?.hasMarkedThisRound ? (
                          <button
                            type="button"
                            onClick={() => onToggleOverride(ans.playerId)}
                            className={`flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold transition active:scale-95 ${
                              ans.isCorrect
                                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40'
                                : 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/35'
                            }`}
                          >
                            {ans.isCorrect ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>{t.correctBtn}</span>
                              </>
                            ) : (
                              <>
                                <X className="h-3.5 w-3.5" />
                                <span>{t.wrongBtn}</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <span
                            className={`flex h-6 w-6 items-center justify-center rounded-full ${
                              ans.isCorrect
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-white/[0.06] text-white/35'
                            }`}
                          >
                            {ans.isCorrect ? (
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                            ) : (
                              <X className="h-3.5 w-3.5 stroke-[2.5]" />
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </section>
            )}
          </div>
        )}

        {/* ==================== PHASE: FINISHED (BINGO!) ==================== */}
        {room.phase === 'finished' && (
          <div key="finished" className="space-y-5 animate-phase-in">
            <section className="rounded-3xl bg-white/[0.05] p-6 text-center ring-1 ring-amber-400/35">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-amber-400/15">
                <Trophy className="h-7 w-7 text-amber-300" />
              </div>
              <h2 className="text-3xl font-black tracking-tight text-white">
                {t.bingoTitle}
              </h2>
              <p className="mt-1 text-base font-bold text-amber-300">
                {winners.map((w) => w.name).join(` ${t.andWord} `)}
              </p>
              <p className="mt-1 text-xs text-white/45">
                {t.completedInRounds(round?.roundNumber ?? 1)}
              </p>
            </section>

            {winners[0] && (
              <section className="rounded-2xl bg-white/[0.035] p-3.5 ring-1 ring-white/[0.07] space-y-2.5">
                <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold text-amber-300">
                  <Trophy className="h-3.5 w-3.5" />
                  <span>{t.winnerBoardTitle(winners[0].name)}</span>
                </div>
                <BingoBoard
                  card={winners[0].card}
                  difficulty={room.settings.difficulty}
                  winningLine={winners[0].winningLine}
                  winningLines={winners[0].winningLines}
                />
              </section>
            )}

            {room.roundHistory.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHistory(true)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white/[0.05] px-4 py-3 text-xs font-bold text-white/85 ring-1 ring-white/[0.08] hover:bg-white/10 active:scale-[0.98] transition"
              >
                <History className="h-4 w-4 text-cyan-400" />
                <span>{t.viewHistoryBtn(room.roundHistory.length)}</span>
              </button>
            )}

            {room.awards.length > 0 && (
              <section className="grid grid-cols-1 gap-2">
                {room.awards.map((award) => (
                  <div
                    key={award.id}
                    className="flex items-center justify-between rounded-2xl bg-white/[0.045] px-4 py-3 ring-1 ring-white/[0.07]"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-lg leading-none">{award.emoji}</span>
                      <div>
                        <div className="text-xs font-bold text-white">
                          {awardTitleFor(award.id, award.title)}
                        </div>
                        <div className="text-[11px] text-white/50">
                          {award.playerName}
                        </div>
                      </div>
                    </div>
                    <span className="rounded-full bg-white/[0.07] px-2.5 py-1 text-[11px] font-bold text-amber-300">
                      {awardDetailFor(award)}
                    </span>
                  </div>
                ))}
              </section>
            )}

            <section className="space-y-1.5">
              {room.players.map((p, idx) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3.5 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2 font-semibold text-white">
                    <span className="font-mono text-xs text-white/35">
                      #{idx + 1}
                    </span>
                    <span
                      className={`h-2 w-2 rounded-full shrink-0 ${
                        p.connected ? 'bg-emerald-400' : 'bg-rose-500'
                      }`}
                    />
                    <span>{p.name}</span>
                  </div>
                  <span className="text-xs text-white/50">
                    {t.tilesAndHits(p.markedCount, p.correctCount)}
                    {p.avgCorrectTimeSec !== null ? ` · ${p.avgCorrectTimeSec}s` : ''}
                  </span>
                </div>
              ))}
            </section>
          </div>
        )}
        {/* Quick Live Reactions (works even in Modo salón without chat) */}
        <ReactionBar onReact={onSendReaction} />

        {/* In-Room Live Chat (hidden automatically in Modo salón / when disabled) */}
        {room.settings.chatEnabled && (
          <RoomChat
            messages={room.chatMessages ?? []}
            myPlayerId={me.id}
            typingNames={typingNames}
            onSend={onSendChat}
            onTyping={onChatTyping}
          />
        )}
      </main>

      {/* Single Primary Bottom Bar during Reveal / Finished */}
      {(room.phase === 'reveal' || room.phase === 'finished') && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.07] bg-[#0b0c14]/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-lg">
          <div className="mx-auto max-w-md">
            {room.phase === 'reveal' ? (
              autoNextRemainingSec > 0 ? (
                <div className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500/20 px-5 py-3.5 text-sm font-bold text-emerald-300 ring-1 ring-emerald-400/40">
                  <FastForward className="h-4 w-4" />
                  <span>{t.autoNextCountdown(autoNextRemainingSec)}</span>
                </div>
              ) : me.isHost ? (
                <button
                  type="button"
                  disabled={pendingMarkersCount > 0 && markRemainingSec > 0}
                  onClick={() => {
                    audioController.unlock();
                    onNextRound();
                  }}
                  className="on-color flex w-full items-center justify-center gap-2 rounded-2xl bg-pink-500 px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-pink-500/25 hover:bg-pink-400 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed transition"
                >
                  <Dices className="h-5 w-5" />
                  <span>
                    {pendingMarkersCount > 0 && markRemainingSec > 0
                      ? t.nextRoundWaiting(pendingMarkersCount, markRemainingSec)
                      : t.nextRound}
                  </span>
                </button>
              ) : (
                <div className="rounded-2xl bg-white/[0.05] py-3 text-center text-xs font-medium text-white/60">
                  {me.canMarkThisRound
                    ? t.pickGlowingTile
                    : t.waitingNextRound}
                </div>
              )
            ) : me.isHost ? (
              <button
                type="button"
                onClick={onResetGame}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3.5 text-base font-bold text-slate-950 active:scale-[0.98] transition"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{t.playAgain}</span>
              </button>
            ) : (
              <div className="rounded-2xl bg-white/[0.05] py-3 text-center text-xs font-medium text-white/60">
                {t.waitingNewGame}
              </div>
            )}
          </div>
        </div>
      )}
      <HostMenuModal
        open={showHostMenu}
        settings={room.settings}
        players={room.players}
        myPlayerId={me.id}
        forcedNextCategory={room.forcedNextCategory ?? null}
        onUpdateSettings={onUpdateSettings}
        onForceNextCategory={onForceNextCategory}
        onTransferHost={onTransferHost}
        onKickPlayer={onKickPlayer}
        onClose={() => setShowHostMenu(false)}
      />

      <HistoryModal
        open={showHistory}
        history={room.roundHistory}
        onClose={() => setShowHistory(false)}
      />

      <QrModal
        open={showQrModal}
        roomCode={room.code}
        copied={copied}
        onShareLink={onShareLink}
        onClose={() => setShowQrModal(false)}
      />

      {showLeaveConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-5 backdrop-blur-sm"
          onClick={() => setShowLeaveConfirm(false)}
        >
          <div
            className="animate-phase-in w-full max-w-xs rounded-3xl bg-[#131522] p-5 text-center ring-1 ring-white/10 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-extrabold text-white">
              {t.leaveConfirmTitle}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-white/55">
              {t.leaveConfirmDesc}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowLeaveConfirm(false)}
                className="on-color rounded-xl bg-blue-500 py-2.5 text-xs font-bold text-white hover:bg-blue-400 active:scale-95 transition"
              >
                {t.stayInGame}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLeaveConfirm(false);
                  onLeave();
                }}
                className="on-color rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-500 active:scale-95 transition"
              >
                {t.leaveNow}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
