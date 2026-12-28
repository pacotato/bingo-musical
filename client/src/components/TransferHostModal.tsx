import React from 'react';
import { Crown, X } from 'lucide-react';
import type { PlayerPublic } from '@bingo-musical/shared';

interface TransferHostModalProps {
  open: boolean;
  players: PlayerPublic[];
  myPlayerId: string;
  onSelectPlayer: (playerId: string) => void;
  onClose: () => void;
}

export const TransferHostModal: React.FC<TransferHostModalProps> = ({
  open,
  players,
  myPlayerId,
  onSelectPlayer,
  onClose,
}) => {
  if (!open) return null;

  const candidates = players.filter((p) => p.id !== myPlayerId && p.connected);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-5 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xs rounded-3xl bg-[#131522] p-5 ring-1 ring-white/10 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute right-3.5 top-3.5 rounded-full p-1.5 text-white/40 hover:bg-white/10 hover:text-white transition"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-3 flex items-center gap-2">
          <Crown className="h-5 w-5 text-amber-400" />
          <h3 className="text-base font-extrabold text-white">
            Ceder anfitrión
          </h3>
        </div>
        <p className="mb-4 text-xs text-white/55">
          Elige quién pasará a controlar las rondas de la sala:
        </p>

        {candidates.length === 0 ? (
          <p className="py-4 text-center text-xs text-white/45">
            No hay otros jugadores conectados ahora mismo.
          </p>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {candidates.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onSelectPlayer(p.id);
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-2xl bg-white/[0.05] px-3.5 py-3 text-left text-sm font-semibold text-white hover:bg-white/10 active:scale-[0.98] transition"
              >
                <span className="flex items-center gap-2 truncate">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
                  <span className="truncate">{p.name}</span>
                </span>
                <span className="text-xs font-bold text-amber-300 shrink-0">
                  Elegir
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
