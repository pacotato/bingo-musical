import React, { useState } from 'react';
import {
  Ban,
  Crown,
  MessageCircle,
  MessageCircleOff,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AudioMode,
  PlayerPublic,
  RoomSettings,
} from '@bingo-musical/shared';

interface HostMenuModalProps {
  open: boolean;
  settings: RoomSettings;
  players: PlayerPublic[];
  myPlayerId: string;
  onUpdateSettings: (partial: Partial<RoomSettings>) => void;
  onTransferHost: (playerId: string) => void;
  onKickPlayer: (playerId: string) => void;
  onClose: () => void;
}

export const HostMenuModal: React.FC<HostMenuModalProps> = ({
  open,
  settings,
  players,
  myPlayerId,
  onUpdateSettings,
  onTransferHost,
  onKickPlayer,
  onClose,
}) => {
  const [confirmKickId, setConfirmKickId] = useState<string | null>(null);

  if (!open) return null;

  const otherPlayers = players.filter((p) => p.id !== myPlayerId);

  const handleClose = () => {
    setConfirmKickId(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-sm rounded-3xl bg-[#131522] p-5 ring-1 ring-white/10 shadow-2xl space-y-5 max-h-[85dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Cerrar"
          className="absolute right-3.5 top-3.5 rounded-full p-1.5 text-white/40 hover:bg-white/10 hover:text-white transition"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Title */}
        <div className="flex items-center gap-2">
          <Crown className="h-5 w-5 text-amber-400" />
          <h3 className="text-base font-extrabold text-white">
            Menú de anfitrión
          </h3>
        </div>

        {/* Room Mode (Online vs Modo salón) */}
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-white/60">
            <Volume2 className="h-3.5 w-3.5" />
            <span>Modo de sala</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                {
                  id: 'all' as AudioMode,
                  title: 'Online',
                  sub: 'Audio en todos + chat',
                  tip: 'Cada jugador escucha la música en su dispositivo y el chat está activo',
                },
                {
                  id: 'host_only' as AudioMode,
                  title: 'Modo salón (todos juntos)',
                  sub: 'Solo tu audio · sin chat',
                  tip: 'Suena solo en el dispositivo del anfitrión para evitar eco y oculta el chat',
                },
              ] as const
            ).map((opt) => {
              const active = settings.audioMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.tip}
                  onClick={() => onUpdateSettings({ audioMode: opt.id })}
                  className={`rounded-2xl px-3 py-2.5 text-left transition ${
                    active
                      ? 'bg-emerald-500/20 text-white ring-1 ring-emerald-400/50'
                      : 'bg-white/[0.04] text-white/60 hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="text-xs font-bold">{opt.title}</div>
                  <div className="mt-0.5 text-[10px] text-white/50">
                    {opt.sub}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chat Toggle */}
        <div className="flex items-center justify-between rounded-2xl bg-white/[0.04] px-3.5 py-3 ring-1 ring-white/[0.06]">
          <div className="flex items-center gap-2.5">
            {settings.chatEnabled ? (
              <MessageCircle className="h-4 w-4 text-cyan-300" />
            ) : (
              <MessageCircleOff className="h-4 w-4 text-white/40" />
            )}
            <div>
              <div className="text-xs font-bold text-white">Chat de sala</div>
              <div className="text-[11px] text-white/45">
                {settings.chatEnabled ? 'Visible para todos' : 'Oculto'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ chatEnabled: !settings.chatEnabled })
            }
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
              settings.chatEnabled
                ? 'bg-white/10 text-white/80 hover:bg-white/15'
                : 'bg-cyan-500 text-slate-950'
            }`}
          >
            {settings.chatEnabled ? 'Desactivar' : 'Activar'}
          </button>
        </div>

        {/* Players Management: Transfer Host & Kick/Ban */}
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-white/60">
            <Users className="h-3.5 w-3.5" />
            <span>Jugadores ({otherPlayers.length})</span>
          </div>

          {otherPlayers.length === 0 ? (
            <p className="rounded-2xl bg-white/[0.03] py-4 text-center text-xs text-white/40">
              No hay otros jugadores en la sala todavía.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {otherPlayers.map((p) => {
                const isConfirmingKick = confirmKickId === p.id;
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-white/[0.04] px-3 py-2.5 ring-1 ring-white/[0.06]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          p.connected ? 'bg-emerald-400' : 'bg-rose-500'
                        }`}
                      />
                      <span className="truncate text-sm font-semibold text-white">
                        {p.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {p.connected && !isConfirmingKick && (
                        <button
                          type="button"
                          onClick={() => {
                            onTransferHost(p.id);
                            handleClose();
                          }}
                          title="Ceder anfitrión"
                          className="inline-flex items-center gap-1 rounded-xl bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-amber-500/25 active:scale-95 transition"
                        >
                          <Crown className="h-3.5 w-3.5" />
                          <span>Ceder</span>
                        </button>
                      )}

                      {isConfirmingKick ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onKickPlayer(p.id);
                              setConfirmKickId(null);
                            }}
                            className="rounded-xl bg-rose-500 px-2.5 py-1.5 text-[11px] font-bold text-white active:scale-95 transition"
                          >
                            Confirmar ban
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmKickId(null)}
                            className="rounded-xl bg-white/10 px-2 py-1.5 text-[11px] font-semibold text-white/70"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmKickId(p.id)}
                          aria-label={`Expulsar y banear a ${p.name}`}
                          title="Expulsar y banear"
                          className="inline-flex items-center justify-center rounded-xl bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/25 active:scale-95 transition"
                        >
                          <Ban className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
