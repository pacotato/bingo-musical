import React, { useState } from 'react';
import {
  REACTION_EMOJIS,
  type ReactionEmoji,
  type RoomReactionEvent,
} from '@bingo-musical/shared';
import { useI18n } from '../lib/i18n';

interface ReactionBarProps {
  onReact: (emoji: ReactionEmoji) => void;
}

export const ReactionBar: React.FC<ReactionBarProps> = ({ onReact }) => {
  const { t } = useI18n();
  const [coolingDown, setCoolingDown] = useState(false);

  const handleTap = (emoji: ReactionEmoji) => {
    if (coolingDown) return;
    onReact(emoji);
    setCoolingDown(true);
    window.setTimeout(() => setCoolingDown(false), 500);
  };

  return (
    <div
      aria-label={t.reactTooltip}
      className="flex items-center justify-between gap-1 rounded-2xl bg-white/[0.035] px-2 py-1.5 ring-1 ring-white/[0.07]"
    >
      {REACTION_EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => handleTap(emoji)}
          disabled={coolingDown}
          title={t.reactTooltip}
          aria-label={`${t.reactTooltip}: ${emoji}`}
          className="flex h-9 flex-1 items-center justify-center rounded-xl text-lg leading-none transition hover:bg-white/[0.08] active:scale-125 disabled:opacity-60"
        >
          {emoji}
        </button>
      ))}
    </div>
  );
};

interface FloatingReactionsProps {
  reactions: RoomReactionEvent[];
}

export const FloatingReactions: React.FC<FloatingReactionsProps> = ({
  reactions,
}) => {
  if (reactions.length === 0) return null;

  return (
    <div
      aria-live="off"
      className="pointer-events-none fixed bottom-24 right-3 z-40 flex flex-col items-end gap-1.5"
    >
      {reactions.map((item) => (
        <div
          key={item.id}
          className="animate-reaction-float on-color flex items-center gap-1.5 rounded-full bg-slate-900/90 px-3 py-1.5 text-xs font-bold text-white shadow-xl ring-1 ring-white/15 backdrop-blur-md"
        >
          <span className="text-base leading-none">{item.emoji}</span>
          <span className="max-w-[110px] truncate text-[11px] font-semibold text-white/90">
            {item.playerName}
          </span>
        </div>
      ))}
    </div>
  );
};
