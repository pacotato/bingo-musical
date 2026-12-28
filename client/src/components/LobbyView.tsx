import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  Grid3X3,
  HelpCircle,
  LogOut,
  Play,
  QrCode,
  Share2,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CATEGORIES,
  MODE_CATEGORIES,
  MUSIC_PACKS,
  type AudioMode,
  type DifficultyMode,
  type EraFilter,
  type PackId,
  type PlayerPublic,
  type RoomPublicState,
  type RoomSettings,
  type WinMode,
} from '@bingo-musical/shared';
import { BingoBoard } from './BingoBoard';
import { AboutBadge } from './AboutBadge';
import { RoomChat } from './RoomChat';
import { HostMenuModal } from './HostMenuModal';
import { HowToPlayModal } from './HowToPlayModal';
import { QrModal } from './QrModal';
import { audioController } from '../lib/audioPlayer';

interface LobbyViewProps {
  room: RoomPublicState;
  me: PlayerPublic;
  muted: boolean;
  onToggleMute: () => void;
  onUpdateSettings: (partial: Partial<RoomSettings>) => void;
  onStartGame: () => void;
  onSendChat: (text: string) => void;
  onTransferHost: (targetPlayerId: string) => void;
  onKickPlayer: (targetPlayerId: string) => void;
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
  onSendChat,
  onTransferHost,
  onKickPlayer,
  onLeave,
  onShareLink,
  copied,
}) => {
  const [packCounts, setPackCounts] = useState<Record<string, number>>({});
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showCardPreview, setShowCardPreview] = useState(false);
  const [showHostMenu, setShowHostMenu] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const winModeLabel =
    room.settings.winMode === 'two_lines'
      ? '2 líneas'
      : room.settings.winMode === 'full_card'
      ? 'Cartón lleno'
      : '1 línea';

  const eraLabel =
    room.settings.eraFilter === 'classic'
      ? 'Antes 2000'
      : room.settings.eraFilter === 'modern'
      ? '2000 – hoy'
      : 'Todas las épocas';

  const roomModeLabel =
    room.settings.audioMode === 'host_only' ? 'Modo salón' : 'Online';

  const optionsSummaryParts = [
    roomModeLabel,
    ...(room.settings.chatEnabled ? [] : ['Sin chat']),
    winModeLabel,
    eraLabel,
    `${room.settings.roundDurationSec}s`,
  ];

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
      if (room.settings.packs.length <= 1) return;
      next = room.settings.packs.filter((p) => p !== packId);
    } else {
      next = [...room.settings.packs, packId];
    }
    onUpdateSettings({ packs: next });
  };

  const activeCategories = MODE_CATEGORIES[room.settings.difficulty];
  const canNativeShare = typeof navigator !== 'undefined' && 'share' in navigator;

  return (
    <div className="min-h-dvh bg-disco pb-28">
      {/* Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#0b0c14]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
          <span className="text-sm font-bold text-white/90">Bingo Musical</span>

          <div className="flex items-center gap-2">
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
              onClick={onLeave}
              aria-label="Salir de la sala"
              title="Salir de la sala"
              className="rounded-xl bg-white/[0.05] p-2 text-white/55 hover:text-white transition"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-6 px-4 pt-5">
        {/* Compact Room Code + Share + Players */}
        <section className="rounded-2xl bg-white/[0.045] p-4 ring-1 ring-white/[0.08]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-medium text-white/45">
                Código de sala
              </div>
              <div className="font-mono text-3xl font-black tracking-[0.18em] text-white leading-tight">
                {room.code}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                aria-label="Mostrar código QR"
                title="Código QR"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.08] text-white/85 hover:bg-white/15 active:scale-95 transition"
              >
                <QrCode className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onShareLink}
                title="Compartir o copiar el enlace de invitación"
                className="flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-950 active:scale-95 transition"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    {canNativeShare ? (
                      <Share2 className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    <span>Invitar</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="mt-4 border-t border-white/[0.07] pt-3">
            <div className="mb-2 flex items-center justify-between text-xs text-white/50">
              <span>Jugadores ({room.players.length})</span>
              <span>{me.isHost ? 'Eres el anfitrión' : 'Esperando inicio'}</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {room.players.map((p) => (
                <span
                  key={p.id}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    p.id === me.id
                      ? 'bg-pink-500/20 text-white ring-1 ring-pink-400/40'
                      : 'bg-white/[0.06] text-white/80'
                  }`}
                >
                  <span
                    title={p.connected ? 'En línea' : 'Desconectado'}
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      p.connected ? 'bg-emerald-400' : 'bg-rose-500'
                    }`}
                  />
                  {p.isHost && <Crown className="h-3 w-3 text-amber-400" />}
                  <span>{p.name}</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Music Packs — Compact Scannable Grid */}
        <section>
          <div className="mb-2.5 flex items-baseline justify-between px-1">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white/55">
              Música
            </h2>
            <span className="text-xs text-white/40">
              {room.remainingSongsInDeck} temas
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {MUSIC_PACKS.map((pack) => {
              const selected = room.settings.packs.includes(pack.id);
              const count = packCounts[pack.id];
              return (
                <button
                  key={pack.id}
                  type="button"
                  disabled={!me.isHost}
                  onClick={() => togglePack(pack.id)}
                  className={`flex items-center gap-2.5 rounded-2xl px-3 py-3 text-left transition ${
                    selected
                      ? 'bg-cyan-500/15 text-white ring-1 ring-cyan-400/50'
                      : 'bg-white/[0.035] text-white/50 ring-1 ring-white/[0.06]'
                  } ${me.isHost ? 'active:scale-[0.98]' : 'cursor-default'}`}
                >
                  <span className="text-lg leading-none">{pack.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold leading-tight">
                      {pack.name}
                    </div>
                    {count !== undefined && (
                      <div className="mt-0.5 text-[10px] text-white/45">
                        {count} temas
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Difficulty — Clean Segmented Control */}
        <section>
          <div className="mb-2.5 px-1">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white/55">
              Dificultad
            </h2>
          </div>

          <div className="grid grid-cols-2 rounded-2xl bg-white/[0.045] p-1 ring-1 ring-white/[0.07]">
            {(
              [
                {
                  id: 'expert' as DifficultyMode,
                  label: 'Experto',
                  tip: 'Título, Artista, Año exacto, Año ±3 y Década',
                },
                {
                  id: 'easy' as DifficultyMode,
                  label: 'Fácil',
                  tip: 'Artista, ¿Antes del 2000?, Año ±4, Año ±2 y Década',
                },
              ] as const
            ).map((opt) => {
              const active = room.settings.difficulty === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!me.isHost}
                  title={opt.tip}
                  onClick={() => onUpdateSettings({ difficulty: opt.id })}
                  className={`rounded-xl py-2.5 text-sm font-bold transition ${
                    active
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-white/60 hover:text-white/85'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5 px-0.5">
            {activeCategories.map((catId) => {
              const cat = CATEGORIES[catId];
              return (
                <span
                  key={catId}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-white/75"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: cat.colorHex }}
                  />
                  {cat.label}
                </span>
              );
            })}
          </div>
        </section>

        {/* Secondary Collapsible Controls (Audio Mode, Timer, Card Preview) */}
        <section className="space-y-2">
          <div className="rounded-2xl bg-white/[0.035] ring-1 ring-white/[0.07]">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-white/75"
            >
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5 text-white/45" />
                <span>
                  Opciones ·{' '}
                  <span className="text-white/50">
                    {optionsSummaryParts.join(' · ')}
                  </span>
                </span>
              </span>
              {showAdvanced ? (
                <ChevronUp className="h-4 w-4 text-white/45" />
              ) : (
                <ChevronDown className="h-4 w-4 text-white/45" />
              )}
            </button>

            {showAdvanced && (
              <div className="space-y-4 border-t border-white/[0.07] px-4 py-3.5">
                {/* 1. Modo de sala */}
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-white/50">
                    Modo de sala
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        {
                          id: 'all' as AudioMode,
                          label: 'Online',
                          tip: 'La música suena en todos los dispositivos y el chat está activo',
                        },
                        {
                          id: 'host_only' as AudioMode,
                          label: 'Modo salón (todos juntos)',
                          tip: 'La música suena solo en el dispositivo del anfitrión para evitar eco y oculta el chat',
                        },
                      ] as const
                    ).map((opt) => {
                      const active = room.settings.audioMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!me.isHost}
                          title={opt.tip}
                          onClick={() => onUpdateSettings({ audioMode: opt.id })}
                          className={`rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                            active
                              ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40'
                              : 'bg-white/[0.04] text-white/55'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Chat de la sala */}
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-white/50">
                    Chat de la sala
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      {
                        val: true,
                        label: 'Chat activado',
                        tip: 'Los jugadores pueden enviarse mensajes en directo',
                      },
                      {
                        val: false,
                        label: 'Chat desactivado',
                        tip: 'Oculta el chat para dejar la pantalla más limpia',
                      },
                    ].map((opt) => {
                      const active = room.settings.chatEnabled === opt.val;
                      return (
                        <button
                          key={String(opt.val)}
                          type="button"
                          disabled={!me.isHost}
                          title={opt.tip}
                          onClick={() =>
                            onUpdateSettings({ chatEnabled: opt.val })
                          }
                          className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                            active
                              ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40'
                              : 'bg-white/[0.04] text-white/55'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Objetivo para ganar */}
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-white/50">
                    Objetivo para ganar
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        {
                          id: 'one_line' as WinMode,
                          label: '1 línea',
                          tip: 'Gana quien complete 1 fila horizontal o 1 columna vertical',
                        },
                        {
                          id: 'two_lines' as WinMode,
                          label: '2 líneas',
                          tip: 'Gana quien complete 2 filas o columnas (sin diagonales)',
                        },
                        {
                          id: 'full_card' as WinMode,
                          label: 'Cartón lleno',
                          tip: 'Partida larga: gana quien tache las 25 casillas',
                        },
                      ] as const
                    ).map((opt) => {
                      const active = room.settings.winMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!me.isHost}
                          title={opt.tip}
                          onClick={() => onUpdateSettings({ winMode: opt.id })}
                          className={`rounded-xl px-2 py-2 text-xs font-semibold transition ${
                            active
                              ? 'bg-pink-500/25 text-white ring-1 ring-pink-400/50'
                              : 'bg-white/[0.04] text-white/55'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Época musical */}
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-white/50">
                    Época musical
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        {
                          id: 'all' as EraFilter,
                          label: 'Todas las épocas',
                          tip: 'Incluye canciones de todas las décadas',
                        },
                        {
                          id: 'classic' as EraFilter,
                          label: 'Antes 2000',
                          tip: 'Solo canciones publicadas hasta 1999',
                        },
                        {
                          id: 'modern' as EraFilter,
                          label: '2000 – hoy',
                          tip: 'Solo canciones publicadas desde el año 2000 en adelante',
                        },
                      ] as const
                    ).map((opt) => {
                      const active = room.settings.eraFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!me.isHost}
                          title={opt.tip}
                          onClick={() => onUpdateSettings({ eraFilter: opt.id })}
                          className={`rounded-xl px-2 py-2 text-xs font-semibold transition ${
                            active
                              ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/45'
                              : 'bg-white/[0.04] text-white/55'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 5. Tiempo por ronda */}
                {me.isHost && (
                  <div>
                    <div className="mb-1.5 text-[11px] font-medium text-white/50">
                      Tiempo por ronda
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[20, 25, 30].map((sec) => {
                        const active = room.settings.roundDurationSec === sec;
                        return (
                          <button
                            key={sec}
                            type="button"
                            title={`Cada ronda durará ${sec} segundos para responder`}
                            onClick={() =>
                              onUpdateSettings({ roundDurationSec: sec })
                            }
                            className={`rounded-xl py-2 text-xs font-bold transition ${
                              active
                                ? 'bg-violet-500/25 text-white ring-1 ring-violet-400/50'
                                : 'bg-white/[0.04] text-white/55'
                            }`}
                          >
                            {sec}s
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Quick Utility Row: Card Preview + How to Play (visible to ALL players) */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setShowCardPreview((v) => !v)}
              title="Ver la distribución de categorías de tu cartón 5×5"
              className="flex items-center justify-center gap-2 rounded-2xl bg-white/[0.035] px-3 py-3 text-xs font-semibold text-white/75 ring-1 ring-white/[0.07] hover:bg-white/[0.07] transition"
            >
              <Grid3X3 className="h-3.5 w-3.5 text-white/50" />
              <span>{showCardPreview ? 'Ocultar cartón' : 'Mi cartón 5×5'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRules(true)}
              title="Leer un resumen rápido de las reglas del juego"
              className="flex items-center justify-center gap-2 rounded-2xl bg-white/[0.035] px-3 py-3 text-xs font-semibold text-white/75 ring-1 ring-white/[0.07] hover:bg-white/[0.07] transition"
            >
              <HelpCircle className="h-3.5 w-3.5 text-cyan-400" />
              <span>Cómo se juega</span>
            </button>
          </div>

          {showCardPreview && (
            <div className="rounded-2xl bg-white/[0.035] p-3.5 ring-1 ring-white/[0.07]">
              <BingoBoard
                card={me.card}
                difficulty={room.settings.difficulty}
                compact
              />
            </div>
          )}
        </section>

        {room.settings.chatEnabled && (
          <RoomChat
            messages={room.chatMessages}
            myPlayerId={me.id}
            onSend={onSendChat}
          />
        )}

        <AboutBadge />
      </main>

      {/* Single Primary Bottom CTA */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.07] bg-[#0b0c14]/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-lg">
        <div className="mx-auto max-w-md">
          {me.isHost ? (
            <button
              type="button"
              onClick={() => {
                audioController.unlock();
                onStartGame();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-pink-500 px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-pink-500/25 hover:bg-pink-400 active:scale-[0.98] transition"
            >
              <Play className="h-4 w-4 fill-white" />
              <span>Empezar partida</span>
            </button>
          ) : (
            <div className="rounded-2xl bg-white/[0.05] py-3 text-center text-xs font-medium text-white/60">
              Esperando a que el anfitrión inicie la partida…
            </div>
          )}
        </div>
      </div>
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

      <HowToPlayModal open={showRules} onClose={() => setShowRules(false)} />
    </div>
  );
};
