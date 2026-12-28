import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Check,
  CheckCircle2,
  Crown,
  Dices,
  FastForward,
  Grid3X3,
  LogOut,
  Music2,
  Play,
  QrCode,
  RotateCcw,
  Share2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  type PlayerPublic,
  type RoomPublicState,
  type RoomSettings,
} from '@bingo-musical/shared';
import { BingoBoard } from './BingoBoard';
import { CategoryRoulette } from './CategoryRoulette';
import { DecadeWheelPicker, YearWheelPicker } from './WheelPicker';
import { RoomChat } from './RoomChat';
import { HostMenuModal } from './HostMenuModal';
import { QrModal } from './QrModal';
import { audioController } from '../lib/audioPlayer';

interface GameViewProps {
  room: RoomPublicState;
  me: PlayerPublic;
  muted: boolean;
  copied: boolean;
  audioBlocked: boolean;
  audioPlaying: boolean;
  serverTimeOffsetMs: number;
  onToggleMute: () => void;
  onSubmitAnswer: (answer: string) => void;
  onEndRoundNow: () => void;
  onToggleOverride: (playerId: string) => void;
  onMarkCell: (row: number, col: number) => void;
  onNextRound: () => void;
  onResetGame: () => void;
  onSendChat: (text: string) => void;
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
  onToggleMute,
  onSubmitAnswer,
  onEndRoundNow,
  onToggleOverride,
  onMarkCell,
  onNextRound,
  onResetGame,
  onSendChat,
  onUpdateSettings,
  onTransferHost,
  onKickPlayer,
  onShareLink,
  onLeave,
}) => {
  const round = room.currentRound;
  const catMeta = round ? CATEGORIES[round.category] : null;

  const [textAnswer, setTextAnswer] = useState('');
  const [yearAnswer, setYearAnswer] = useState(1995);
  const [decadeAnswer, setDecadeAnswer] = useState(1990);
  const [before2000Answer, setBefore2000Answer] = useState<
    'before' | 'after' | null
  >(null);
  const [submittedDisplay, setSubmittedDisplay] = useState<string | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(
    room.settings.roundDurationSec
  );
  const [markRemainingSec, setMarkRemainingSec] = useState<number>(0);
  const [showCardDuringPlay, setShowCardDuringPlay] = useState(false);
  const [revealTab, setRevealTab] = useState<'board' | 'answers'>('board');
  const [showHostMenu, setShowHostMenu] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  // Refs for reliable auto-submit right as timer reaches 0s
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

  // Countdown tick for 10s bingo cell marking window during reveal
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
        label =
          before2000Answer === 'before' ? 'Antes del 2000' : '2000 o después';
      }
    } else if (catMeta.inputType === 'before_2000') {
      label = overrideVal === 'before' ? 'Antes del 2000' : '2000 o después';
    }

    if (!val) return;
    lastSubmittedRawRef.current = val;
    onSubmitAnswer(val);
    setSubmittedDisplay(label);
  };

  const pendingMarkersCount = useMemo(
    () => room.players.filter((p) => p.canMarkThisRound).length,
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

  const isTextCategory =
    round?.category === 'title' || round?.category === 'artist';

  const formatRawAnswer = (raw: string) => {
    if (!raw) return 'Sin respuesta';
    if (round?.category === 'before_2000') {
      return raw === 'before' ? 'Antes del 2000' : '2000 o después';
    }
    if (round?.category === 'decade') {
      return `${raw}s`;
    }
    return raw;
  };

  return (
    <div className="min-h-dvh bg-disco pb-28">
      {/* Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#0b0c14]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-2.5">
          <div className="flex items-center gap-2">
            {round && (
              <span className="text-xs font-bold text-white/85">
                Ronda {round.roundNumber}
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
              aria-label={muted ? 'Desmutear sonido' : 'Mutear sonido'}
              title={
                muted
                  ? 'Activar el sonido en este dispositivo'
                  : 'Silenciar la música en este dispositivo'
              }
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                muted
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40'
                  : 'bg-white/[0.06] text-white/75 hover:bg-white/10'
              }`}
            >
              {muted ? (
                <>
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Desmutear</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5" />
                  <span>Mutear</span>
                </>
              )}
            </button>

            {me.isHost && (
              <button
                type="button"
                onClick={() => setShowHostMenu(true)}
                aria-label="Menú de anfitrión"
                title="Menú de anfitrión"
                className="rounded-xl bg-amber-500/15 p-2 text-amber-300 ring-1 ring-amber-400/30 hover:bg-amber-500/25 transition"
              >
                <Crown className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              aria-label="Código QR"
              title="Código QR"
              className="rounded-xl bg-white/[0.05] p-2 text-white/55 hover:text-white transition"
            >
              <QrCode className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onShareLink}
              aria-label="Invitar amigos"
              title="Compartir enlace de invitación"
              className="rounded-xl bg-white/[0.05] p-2 text-white/55 hover:text-white transition"
            >
              <Share2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onLeave}
              aria-label="Salir"
              title="Salir de la sala"
              className="rounded-xl bg-white/[0.05] p-2 text-white/45 hover:text-white transition"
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
              <span>Toca para activar el audio</span>
            </button>
          )}

        {/* ==================== PHASE: SPINNING ==================== */}
        {room.phase === 'spinning' && round && (
          <CategoryRoulette
            difficulty={room.settings.difficulty}
            targetCategory={round.category}
            roundNumber={round.roundNumber}
          />
        )}

        {/* ==================== PHASE: PLAYING ==================== */}
        {room.phase === 'playing' && round && catMeta && (
          <div className="space-y-5">
            {/* Compact Question Header */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white"
                  style={{ backgroundColor: catMeta.colorHex }}
                >
                  {catMeta.label}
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
                {catMeta.prompt}
              </h2>

              {(!round.audioReady || muted) && (
                <p className="text-xs text-white/45">
                  {!round.audioReady
                    ? 'Audio no disponible para este clip.'
                    : 'En silencio · pulsa "Desmutear" arriba para escuchar.'}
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
                    type="text"
                    value={textAnswer}
                    onChange={(e) => setTextAnswer(e.target.value)}
                    placeholder={
                      round.category === 'title'
                        ? 'Título de la canción...'
                        : 'Artista o grupo...'
                    }
                    autoFocus
                    className="w-full rounded-2xl bg-white/[0.06] px-4 py-4 text-base font-semibold text-white ring-1 ring-white/10 placeholder:text-white/25 focus:bg-white/[0.08] focus:ring-2 focus:ring-white/40 focus:outline-none transition"
                  />
                  <button
                    type="submit"
                    disabled={!textAnswer.trim()}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-bold text-white shadow-lg active:scale-[0.98] disabled:opacity-35 transition"
                    style={{ backgroundColor: catMeta.colorHex }}
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    <span>
                      {me.hasAnsweredCurrentRound
                        ? 'Actualizar respuesta'
                        : 'Confirmar respuesta'}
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
                    className="flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-bold text-white shadow-lg active:scale-[0.98] transition"
                    style={{ backgroundColor: catMeta.colorHex }}
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    <span>
                      {me.hasAnsweredCurrentRound
                        ? `Actualizar a ${yearAnswer}`
                        : `Confirmar ${yearAnswer}`}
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
                    className="flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-bold text-white shadow-lg active:scale-[0.98] transition"
                    style={{ backgroundColor: catMeta.colorHex }}
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    <span>
                      {me.hasAnsweredCurrentRound
                        ? `Actualizar a ${decadeAnswer}s`
                        : `Confirmar ${decadeAnswer}s`}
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
                      Antes del 2000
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
                      2000 o después
                    </span>
                    <span className="mt-1 text-xs opacity-65">≥ 2000</span>
                  </button>
                </div>
              )}

              {me.hasAnsweredCurrentRound && submittedDisplay && (
                <p className="text-center text-xs font-medium text-emerald-300">
                  ✓ Guardada: <span className="font-bold">{submittedDisplay}</span>
                </p>
              )}
            </div>

            {/* Quiet Footer Meta Row */}
            <div className="flex items-center justify-between border-t border-white/[0.07] pt-3 text-xs text-white/45">
              <span>
                {round.answeredCount}/{round.totalActivePlayers} respondieron
              </span>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowCardDuringPlay((v) => !v)}
                  title="Ver tu cartón 5×5"
                  className="inline-flex items-center gap-1 font-semibold text-white/60 hover:text-white transition"
                >
                  <Grid3X3 className="h-3.5 w-3.5" />
                  <span>{me.bestLineCount}/5</span>
                </button>

                {me.isHost && (
                  <button
                    type="button"
                    onClick={onEndRoundNow}
                    title="Terminar el tiempo de esta ronda ahora y revelar la canción"
                    className="inline-flex items-center gap-1 font-semibold text-white/65 hover:text-white transition"
                  >
                    <FastForward className="h-3.5 w-3.5" />
                    <span>Saltar</span>
                  </button>
                )}
              </div>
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
        {room.phase === 'reveal' && round && catMeta && round.revealedSong && (
          <div className="space-y-4">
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
                        ? '¡ACERTASTE!'
                        : myRevealAnswer.rawAnswer
                        ? 'FALLASTE'
                        : 'SIN RESPUESTA'}
                    </div>
                    <div className="mt-1 text-xs text-white/65">
                      {myRevealAnswer.isCorrect
                        ? me.canMarkThisRound && markRemainingSec > 0
                          ? `Elige una casilla ${catMeta.label}`
                          : me.hasMarkedThisRound
                          ? 'Casilla tachada'
                          : 'Tiempo de marcar finalizado'
                        : myRevealAnswer.rawAnswer
                        ? `Tu respuesta: ${formatRawAnswer(myRevealAnswer.rawAnswer)}`
                        : 'No enviaste respuesta a tiempo'}
                    </div>
                  </div>
                </div>

                {me.canMarkThisRound && markRemainingSec > 0 && (
                  <div className="shrink-0 rounded-xl bg-black/35 px-3 py-1.5 text-center ring-1 ring-emerald-400/40">
                    <span
                      className={`font-mono text-2xl font-black tabular-nums ${
                        markRemainingSec <= 3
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
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="rounded-md bg-amber-400/15 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                    {round.revealedSong.year}
                  </span>
                  <span className="text-[11px] font-semibold text-white/45">
                    {round.revealedSong.decade}s
                  </span>
                </div>
              </div>

              {round.revealedSong.audioUrl && (
                <button
                  type="button"
                  aria-label="Volver a escuchar"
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
                <span>Mi cartón ({me.bestLineCount}/5)</span>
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
                <span>Respuestas ({round.answers.length})</span>
              </button>
            </div>

            {/* Tab 1: Bingo Card */}
            {revealTab === 'board' && (
              <section className="space-y-3">
                {me.canMarkThisRound && markRemainingSec > 0 ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1 text-xs font-bold">
                      <span className="text-white">
                        Toca una casilla{' '}
                        <span style={{ color: catMeta.colorHex }}>
                          {catMeta.label}
                        </span>
                      </span>
                      <span
                        className={`font-mono ${
                          markRemainingSec <= 3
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
                          width: `${Math.min(100, (markRemainingSec / 10) * 100)}%`,
                          backgroundColor:
                            markRemainingSec <= 3
                              ? '#fbbf24'
                              : catMeta.colorHex,
                        }}
                      />
                    </div>
                  </div>
                ) : me.hasMarkedThisRound ? (
                  <p className="text-center text-xs font-medium text-emerald-300">
                    ✓ Casilla tachada en esta ronda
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
                    Como anfitrión puedes tocar el estado de una respuesta para
                    aprobarla o anularla.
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
                            title={isOnline ? 'En línea' : 'Desconectado'}
                            className={`h-2 w-2 rounded-full shrink-0 ${
                              isOnline ? 'bg-emerald-400' : 'bg-rose-500'
                            }`}
                          />
                          {p?.isHost && (
                            <Crown className="h-3 w-3 text-amber-400 shrink-0" />
                          )}
                          <span className="truncate text-sm font-semibold text-white">
                            {ans.playerName}
                          </span>
                          {!isOnline && (
                            <span className="text-[10px] font-medium text-rose-400">
                              Offline
                            </span>
                          )}
                          {p && p.bestLineCount >= 4 && (
                            <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                              4/5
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
                            Marcando…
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
                                <span>Bien</span>
                              </>
                            ) : (
                              <>
                                <X className="h-3.5 w-3.5" />
                                <span>Mal</span>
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
          <div className="space-y-5">
            <section className="rounded-3xl bg-white/[0.05] p-6 text-center ring-1 ring-amber-400/35">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-amber-400/15">
                <Trophy className="h-7 w-7 text-amber-300" />
              </div>
              <h2 className="text-3xl font-black tracking-tight text-white">
                ¡BINGO!
              </h2>
              <p className="mt-1 text-base font-bold text-amber-300">
                {winners.map((w) => w.name).join(' y ')}
              </p>
              <p className="mt-1 text-xs text-white/45">
                Línea completada en {round?.roundNumber ?? 1} rondas
              </p>
            </section>

            {winners[0] && (
              <section className="rounded-2xl bg-white/[0.035] p-3.5 ring-1 ring-white/[0.07]">
                <BingoBoard
                  card={winners[0].card}
                  difficulty={room.settings.difficulty}
                  winningLine={winners[0].winningLine}
                  winningLines={winners[0].winningLines}
                />
              </section>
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
                          {award.title}
                        </div>
                        <div className="text-[11px] text-white/50">
                          {award.playerName}
                        </div>
                      </div>
                    </div>
                    <span className="rounded-full bg-white/[0.07] px-2.5 py-1 text-[11px] font-bold text-amber-300">
                      {award.detail}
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
                      title={p.connected ? 'En línea' : 'Desconectado'}
                      className={`h-2 w-2 rounded-full shrink-0 ${
                        p.connected ? 'bg-emerald-400' : 'bg-rose-500'
                      }`}
                    />
                    <span>{p.name}</span>
                  </div>
                  <span className="text-xs text-white/50">
                    {p.markedCount} casillas · {p.correctCount} aciertos
                  </span>
                </div>
              ))}
            </section>
          </div>
        )}
        {/* In-Room Live Chat (hidden automatically in Modo salón / when disabled) */}
        {room.settings.chatEnabled && (
          <RoomChat
            messages={room.chatMessages}
            myPlayerId={me.id}
            onSend={onSendChat}
          />
        )}
      </main>

      {/* Single Primary Bottom Bar during Reveal / Finished */}
      {(room.phase === 'reveal' || room.phase === 'finished') && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.07] bg-[#0b0c14]/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-lg">
          <div className="mx-auto max-w-md">
            {room.phase === 'reveal' ? (
              me.isHost ? (
                <button
                  type="button"
                  onClick={() => {
                    audioController.unlock();
                    onNextRound();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-pink-500 px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-pink-500/25 hover:bg-pink-400 active:scale-[0.98] transition"
                >
                  <Dices className="h-5 w-5" />
                  <span>
                    {pendingMarkersCount > 0 && markRemainingSec > 0
                      ? `Siguiente ronda (${pendingMarkersCount} marcando · ${markRemainingSec}s)`
                      : 'Siguiente ronda'}
                  </span>
                </button>
              ) : (
                <div className="rounded-2xl bg-white/[0.05] py-3 text-center text-xs font-medium text-white/60">
                  {me.canMarkThisRound
                    ? 'Elige una casilla iluminada de tu cartón'
                    : 'Esperando a la siguiente ronda…'}
                </div>
              )
            ) : me.isHost ? (
              <button
                type="button"
                onClick={onResetGame}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3.5 text-base font-bold text-slate-950 active:scale-[0.98] transition"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Jugar otra partida</span>
              </button>
            ) : (
              <div className="rounded-2xl bg-white/[0.05] py-3 text-center text-xs font-medium text-white/60">
                Esperando nueva partida…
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
        onUpdateSettings={onUpdateSettings}
        onTransferHost={onTransferHost}
        onKickPlayer={onKickPlayer}
        onClose={() => setShowHostMenu(false)}
      />

      <QrModal
        open={showQrModal}
        roomCode={room.code}
        copied={copied}
        onShareLink={onShareLink}
        onClose={() => setShowQrModal(false)}
      />
    </div>
  );
};
