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
  Music,
  Play,
  QrCode,
  Share2,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CATEGORIES,
  getActiveSpecialPack,
  getCategoriesForRoom,
  isSpecialPack,
  MUSIC_PACKS,
  type AudioMode,
  type CategoryId,
  type DifficultyMode,
  type EraFilter,
  type PackId,
  type PlayerPublic,
  type ReactionEmoji,
  type RoomPublicState,
  type RoomSettings,
  type WinMode,
} from '@bingo-musical/shared';
import { BingoBoard } from './BingoBoard';
import { AboutBadge } from './AboutBadge';
import { RoomChat } from './RoomChat';
import { ReactionBar } from './ReactionBar';
import { HostMenuModal } from './HostMenuModal';
import { HowToPlayModal } from './HowToPlayModal';
import { QrModal } from './QrModal';
import { LanguagePicker } from './LanguagePicker';
import { ThemeToggle } from './ThemeToggle';
import { audioController } from '../lib/audioPlayer';
import { useI18n } from '../lib/i18n';

interface LobbyViewProps {
  room: RoomPublicState;
  me: PlayerPublic;
  muted: boolean;
  typingNames: string[];
  onToggleMute: () => void;
  onUpdateSettings: (partial: Partial<RoomSettings>) => void;
  onStartGame: () => void;
  onSendChat: (text: string) => void;
  onChatTyping: (isTyping: boolean) => void;
  onSendReaction: (emoji: ReactionEmoji) => void;
  onForceNextCategory: (categoryId: CategoryId | null) => void;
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
  typingNames,
  onToggleMute,
  onUpdateSettings,
  onStartGame,
  onSendChat,
  onChatTyping,
  onSendReaction,
  onForceNextCategory,
  onTransferHost,
  onKickPlayer,
  onLeave,
  onShareLink,
  copied,
}) => {
  const { t } = useI18n();
  const [packCounts, setPackCounts] = useState<Record<string, number>>({});
  const [showPacks, setShowPacks] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showCardPreview, setShowCardPreview] = useState(false);
  const [showHostMenu, setShowHostMenu] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const activeSpecialPack = getActiveSpecialPack(room.settings.packs);
  const [packTab, setPackTab] = useState<'standard' | 'special'>(
    activeSpecialPack ? 'special' : 'standard'
  );

  useEffect(() => {
    setPackTab(activeSpecialPack ? 'special' : 'standard');
  }, [activeSpecialPack]);

  const standardPacks = MUSIC_PACKS.filter((p) => p.kind === 'standard');
  const specialPacks = MUSIC_PACKS.filter((p) => p.kind === 'special');

  const winModeLabel =
    room.settings.winMode === 'two_lines'
      ? t.twoLines
      : room.settings.winMode === 'full_card'
      ? t.fullCard
      : t.oneLine;

  const eraLabel =
    room.settings.eraFilter === 'classic'
      ? t.before2000Short
      : room.settings.eraFilter === 'modern'
      ? t.modern2000Short
      : t.allEras;

  const roomModeLabel =
    room.settings.audioMode === 'host_only' ? t.salonShort : t.online;

  const optionsSummaryParts = [
    roomModeLabel,
    ...(room.settings.chatEnabled ? [] : [t.noChatShort]),
    winModeLabel,
    eraLabel,
    `${room.settings.roundDurationSec}s`,
  ];

  const selectedPacksSummary = MUSIC_PACKS.filter((p) =>
    room.settings.packs.includes(p.id)
  )
    .map((p) => `${p.emoji} ${t.packs[p.id]}`)
    .join(', ');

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
    // Special packs are strictly single-select and never mixed with standard packs
    if (isSpecialPack(packId)) {
      if (room.settings.packs.length === 1 && room.settings.packs[0] === packId) {
        return;
      }
      onUpdateSettings({ packs: [packId] });
      return;
    }

    // Standard packs: if coming from a special pack, switch cleanly to this standard pack
    const currentStandard = room.settings.packs.filter((p) => !isSpecialPack(p));
    if (currentStandard.length === 0) {
      onUpdateSettings({ packs: [packId] });
      return;
    }

    const exists = currentStandard.includes(packId);
    let next: PackId[];
    if (exists) {
      if (currentStandard.length <= 1) return;
      next = currentStandard.filter((p) => p !== packId);
    } else {
      next = [...currentStandard, packId];
    }
    onUpdateSettings({ packs: next });
  };

  const activeCategories = getCategoriesForRoom(
    room.settings.difficulty,
    room.settings.packs
  );
  const canNativeShare = typeof navigator !== 'undefined' && 'share' in navigator;

  return (
    <div className="min-h-dvh bg-disco pb-28">
      {/* Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#0b0c14]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
          <span className="text-sm font-bold text-white/90">{t.appName}</span>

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
              onClick={onLeave}
              aria-label={t.leaveRoom}
              title={t.leaveRoom}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.05] text-white/55 hover:text-white transition"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-5 px-4 pt-5">
        {/* Compact Room Code + Share + Players */}
        <section className="rounded-2xl bg-white/[0.045] p-4 ring-1 ring-white/[0.08]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-medium text-white/45">
                {t.roomCode}
              </div>
              <div className="font-mono text-3xl font-black tracking-[0.18em] text-white leading-tight">
                {room.code}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                aria-label={t.qrCode}
                title={t.qrCode}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.08] text-white/85 hover:bg-white/15 active:scale-95 transition"
              >
                <QrCode className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onShareLink}
                title={t.inviteTooltip}
                className="flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-950 active:scale-95 transition"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600" />
                    <span>{t.copied}</span>
                  </>
                ) : (
                  <>
                    {canNativeShare ? (
                      <Share2 className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    <span>{t.invite}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="mt-4 border-t border-white/[0.07] pt-3">
            <div className="mb-2 flex items-center justify-between text-xs text-white/50">
              <span>{t.playersCount(room.players.length)}</span>
              <span>{me.isHost ? t.youAreHost : t.waitingStart}</span>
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

        {/* Difficulty — Clean Segmented Control */}
        <section>
          <div className="mb-2 px-1">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white/55">
              {t.difficulty}
            </h2>
          </div>

          <div className="grid grid-cols-2 rounded-2xl bg-white/[0.045] p-1 ring-1 ring-white/[0.07]">
            {(
              [
                { id: 'expert' as DifficultyMode, label: t.expert, tip: t.expertTip },
                { id: 'easy' as DifficultyMode, label: t.easy, tip: t.easyTip },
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

          <div className="mt-2 flex flex-wrap gap-1.5 px-0.5">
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
                  {t.categories[catId].label}
                </span>
              );
            })}
          </div>
        </section>

        {/* Collapsible Music Packs + Collapsible Options + Utility Buttons */}
        <section className="space-y-2">
          {/* 1. Music Packs Collapsible Row (Option 1) */}
          <div className="rounded-2xl bg-white/[0.035] ring-1 ring-white/[0.07]">
            <button
              type="button"
              onClick={() => setShowPacks((v) => !v)}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-semibold text-white/80"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Music className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                <span className="truncate">
                  {t.music} ·{' '}
                  <span className="text-white/55">{selectedPacksSummary}</span>
                </span>
              </span>
              <span className="flex items-center gap-1.5 shrink-0">
                <span className="text-[11px] font-medium text-white/40">
                  {t.tracksCount(room.remainingSongsInDeck)}
                </span>
                {showPacks ? (
                  <ChevronUp className="h-4 w-4 text-white/45" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-white/45" />
                )}
              </span>
            </button>

            {showPacks && (
              <div className="space-y-3 border-t border-white/[0.07] p-3">
                {/* Standard vs Special Pack Tabs */}
                <div className="grid grid-cols-2 rounded-xl bg-white/[0.04] p-1 ring-1 ring-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => setPackTab('standard')}
                    className={`rounded-lg py-1.5 text-xs font-bold transition ${
                      packTab === 'standard'
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'text-white/60 hover:text-white'
                    }`}
                  >
                    🎵 {t.standardPacksTab}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPackTab('special')}
                    className={`rounded-lg py-1.5 text-xs font-bold transition ${
                      packTab === 'special'
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'text-white/60 hover:text-white'
                    }`}
                  >
                    ✨ {t.specialPacksTab}
                  </button>
                </div>

                {packTab === 'special' && (
                  <p className="px-0.5 text-[11px] leading-snug text-white/50">
                    {t.specialPacksHint}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {(packTab === 'standard' ? standardPacks : specialPacks).map(
                    (pack) => {
                      const selected = room.settings.packs.includes(pack.id);
                      const count = packCounts[pack.id];
                      const isSpec = pack.kind === 'special';
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          disabled={!me.isHost}
                          onClick={() => togglePack(pack.id)}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition ${
                            selected
                              ? isSpec
                                ? 'bg-pink-500/20 text-white ring-1 ring-pink-400/55'
                                : 'bg-cyan-500/15 text-white ring-1 ring-cyan-400/50'
                              : 'bg-white/[0.03] text-white/50 ring-1 ring-white/[0.05]'
                          } ${me.isHost ? 'active:scale-[0.98]' : 'cursor-default'}`}
                        >
                          <span className="text-base leading-none">{pack.emoji}</span>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-bold leading-tight">
                              {t.packs[pack.id]}
                            </div>
                            {count !== undefined && (
                              <div className="mt-0.5 text-[10px] text-white/45">
                                {t.tracksCount(count)}
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 2. Options Collapsible Row (matching exact order with summary) */}
          <div className="rounded-2xl bg-white/[0.035] ring-1 ring-white/[0.07]">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-semibold text-white/80"
            >
              <span className="flex min-w-0 items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-white/45" />
                <span className="truncate">
                  {t.options} ·{' '}
                  <span className="text-white/50">
                    {optionsSummaryParts.join(' · ')}
                  </span>
                </span>
              </span>
              {showAdvanced ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-white/45" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-white/45" />
              )}
            </button>

            {showAdvanced && (
              <div className="space-y-4 border-t border-white/[0.07] px-4 py-3.5">
                {/* 1. Modo de sala */}
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-white/50">
                    {t.roomMode}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'all' as AudioMode, label: t.online, tip: t.onlineTip },
                        {
                          id: 'host_only' as AudioMode,
                          label: t.salonMode,
                          tip: t.salonTip,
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
                    {t.roomChat}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { val: true, label: t.chatOn, tip: t.chatOnTip },
                      { val: false, label: t.chatOff, tip: t.chatOffTip },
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
                    {t.winGoal}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'one_line' as WinMode, label: t.oneLine, tip: t.oneLineTip },
                        { id: 'two_lines' as WinMode, label: t.twoLines, tip: t.twoLinesTip },
                        { id: 'full_card' as WinMode, label: t.fullCard, tip: t.fullCardTip },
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
                    {t.eraTitle}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'all' as EraFilter, label: t.allEras, tip: t.allErasTip },
                        {
                          id: 'classic' as EraFilter,
                          label: t.before2000Short,
                          tip: t.before2000Tip,
                        },
                        {
                          id: 'modern' as EraFilter,
                          label: t.modern2000Short,
                          tip: t.modern2000Tip,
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
                      {t.roundTime}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[25, 35, 45].map((sec) => {
                        const active = room.settings.roundDurationSec === sec;
                        return (
                          <button
                            key={sec}
                            type="button"
                            title={t.roundTimeTip(sec)}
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

                {/* 6. Modo automático */}
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-white/50">
                    {t.autoNextTitle}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { val: false, label: t.manualMode },
                      { val: true, label: t.autoNextShort },
                    ].map((opt) => {
                      const active = room.settings.autoNextRound === opt.val;
                      return (
                        <button
                          key={String(opt.val)}
                          type="button"
                          disabled={!me.isHost}
                          onClick={() =>
                            onUpdateSettings({ autoNextRound: opt.val })
                          }
                          className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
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
              </div>
            )}
          </div>

          {/* 3. Quick Utility Row: Card Preview + How to Play */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setShowCardPreview((v) => !v)}
              title={t.myCardTip}
              className="flex items-center justify-center gap-2 rounded-2xl bg-white/[0.035] px-3 py-3 text-xs font-semibold text-white/75 ring-1 ring-white/[0.07] hover:bg-white/[0.07] transition"
            >
              <Grid3X3 className="h-3.5 w-3.5 text-white/50" />
              <span>{showCardPreview ? t.hideCard : t.myCard}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRules(true)}
              title={t.howToPlayTip}
              className="flex items-center justify-center gap-2 rounded-2xl bg-white/[0.035] px-3 py-3 text-xs font-semibold text-white/75 ring-1 ring-white/[0.07] hover:bg-white/[0.07] transition"
            >
              <HelpCircle className="h-3.5 w-3.5 text-cyan-400" />
              <span>{t.howToPlay}</span>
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

        <ReactionBar onReact={onSendReaction} />

        {room.settings.chatEnabled && (
          <RoomChat
            messages={room.chatMessages ?? []}
            myPlayerId={me.id}
            typingNames={typingNames}
            onSend={onSendChat}
            onTyping={onChatTyping}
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
              <span>{t.startGame}</span>
            </button>
          ) : (
            <div className="rounded-2xl bg-white/[0.05] py-3 text-center text-xs font-medium text-white/60">
              {t.waitingHostStart}
            </div>
          )}
        </div>
      </div>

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
