import React, { useEffect, useState } from 'react';
import { ArrowRight, Disc3, HelpCircle, Plus, Users, WifiOff } from 'lucide-react';
import { audioController } from '../lib/audioPlayer';
import { useI18n } from '../lib/i18n';
import { AboutBadge } from './AboutBadge';
import { HowToPlayModal } from './HowToPlayModal';
import { LanguagePicker } from './LanguagePicker';
import { OfflineModal } from './OfflineModal';
import { ThemeToggle } from './ThemeToggle';

interface RoomInviteSummary {
  exists: boolean;
  phase?: string;
  playerCount?: number;
  hostName?: string;
}

interface HomeViewProps {
  initialName: string;
  inviteRoomCode: string | null;
  error: string | null;
  loading: boolean;
  onCreateRoom: (playerName: string) => void;
  onJoinRoom: (roomCode: string, playerName: string) => void;
  onClearInvite: () => void;
  onClearError: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  initialName,
  inviteRoomCode,
  error,
  loading,
  onCreateRoom,
  onJoinRoom,
  onClearInvite,
  onClearError,
}) => {
  const { t } = useI18n();
  const [name, setName] = useState(initialName);
  const [joinCode, setJoinCode] = useState(inviteRoomCode ?? '');
  const [mode, setMode] = useState<'main' | 'join'>(
    inviteRoomCode ? 'join' : 'main'
  );
  const [inviteInfo, setInviteInfo] = useState<RoomInviteSummary | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showOffline, setShowOffline] = useState(false);

  useEffect(() => {
    if (!inviteRoomCode) {
      setInviteInfo(null);
      return;
    }
    setJoinCode(inviteRoomCode);
    setMode('join');
    fetch(`/api/rooms/${encodeURIComponent(inviteRoomCode)}`)
      .then((r) => r.json())
      .then((data: RoomInviteSummary) => {
        setInviteInfo(data);
        if (!data.exists) {
          setJoinCode('');
        }
      })
      .catch(() => setInviteInfo(null));
  }, [inviteRoomCode]);

  const inviteExpired = Boolean(
    inviteRoomCode && inviteInfo && !inviteInfo.exists
  );
  const showCodeInput = !inviteRoomCode || inviteExpired || Boolean(error);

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
    <div className="relative min-h-dvh bg-disco flex flex-col items-center justify-center px-5 py-10">
      {/* Discreet Theme + Language Controls (top-right) */}
      <div className="fixed right-4 top-4 z-30 flex items-center gap-1.5">
        <ThemeToggle />
        <LanguagePicker />
      </div>

      <div className="w-full max-w-sm">
        {/* Clean Minimal Brand */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.06] ring-1 ring-white/10">
            <Disc3 className="h-7 w-7 text-pink-400" />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-white">
            {t.appName}
          </h1>
          <p className="mt-1 text-sm text-white/50">{t.tagline}</p>
        </div>

        {/* Invite Summary (only when joining via link) */}
        {inviteRoomCode && (
          <div className="mb-5 rounded-2xl bg-white/[0.06] px-4 py-3 text-center ring-1 ring-white/10">
            <div className="flex items-center justify-center gap-2">
              <span className="text-xs text-white/55">{t.roomLabel}</span>
              <span className="font-mono text-base font-black tracking-widest text-white">
                {inviteRoomCode}
              </span>
            </div>
            {inviteInfo?.exists && (
              <div className="mt-1 flex items-center justify-center gap-1.5 text-xs text-white/60">
                <Users className="h-3.5 w-3.5 text-cyan-400" />
                <span>
                  {t.fromHost(inviteInfo.hostName ?? '')} ·{' '}
                  {inviteInfo.playerCount}{' '}
                  {inviteInfo.playerCount === 1
                    ? t.playerSingular
                    : t.playerPlural}
                  {inviteInfo.phase && inviteInfo.phase !== 'lobby'
                    ? ` · ${t.inProgress}`
                    : ''}
                </span>
              </div>
            )}
            {inviteExpired && (
              <p className="mt-1 text-xs text-rose-300">{t.roomInactive}</p>
            )}
          </div>
        )}

        {/* Primary Form */}
        <div className="space-y-4">
          <div>
            <label
              htmlFor="nickname"
              className="mb-1.5 block text-xs font-medium text-white/60"
            >
              {t.yourNickname}
            </label>
            <input
              id="nickname"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={20}
              placeholder={t.nicknamePlaceholder}
              autoComplete="nickname"
              className="w-full rounded-2xl bg-white/[0.06] px-4 py-3.5 text-base font-semibold text-white ring-1 ring-white/10 placeholder:text-white/25 focus:bg-white/[0.08] focus:ring-2 focus:ring-pink-400 focus:outline-none transition"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-200 ring-1 ring-rose-500/30">
              {error}
            </div>
          )}

          {mode === 'main' ? (
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleCreate}
                disabled={!canSubmitName}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-pink-500 px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-pink-500/20 hover:bg-pink-400 active:scale-[0.98] disabled:opacity-35 transition"
              >
                <Plus className="h-5 w-5 stroke-[2.5]" />
                <span>{loading ? t.creating : t.createRoom}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  audioController.unlock();
                  setMode('join');
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white/[0.05] px-5 py-3.5 text-sm font-semibold text-white/80 hover:bg-white/[0.09] active:scale-[0.98] transition"
              >
                <span>{t.joinWithCode}</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleJoin} className="space-y-3 pt-1">
              {showCodeInput && (
                <div>
                  <label
                    htmlFor="roomCode"
                    className="mb-1.5 block text-xs font-medium text-white/60"
                  >
                    {inviteExpired ? t.newRoomCodeLabel : t.roomCodeLabel}
                  </label>
                  <input
                    id="roomCode"
                    type="text"
                    value={joinCode}
                    onChange={(e) => {
                      const cleaned = e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, '');
                      setJoinCode(cleaned);
                      if (error) onClearError();
                    }}
                    maxLength={6}
                    placeholder="ABCD"
                    autoCapitalize="characters"
                    className="w-full rounded-2xl bg-white/[0.06] px-4 py-3 text-center font-mono text-2xl font-black tracking-[0.28em] text-white ring-1 ring-white/10 placeholder:text-white/20 focus:ring-2 focus:ring-cyan-400 focus:outline-none transition"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={!canSubmitName || joinCode.trim().length < 3}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-cyan-500 px-5 py-3.5 text-base font-bold text-slate-950 shadow-lg shadow-cyan-500/20 hover:bg-cyan-400 active:scale-[0.98] disabled:opacity-35 transition"
              >
                <span>{loading ? t.entering : t.enterRoom}</span>
                <ArrowRight className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('main');
                  if (inviteRoomCode) onClearInvite();
                }}
                className="w-full py-2 text-center text-xs font-medium text-white/45 hover:text-white/75 transition"
              >
                {inviteRoomCode ? t.createOwnRoom : t.back}
              </button>
            </form>
          )}
        </div>

        <div className="mt-6 flex flex-col items-center gap-1">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowRules(true)}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-white/55 hover:text-white transition"
            >
              <HelpCircle className="h-3.5 w-3.5 text-cyan-400" />
              <span>{t.howToPlay}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowOffline(true)}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-amber-300/80 hover:text-amber-200 transition"
            >
              <WifiOff className="h-3.5 w-3.5" />
              <span>Offline</span>
            </button>
          </div>
          <AboutBadge />
        </div>
      </div>

      <HowToPlayModal open={showRules} onClose={() => setShowRules(false)} />
      <OfflineModal open={showOffline} onClose={() => setShowOffline(false)} />
    </div>
  );
};
