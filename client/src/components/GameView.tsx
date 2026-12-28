import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Check,
  CheckCircle2,
  Crown,
  Dices,
  FastForward,
  LogOut,
  Music2,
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
} from '@bingo-musical/shared';
import { BingoBoard } from './BingoBoard';
import { CategoryRoulette } from './CategoryRoulette';
import { DecadeWheelPicker, YearWheelPicker } from './WheelPicker';
import { audioController } from '../lib/audioPlayer';

interface GameViewProps {
  room: RoomPublicState;
  me: PlayerPublic;
  muted: boolean;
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
  onShareLink: () => void;
  onLeave: () => void;
}

export const GameView: React.FC<GameViewProps> = ({
  room,
  me,
  muted,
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
  onShareLink,
  onLeave,
}) => {
  const round = room.currentRound;
  const catMeta = round ? CATEGORIES[round.category] : null;

  const [textAnswer, setTextAnswer] = useState('');
  const [yearAnswer, setYearAnswer] = useState(1995);
  const [decadeAnswer, setDecadeAnswer] = useState(1990);
  const [before2000Answer, setBefore2000Answer] = useState<'before' | 'after' | null>(null);
  const [submittedDisplay, setSubmittedDisplay] = useState<string | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(room.settings.roundDurationSec);
  const [showCardDuringPlay, setShowCardDuringPlay] = useState(false);

  // Reset local answer inputs on new round
  useEffect(() => {
    setTextAnswer('');
    setYearAnswer(1995);
    setDecadeAnswer(1990);
    setBefore2000Answer(null);
    setSubmittedDisplay(null);
    setShowCardDuringPlay(false);
  }, [round?.roundNumber]);

  // Countdown tick synced to server time
  useEffect(() => {
    if (room.phase !== 'playing' || !round?.playEndsAt) {
      setRemainingSec(0);
      return;
    }
    const update = () => {
      const nowServer = Date.now() + serverTimeOffsetMs;
      const msLeft = Math.max(0, round.playEndsAt! - nowServer);
      setRemainingSec(Math.ceil(msLeft / 1000));
    };
    update();
    const id = window.setInterval(update, 200);
    return () => window.clearInterval(id);
  }, [room.phase, round?.playEndsAt, serverTimeOffsetMs]);

  // Confetti celebration on BINGO!
  useEffect(() => {
    if (room.phase !== 'finished') return;
    const fire = () => {
      confetti({
        particleCount: 80,
        spread: 75,
        origin: { y: 0.6 },
        colors: ['#ec4899', '#06b6d4', '#f59e0b', '#10b981', '#8b5cf6'],
      });
    };
    fire();
    const t = window.setTimeout(fire, 600);
    return () => window.clearTimeout(t);
  }, [room.phase]);

  const progressPct = useMemo(() => {
    if (room.phase !== 'playing' || !round?.playStartedAt || !round?.playEndsAt) {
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
        label = before2000Answer === 'before' ? 'Antes del 2000' : '2000 o después';
      }
    } else if (catMeta.inputType === 'before_2000') {
      label = overrideVal === 'before' ? 'Antes del 2000' : '2000 o después';
    }

    if (!val) return;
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
      {/* Persistent Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0a0817]/90 backdrop-blur-lg">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <span className="rounded-lg bg-white/10 px-2 py-1 font-mono text-xs font-black tracking-widest text-white">
              {room.code}
            </span>
            {round && (
              <span className="text-xs font-bold text-white/70">
                Ronda {round.roundNumber}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Desmutear sonido' : 'Mutear sonido'}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                muted
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                  : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
              }`}
            >
              {muted ? (
                <>
                  <Volume2 className="h-4 w-4" />
                  <span>Desmutear</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4" />
                  <span>Mutear</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onShareLink}
              aria-label="Invitar amigos"
              className="rounded-xl border border-white/10 bg-white/5 p-2 text-white/70 hover:text-white"
            >
              <Share2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onLeave}
              aria-label="Salir"
              className="rounded-xl border border-white/10 bg-white/5 p-2 text-white/60 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-4 px-4 pt-4">
        {/* Autoplay blocked rescue banner */}
        {audioBlocked && !muted && (room.phase === 'playing' || room.phase === 'reveal') && (
          <button
            type="button"
            onClick={() => {
              audioController.unlock();
              audioController.tryPlay();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-400 bg-amber-500/20 px-4 py-3 text-sm font-extrabold text-amber-200 animate-pulse"
          >
            <Volume2 className="h-5 w-5" />
            <span>Toca aquí para activar el sonido de la canción</span>
          </button>
        )}

        {/* ==================== PHASE: SPINNING ==================== */}
        {room.phase === 'spinning' && round && (
          <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-4 shadow-2xl">
            <CategoryRoulette
              difficulty={room.settings.difficulty}
              targetCategory={round.category}
              roundNumber={round.roundNumber}
            />
          </section>
        )}

        {/* ==================== PHASE: PLAYING ==================== */}
        {room.phase === 'playing' && round && catMeta && (
          <>
            {/* Category + Timer + Equalizer Card */}
            <section
              className="rounded-3xl border p-4 shadow-xl"
              style={{
                backgroundColor: `${catMeta.colorHex}18`,
                borderColor: `${catMeta.colorHex}66`,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider text-white"
                  style={{ backgroundColor: catMeta.colorHex }}
                >
                  {catMeta.label}
                </span>

                <div className="flex items-center gap-2">
                  {/* Live Equalizer */}
                  <div className="flex h-4 items-end gap-0.5">
                    {[0, 150, 300, 100].map((delay, idx) => (
                      <span
                        key={idx}
                        className={`w-1 rounded-full ${
                          audioPlaying && !muted
                            ? 'eq-bar bg-emerald-400 h-4'
                            : 'bg-white/25 h-1.5'
                        }`}
                        style={{ animationDelay: `${delay}ms` }}
                      />
                    ))}
                  </div>
                  <span
                    className={`font-mono text-2xl font-black tabular-nums ${
                      remainingSec <= 5 ? 'text-rose-400 animate-pulse' : 'text-white'
                    }`}
                  >
                    {remainingSec}s
                  </span>
                </div>
              </div>

              {/* Countdown Bar */}
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-black/40">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${progressPct}%`,
                    backgroundColor: remainingSec <= 5 ? '#fb7185' : catMeta.colorHex,
                  }}
                />
              </div>

              <h2 className="mt-3 text-lg font-extrabold text-white">
                {catMeta.prompt}
              </h2>
              <p className="text-xs text-white/65">
                {!round.audioReady
                  ? 'Audio no disponible en este clip, ¡prueba suerte o salta!'
                  : muted
                  ? 'Estás en silencio (pulsa "Desmutear" arriba si quieres oírlo en tu móvil)'
                  : catMeta.hint}
              </p>
            </section>

            {/* Input Panel */}
            <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-4 shadow-xl">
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
                        ? 'Escribe el título de la canción...'
                        : 'Escribe el artista o grupo...'
                    }
                    autoFocus
                    className="w-full rounded-2xl border border-white/15 bg-black/45 px-4 py-3.5 text-base font-semibold text-white placeholder:text-white/30 focus:border-pink-400 focus:outline-none focus:ring-2 focus:ring-pink-500/30"
                  />
                  <button
                    type="submit"
                    disabled={!textAnswer.trim()}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-extrabold text-white shadow-lg active:scale-[0.98] disabled:opacity-40 transition"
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
                    className="flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-extrabold text-white shadow-lg active:scale-[0.98] transition"
                    style={{ backgroundColor: catMeta.colorHex }}
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    <span>
                      {me.hasAnsweredCurrentRound
                        ? `Actualizar a ${yearAnswer}`
                        : `Confirmar año ${yearAnswer}`}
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
                    className="flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-extrabold text-white shadow-lg active:scale-[0.98] transition"
                    style={{ backgroundColor: catMeta.colorHex }}
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    <span>
                      {me.hasAnsweredCurrentRound
                        ? `Actualizar a los ${decadeAnswer}s`
                        : `Confirmar década ${decadeAnswer}s`}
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
                    className={`flex flex-col items-center justify-center rounded-2xl border-2 px-3 py-6 text-center transition active:scale-95 ${
                      before2000Answer === 'before'
                        ? 'border-pink-400 bg-pink-500/30 text-white shadow-lg'
                        : 'border-white/15 bg-black/30 text-white/85'
                    }`}
                  >
                    <span className="text-2xl font-black">⏪</span>
                    <span className="mt-1 text-base font-extrabold">
                      Antes del 2000
                    </span>
                    <span className="text-[11px] text-white/60">1999 o anterior</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setBefore2000Answer('after');
                      handleSendAnswer('after');
                    }}
                    className={`flex flex-col items-center justify-center rounded-2xl border-2 px-3 py-6 text-center transition active:scale-95 ${
                      before2000Answer === 'after'
                        ? 'border-cyan-400 bg-cyan-500/30 text-white shadow-lg'
                        : 'border-white/15 bg-black/30 text-white/85'
                    }`}
                  >
                    <span className="text-2xl font-black">⏩</span>
                    <span className="mt-1 text-base font-extrabold">
                      2000 o después
                    </span>
                    <span className="text-[11px] text-white/60">2000 en adelante</span>
                  </button>
                </div>
              )}

              {/* Answer submitted feedback */}
              {me.hasAnsweredCurrentRound && (
                <div className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 px-3 py-2 text-xs font-bold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    Respuesta enviada{submittedDisplay ? `: "${submittedDisplay}"` : ''} ·
                    Puedes cambiarla antes de que acabe el tiempo
                  </span>
                </div>
              )}

              {/* Progress + GM Skip */}
              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-white/60">
                <span>
                  Han respondido{' '}
                  <strong className="text-white">
                    {round.answeredCount} / {round.totalActivePlayers}
                  </strong>
                </span>
                {me.isHost && (
                  <button
                    type="button"
                    onClick={onEndRoundNow}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-bold text-white/85 hover:bg-white/20"
                  >
                    <FastForward className="h-3.5 w-3.5" />
                    <span>Terminar ya</span>
                  </button>
                )}
              </div>
            </section>

            {/* Peek at own Bingo Card */}
            <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-3.5">
              <button
                type="button"
                onClick={() => setShowCardDuringPlay((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-bold text-white/75"
              >
                <span>🎟️ Mi cartón ({me.markedCount}/25 · Mejor línea: {me.bestLineCount}/5)</span>
                <span className="text-cyan-300">
                  {showCardDuringPlay ? 'Ocultar' : 'Ver'}
                </span>
              </button>
              {showCardDuringPlay && (
                <div className="mt-3">
                  <BingoBoard
                    card={me.card}
                    difficulty={room.settings.difficulty}
                    compact
                    showLegend={false}
                  />
                </div>
              )}
            </section>
          </>
        )}

        {/* ==================== PHASE: REVEAL ==================== */}
        {room.phase === 'reveal' && round && catMeta && round.revealedSong && (
          <>
            {/* Revealed Song Card */}
            <section className="rounded-3xl border border-white/15 bg-gradient-to-br from-white/[0.08] to-white/[0.02] p-4 shadow-2xl">
              <div className="flex items-center gap-4">
                {round.revealedSong.artworkUrl ? (
                  <img
                    src={round.revealedSong.artworkUrl}
                    alt={round.revealedSong.title}
                    className="h-20 w-20 shrink-0 rounded-2xl object-cover shadow-lg border border-white/15"
                  />
                ) : (
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-violet-600">
                    <Music2 className="h-9 w-9 text-white" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <span
                    className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase text-white"
                    style={{ backgroundColor: catMeta.colorHex }}
                  >
                    {catMeta.label}
                  </span>
                  <h2 className="mt-1 truncate text-lg font-black text-white">
                    {round.revealedSong.title}
                  </h2>
                  <p className="truncate text-sm font-semibold text-white/75">
                    {round.revealedSong.artist}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="rounded-lg bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 font-mono text-xs font-black text-amber-300">
                      {round.revealedSong.year}
                    </span>
                    <span className="rounded-lg bg-violet-500/20 border border-violet-400/40 px-2 py-0.5 font-mono text-xs font-bold text-violet-200">
                      {round.revealedSong.decade}s
                    </span>
                    {round.revealedSong.audioUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          audioController.unlock();
                          audioController.playTrack(round.revealedSong!.audioUrl!, 0);
                          audioController.replay();
                        }}
                        className="ml-auto rounded-lg bg-white/10 px-2 py-0.5 text-[11px] font-bold text-white/85 hover:bg-white/20"
                      >
                        ▶ Repetir
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Personal result pill */}
              <div className="mt-3 pt-3 border-t border-white/10 text-center text-sm font-bold">
                {myRevealAnswer?.isCorrect ? (
                  me.hasMarkedThisRound ? (
                    <span className="text-emerald-300">
                      ✅ ¡Casilla tachada! Esperando a la siguiente ronda...
                    </span>
                  ) : me.canMarkThisRound ? (
                    <span className="text-amber-300">
                      🎯 ¡ACERTASTE! Toca una casilla de tu cartón abajo
                    </span>
                  ) : (
                    <span className="text-emerald-300">
                      ✅ ¡Acertaste! (Ya tenías todas las casillas de este color completas)
                    </span>
                  )
                ) : (
                  <span className="text-rose-300">
                    ❌ Esta vez no acertaste — ¡a por la siguiente!
                  </span>
                )}
              </div>
            </section>

            {/* Player's 5x5 Bingo Card (interactive if they won this round!) */}
            <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-4 shadow-xl">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-white">
                  🎟️ Tu cartón de Bingo
                </h3>
                <span className="text-xs font-bold text-white/60">
                  Mejor línea: <strong className="text-amber-300">{me.bestLineCount}/5</strong>
                </span>
              </div>
              <BingoBoard
                card={me.card}
                difficulty={room.settings.difficulty}
                selectableCategory={me.canMarkThisRound ? round.category : null}
                winningLine={me.winningLine}
                onSelectCell={onMarkCell}
              />
            </section>

            {/* All Players Answers & GM Validation */}
            <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/70">
                  Respuestas de la ronda
                </h3>
                {me.isHost && isTextCategory && (
                  <span className="text-[10px] text-amber-300">
                    GM: puedes aprobar/anular dudas
                  </span>
                )}
              </div>

              <div className="space-y-2">
                {round.answers.map((ans) => {
                  const p = room.players.find((pl) => pl.id === ans.playerId);
                  return (
                    <div
                      key={ans.playerId}
                      className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 ${
                        ans.isCorrect
                          ? 'border-emerald-400/35 bg-emerald-500/10'
                          : 'border-white/10 bg-black/25'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {p?.isHost && (
                            <Crown className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                          )}
                          <span className="truncate text-sm font-bold text-white">
                            {ans.playerName}
                          </span>
                          {p && p.bestLineCount >= 4 && (
                            <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-black text-amber-300">
                              ¡4/5!
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-white/65">
                          {formatRawAnswer(ans.rawAnswer)}
                          {ans.gmOverridden && (
                            <span className="ml-1.5 text-[10px] text-amber-300">
                              (ajustado por GM)
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {p?.hasMarkedThisRound && (
                          <span className="text-[10px] font-bold text-emerald-300">
                            Tachó ✓
                          </span>
                        )}
                        {p?.canMarkThisRound && (
                          <span className="text-[10px] font-bold text-amber-300 animate-pulse">
                            Eligiendo...
                          </span>
                        )}

                        {me.isHost && isTextCategory && ans.rawAnswer && !p?.hasMarkedThisRound ? (
                          <button
                            type="button"
                            onClick={() => onToggleOverride(ans.playerId)}
                            className={`flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold transition active:scale-95 ${
                              ans.isCorrect
                                ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                                : 'border-rose-400/50 bg-rose-500/20 text-rose-200'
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
                            className={`flex h-7 w-7 items-center justify-center rounded-full ${
                              ans.isCorrect
                                ? 'bg-emerald-500/25 text-emerald-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {ans.isCorrect ? (
                              <Check className="h-4 w-4 stroke-[3]" />
                            ) : (
                              <X className="h-4 w-4 stroke-[3]" />
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {/* ==================== PHASE: FINISHED (BINGO!) ==================== */}
        {room.phase === 'finished' && (
          <>
            <section className="rounded-3xl border border-amber-400/50 bg-gradient-to-br from-amber-500/25 via-pink-500/20 to-violet-600/25 p-6 text-center shadow-2xl">
              <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-amber-400/25 border border-amber-300">
                <Trophy className="h-9 w-9 text-amber-300" />
              </div>
              <div className="text-xs font-black uppercase tracking-[0.25em] text-amber-300">
                ¡Tenemos ganador!
              </div>
              <h2 className="mt-1 text-4xl font-black text-white">
                🎉 ¡BINGO! 🎉
              </h2>
              <p className="mt-2 text-lg font-extrabold text-amber-200">
                {winners.map((w) => w.name).join(' & ')}
              </p>
              <p className="mt-1 text-xs text-white/70">
                Línea completada en {round?.roundNumber ?? 1} rondas
              </p>
            </section>

            {winners[0] && (
              <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-4">
                <h3 className="mb-3 text-center text-sm font-extrabold text-white">
                  Cartón ganador de {winners[0].name}
                </h3>
                <BingoBoard
                  card={winners[0].card}
                  difficulty={room.settings.difficulty}
                  winningLine={winners[0].winningLine}
                />
              </section>
            )}

            <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-4">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-white/70">
                Clasificación final
              </h3>
              <div className="space-y-2">
                {room.players.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-2 font-bold text-white">
                      <span className="font-mono text-xs text-white/45">
                        #{idx + 1}
                      </span>
                      <span>{p.name}</span>
                      {room.winnerIds.includes(p.id) && <span>🏆</span>}
                    </div>
                    <div className="text-xs font-semibold text-white/65">
                      {p.markedCount} casillas · {p.correctCount} aciertos
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      {/* Bottom Sticky GM Bar during Reveal / Finished */}
      {(room.phase === 'reveal' || room.phase === 'finished') && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#0a0817]/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
          <div className="mx-auto max-w-lg">
            {room.phase === 'reveal' ? (
              me.isHost ? (
                <button
                  type="button"
                  onClick={() => {
                    audioController.unlock();
                    onNextRound();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 via-fuchsia-500 to-violet-600 px-5 py-4 text-base font-black text-white shadow-lg shadow-pink-500/30 active:scale-[0.98] transition"
                >
                  <Dices className="h-5 w-5" />
                  <span>
                    {pendingMarkersCount > 0
                      ? `Siguiente ronda (${pendingMarkersCount} aún eligiendo casilla)`
                      : '¡Girar ruleta — Siguiente ronda!'}
                  </span>
                </button>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-white/5 py-3.5 text-center text-sm font-semibold text-white/75">
                  {me.canMarkThisRound
                    ? '👆 ¡Toca una casilla iluminada de tu cartón!'
                    : '⏳ Esperando al Game Master para la siguiente ronda...'}
                </div>
              )
            ) : me.isHost ? (
              <button
                type="button"
                onClick={onResetGame}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-4 text-base font-black text-slate-950 shadow-lg active:scale-[0.98] transition"
              >
                <RotateCcw className="h-5 w-5" />
                <span>Nueva partida (misma sala)</span>
              </button>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-white/5 py-3.5 text-center text-sm font-semibold text-white/75">
                Esperando al Game Master para jugar otra partida...
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
