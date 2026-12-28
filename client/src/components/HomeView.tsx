import React, { useEffect, useState } from 'react';
import { ArrowRight, Disc3, Plus, Users, Volume2 } from 'lucide-react';
import { audioController } from '../lib/audioPlayer';

interface RoomInviteSummary {
  exists: boolean;
  phase?: string;
  playerCount?: number;
  hostName?: string;
  difficulty?: string;
}

interface HomeViewProps {
  initialName: string;
  inviteRoomCode: string | null;
  error: string | null;
  loading: boolean;
  onCreateRoom: (playerName: string) => void;
  onJoinRoom: (roomCode: string, playerName: string) => void;
  onClearInvite: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  initialName,
  inviteRoomCode,
  error,
  loading,
  onCreateRoom,
  onJoinRoom,
  onClearInvite,
}) => {
  const [name, setName] = useState(initialName);
  const [joinCode, setJoinCode] = useState(inviteRoomCode ?? '');
  const [mode, setMode] = useState<'main' | 'join'>(
    inviteRoomCode ? 'join' : 'main'
  );
  const [inviteInfo, setInviteInfo] = useState<RoomInviteSummary | null>(null);

  useEffect(() => {
    if (!inviteRoomCode) {
      setInviteInfo(null);
      return;
    }
    setJoinCode(inviteRoomCode);
    setMode('join');
    fetch(`/api/rooms/${encodeURIComponent(inviteRoomCode)}`)
      .then((r) => r.json())
      .then((data: RoomInviteSummary) => setInviteInfo(data))
      .catch(() => setInviteInfo(null));
  }, [inviteRoomCode]);

  const trimmedName = name.trim();
  const canSubmitName = trimmedName.length >= 2 && !loading;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmitName) return;
    audioController.unlock();
    onCreateRoom(trimmedName);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmitName || joinCode.trim().length < 3) return;
    audioController.unlock();
    onJoinRoom(joinCode.trim().toUpperCase(), trimmedName);
  };

  return (
    <div className="min-h-dvh bg-disco flex flex-col items-center justify-center px-5 py-8">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-pink-500 via-violet-600 to-cyan-500 p-0.5 shadow-[0_0_40px_rgba(236,72,153,0.4)]">
            <div className="flex h-full w-full items-center justify-center rounded-[22px] bg-[#0a0817]/85">
              <Disc3 className="h-11 w-11 text-pink-400 animate-[spin_9s_linear_infinite]" />
            </div>
          </div>
          <h1 className="text-4xl font-black tracking-tight bg-gradient-to-r from-pink-400 via-amber-200 to-cyan-300 bg-clip-text text-transparent">
            BINGO MUSICAL
          </h1>
          <p className="mt-1.5 text-sm text-white/65">
            Escucha, adivina y haz línea antes que tus amigos
          </p>
        </div>

        {/* Invite Banner when arriving from shared link */}
        {inviteRoomCode && (
          <div className="mb-5 rounded-2xl border border-cyan-400/35 bg-cyan-500/10 p-4 text-center">
            <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              Invitación a sala
            </div>
            <div className="mt-1 font-mono text-2xl font-black tracking-widest text-white">
              {inviteRoomCode}
            </div>
            {inviteInfo && inviteInfo.exists && (
              <div className="mt-1.5 flex items-center justify-center gap-2 text-xs text-white/75">
                <Users className="h-3.5 w-3.5 text-cyan-300" />
                <span>
                  Sala de <strong>{inviteInfo.hostName}</strong> ·{' '}
                  {inviteInfo.playerCount}{' '}
                  {inviteInfo.playerCount === 1 ? 'jugador' : 'jugadores'}
                  {inviteInfo.phase && inviteInfo.phase !== 'lobby'
                    ? ' · Partida en curso (¡puedes unirte!)'
                    : ''}
                </span>
              </div>
            )}
            {inviteInfo && !inviteInfo.exists && (
              <div className="mt-1.5 text-xs text-rose-300">
                Esta sala ya no está activa o el enlace ha caducado.
              </div>
            )}
          </div>
        )}

        {/* Main Card */}
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl shadow-2xl">
          <div className="mb-5">
            <label
              htmlFor="nickname"
              className="mb-2 block text-xs font-bold uppercase tracking-wider text-white/70"
            >
              Tu apodo en la partida
            </label>
            <input
              id="nickname"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={20}
              placeholder="Ej: Paco, DJ Luna, Cracks..."
              autoComplete="nickname"
              className="w-full rounded-2xl border border-white/15 bg-black/40 px-4 py-3.5 text-base font-semibold text-white placeholder:text-white/30 focus:border-pink-400 focus:outline-none focus:ring-2 focus:ring-pink-500/30 transition"
            />
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-sm font-medium text-rose-200">
              {error}
            </div>
          )}

          {mode === 'main' ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleCreate}
                disabled={!canSubmitName}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 via-fuchsia-500 to-violet-600 px-5 py-4 text-base font-extrabold text-white shadow-lg shadow-pink-500/25 active:scale-[0.98] disabled:opacity-40 transition"
              >
                <Plus className="h-5 w-5 stroke-[2.75]" />
                <span>{loading ? 'Creando sala...' : 'Crear nueva sala'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  audioController.unlock();
                  setMode('join');
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3.5 text-base font-bold text-white/90 hover:bg-white/10 active:scale-[0.98] transition"
              >
                <Users className="h-5 w-5 text-cyan-300" />
                <span>Unirme con código de sala</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleJoin} className="space-y-4">
              {!inviteRoomCode && (
                <div>
                  <label
                    htmlFor="roomCode"
                    className="mb-2 block text-xs font-bold uppercase tracking-wider text-white/70"
                  >
                    Código de sala
                  </label>
                  <input
                    id="roomCode"
                    type="text"
                    value={joinCode}
                    onChange={(e) =>
                      setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                    }
                    maxLength={6}
                    placeholder="ABCD"
                    autoCapitalize="characters"
                    className="w-full rounded-2xl border border-white/15 bg-black/40 px-4 py-3.5 text-center font-mono text-2xl font-black tracking-[0.3em] text-white placeholder:text-white/25 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 transition"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={!canSubmitName || joinCode.trim().length < 3}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-4 text-base font-extrabold text-white shadow-lg shadow-cyan-500/25 active:scale-[0.98] disabled:opacity-40 transition"
              >
                <span>{loading ? 'Entrando...' : 'Entrar a la sala'}</span>
                <ArrowRight className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('main');
                  if (inviteRoomCode) onClearInvite();
                }}
                className="w-full py-2 text-center text-xs font-semibold text-white/55 hover:text-white/80"
              >
                {inviteRoomCode ? 'Crear mi propia sala en su lugar' : '← Volver'}
              </button>
            </form>
          )}
        </div>

        {/* Footer tip */}
        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-white/45">
          <Volume2 className="h-3.5 w-3.5" />
          <span>Sin descargas ni cuentas · Música integrada en directo</span>
        </div>
      </div>
    </div>
  );
};
