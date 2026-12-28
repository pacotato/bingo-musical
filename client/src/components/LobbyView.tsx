import React, { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Crown,
  LogOut,
  Play,
  Share2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CATEGORIES,
  MODE_CATEGORIES,
  MUSIC_PACKS,
  type AudioMode,
  type DifficultyMode,
  type PackId,
  type PlayerPublic,
  type RoomPublicState,
  type RoomSettings,
} from '@bingo-musical/shared';
import { BingoBoard } from './BingoBoard';
import { audioController } from '../lib/audioPlayer';

interface LobbyViewProps {
  room: RoomPublicState;
  me: PlayerPublic;
  muted: boolean;
  onToggleMute: () => void;
  onUpdateSettings: (partial: Partial<RoomSettings>) => void;
  onStartGame: () => void;
  onLeave: () => void;
  onShareLink: () => void;
  copied: boolean;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  room,
  me,
  muted,
  onToggleMute,
  onUpdateSettings,
  onStartGame,
  onLeave,
  onShareLink,
  copied,
}) => {
  const [packCounts, setPackCounts] = useState<Record<string, number>>({});
  const [showCardPreview, setShowCardPreview] = useState(false);

  useEffect(() => {
    fetch('/api/packs')
      .then((r) => r.json())
      .then((data: { packs?: Array<{ id: string; songCount: number }> }) => {
        const map: Record<string, number> = {};
        for (const p of data.packs ?? []) map[p.id] = p.songCount;
        setPackCounts(map);
      })
      .catch(() => {});
  }, []);

  const togglePack = (packId: PackId) => {
    if (!me.isHost) return;
    const exists = room.settings.packs.includes(packId);
    let next: PackId[];
    if (exists) {
      if (room.settings.packs.length <= 1) return; // keep at least 1 pack
      next = room.settings.packs.filter((p) => p !== packId);
    } else {
      next = [...room.settings.packs, packId];
    }
    onUpdateSettings({ packs: next });
  };

  const activeCategories = MODE_CATEGORIES[room.settings.difficulty];

  return (
    <div className="min-h-dvh bg-disco pb-28">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0a0817]/85 backdrop-blur-lg">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">🪩</span>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                Sala
              </div>
              <div className="font-mono text-base font-black tracking-widest text-white leading-none">
                {room.code}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Desmutear sonido' : 'Mutear sonido'}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95 ${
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
              onClick={onLeave}
              aria-label="Salir de la sala"
              className="rounded-xl border border-white/10 bg-white/5 p-2 text-white/65 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-5 px-4 pt-5">
        {/* Invite Card */}
        <section className="rounded-3xl border border-pink-500/25 bg-gradient-to-br from-pink-500/15 via-violet-500/10 to-cyan-500/10 p-5 text-center shadow-xl">
          <div className="text-xs font-bold uppercase tracking-widest text-white/65">
            Invita a tus amigos
          </div>
          <div className="mt-1 font-mono text-4xl font-black tracking-[0.22em] text-white">
            {room.code}
          </div>
          <p className="mt-1.5 text-xs text-white/65">
            También podrán unirse aunque la partida ya haya empezado
          </p>

          <button
            type="button"
            onClick={onShareLink}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-extrabold text-slate-950 shadow-md active:scale-[0.98] transition"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                <span>¡Enlace copiado! Pégalo en WhatsApp</span>
              </>
            ) : (
              <>
                {typeof navigator !== 'undefined' && 'share' in navigator ? (
                  <Share2 className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                <span>Compartir enlace por WhatsApp / Telegram</span>
              </>
            )}
          </button>
        </section>

        {/* Players List */}
        <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Users className="h-4 w-4 text-cyan-400" />
              <span>Jugadores ({room.players.length})</span>
            </div>
            <span className="text-xs text-white/50">
              {me.isHost ? 'Tú eres el Game Master' : 'Esperando al Game Master'}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {room.players.map((p) => (
              <div
                key={p.id}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${
                  p.id === me.id
                    ? 'border-pink-400/60 bg-pink-500/20 text-white'
                    : 'border-white/10 bg-white/5 text-white/85'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    p.connected ? 'bg-emerald-400' : 'bg-white/30'
                  }`}
                />
                {p.isHost && <Crown className="h-3.5 w-3.5 text-amber-400" />}
                <span>{p.name}</span>
                {p.id === me.id && (
                  <span className="text-[10px] text-pink-200">(tú)</span>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Settings Section */}
        <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-4 space-y-5">
          {/* Difficulty Mode */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-white/70">
                Modo de tablero
              </h2>
              {!me.isHost && (
                <span className="text-[11px] text-white/40">Configurado por GM</span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  {
                    id: 'expert' as DifficultyMode,
                    title: 'Modo Experto',
                    sub: 'Cara B · Título, Artista, Año exacto, ±3, Década',
                  },
                  {
                    id: 'easy' as DifficultyMode,
                    title: 'Modo Fácil',
                    sub: 'Cara A · Artista, <2000, ±4, ±2, Década',
                  },
                ] as const
              ).map((opt) => {
                const active = room.settings.difficulty === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!me.isHost}
                    onClick={() => onUpdateSettings({ difficulty: opt.id })}
                    className={`rounded-2xl border p-3 text-left transition ${
                      active
                        ? 'border-pink-400 bg-pink-500/20 text-white shadow-lg shadow-pink-500/15'
                        : 'border-white/10 bg-black/25 text-white/65'
                    } ${!me.isHost ? 'cursor-default' : 'active:scale-[0.98]'}`}
                  >
                    <div className="text-sm font-extrabold">{opt.title}</div>
                    <div className="mt-1 text-[11px] leading-snug text-white/65">
                      {opt.sub}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active category color pills */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {activeCategories.map((catId) => {
                const cat = CATEGORIES[catId];
                return (
                  <span
                    key={catId}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                    style={{ backgroundColor: `${cat.colorHex}44`, border: `1px solid ${cat.colorHex}` }}
                  >
                    {cat.label}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Music Packs */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-white/70">
                Packs de música ({room.remainingSongsInDeck} temas)
              </h2>
              {me.isHost && (
                <span className="text-[11px] text-white/45">
                  Puedes combinar varios
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2">
              {MUSIC_PACKS.map((pack) => {
                const selected = room.settings.packs.includes(pack.id);
                const count = packCounts[pack.id];
                return (
                  <button
                    key={pack.id}
                    type="button"
                    disabled={!me.isHost}
                    onClick={() => togglePack(pack.id)}
                    className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition ${
                      selected
                        ? 'border-cyan-400/70 bg-cyan-500/15 text-white'
                        : 'border-white/10 bg-black/25 text-white/55'
                    } ${!me.isHost ? 'cursor-default' : 'active:scale-[0.99]'}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xl">{pack.emoji}</span>
                      <div>
                        <div className="text-sm font-bold leading-tight">
                          {pack.name}
                        </div>
                        <div className="text-[11px] text-white/55">
                          {pack.description}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 pl-2">
                      {count !== undefined && (
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white/70">
                          {count}
                        </span>
                      )}
                      <div
                        className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                          selected
                            ? 'border-cyan-400 bg-cyan-400 text-slate-950'
                            : 'border-white/25'
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Audio Mode & Timer */}
          <div className="grid grid-cols-1 gap-4 pt-1">
            <div>
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-white/70">
                ¿Dónde suena la música?
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    {
                      id: 'all' as AudioMode,
                      title: 'En todos',
                      sub: 'Ideal online / cada uno decide mutear',
                    },
                    {
                      id: 'host_only' as AudioMode,
                      title: 'Solo anfitrión',
                      sub: 'Modo salón sin eco (puedes desmutear)',
                    },
                  ] as const
                ).map((opt) => {
                  const active = room.settings.audioMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!me.isHost}
                      onClick={() => onUpdateSettings({ audioMode: opt.id })}
                      className={`rounded-2xl border p-2.5 text-left transition ${
                        active
                          ? 'border-emerald-400/70 bg-emerald-500/15 text-white'
                          : 'border-white/10 bg-black/25 text-white/60'
                      }`}
                    >
                      <div className="text-xs font-extrabold">{opt.title}</div>
                      <div className="mt-0.5 text-[10px] text-white/55 leading-tight">
                        {opt.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {me.isHost && (
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white/70">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Tiempo por ronda</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[20, 25, 30].map((sec) => {
                    const active = room.settings.roundDurationSec === sec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => onUpdateSettings({ roundDurationSec: sec })}
                        className={`rounded-xl border py-2 text-xs font-extrabold transition ${
                          active
                            ? 'border-violet-400 bg-violet-500/25 text-white'
                            : 'border-white/10 bg-black/25 text-white/60'
                        }`}
                      >
                        {sec} seg
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Collapsible Preview of Own Bingo Card */}
        <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-4">
          <button
            type="button"
            onClick={() => setShowCardPreview((v) => !v)}
            className="flex w-full items-center justify-between text-sm font-bold text-white/90"
          >
            <span>🎟️ Ver tu cartón 5×5 equilibrado</span>
            <span className="text-xs text-cyan-300">
              {showCardPreview ? 'Ocultar' : 'Mostrar'}
            </span>
          </button>
          {showCardPreview && (
            <div className="mt-3">
              <p className="mb-2.5 text-xs text-white/55">
                Cada fila y columna contiene exactamente una casilla de cada color.
                Gana quien complete una <strong>fila o columna</strong> (sin diagonales).
              </p>
              <BingoBoard
                card={me.card}
                difficulty={room.settings.difficulty}
                compact
                showLegend={false}
              />
            </div>
          )}
        </section>
      </main>

      {/* Bottom Sticky Action */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#0a0817]/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
        <div className="mx-auto max-w-lg">
          {me.isHost ? (
            <button
              type="button"
              onClick={() => {
                audioController.unlock();
                onStartGame();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 via-fuchsia-500 to-violet-600 px-5 py-4 text-base font-black text-white shadow-lg shadow-pink-500/30 active:scale-[0.98] transition"
            >
              <Play className="h-5 w-5 fill-white" />
              <span>¡Empezar partida!</span>
            </button>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-white/5 py-3.5 text-center text-sm font-semibold text-white/75">
              ⏳ Esperando a que el Game Master inicie la partida...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
