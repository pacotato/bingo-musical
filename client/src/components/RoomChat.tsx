import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, MessageCircle } from 'lucide-react';
import type { ChatMessage } from '@bingo-musical/shared';
import { useI18n } from '../lib/i18n';

interface RoomChatProps {
  messages: ChatMessage[];
  myPlayerId: string;
  typingNames?: string[];
  onSend: (text: string) => void;
  onTyping?: (isTyping: boolean) => void;
}

export const RoomChat: React.FC<RoomChatProps> = ({
  messages,
  myPlayerId,
  typingNames = [],
  onSend,
  onTyping,
}) => {
  const { t } = useI18n();
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef(true);
  const lastTypingEmitRef = useRef<number>(0);
  const typingIdleTimerRef = useRef<number | null>(null);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 36;
  };

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (stickToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  useEffect(() => {
    return () => {
      if (typingIdleTimerRef.current) {
        window.clearTimeout(typingIdleTimerRef.current);
      }
    };
  }, []);

  const stopTypingSignal = () => {
    if (typingIdleTimerRef.current) {
      window.clearTimeout(typingIdleTimerRef.current);
      typingIdleTimerRef.current = null;
    }
    if (lastTypingEmitRef.current > 0) {
      lastTypingEmitRef.current = 0;
      onTyping?.(false);
    }
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!onTyping) return;
    if (!value.trim()) {
      stopTypingSignal();
      return;
    }
    const now = Date.now();
    if (now - lastTypingEmitRef.current > 1400) {
      lastTypingEmitRef.current = now;
      onTyping(true);
    }
    if (typingIdleTimerRef.current) {
      window.clearTimeout(typingIdleTimerRef.current);
    }
    typingIdleTimerRef.current = window.setTimeout(() => {
      stopTypingSignal();
    }, 2600);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    stickToBottomRef.current = true;
    stopTypingSignal();
    onSend(clean);
    setDraft('');
  };

  const typingText =
    typingNames.length === 1
      ? t.typingOne(typingNames[0])
      : typingNames.length > 1
      ? t.typingMany(typingNames.slice(0, 2).join(` ${t.andWord} `))
      : null;

  return (
    <section
      aria-label="Chat de la sala"
      className="rounded-2xl bg-white/[0.035] ring-1 ring-white/[0.07] overflow-hidden"
    >
      {/* Compact Header */}
      <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/50">
          <MessageCircle className="h-3.5 w-3.5" />
          <span>{t.chatHeader}</span>
        </span>
        {messages.length > 0 && (
          <span className="text-[10px] text-white/30">
            {messages.length}
          </span>
        )}
      </div>

      {/* Fixed-height Scrollable Messages Window */}
      <div
        ref={listRef}
        onScroll={handleScroll}
        className="h-48 overflow-y-auto px-3.5 py-2.5 space-y-1.5 text-xs leading-relaxed"
      >
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-white/30">
            {t.chatEmpty}
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.playerId === myPlayerId;
            if (msg.isBot) {
              return (
                <p
                  key={msg.id}
                  className="break-words rounded-xl bg-amber-500/10 px-2.5 py-1.5 text-amber-200/95 ring-1 ring-amber-400/20"
                >
                  <span className="font-bold text-amber-300">
                    {msg.playerName}:
                  </span>{' '}
                  <span>{msg.text}</span>
                </p>
              );
            }
            return (
              <p key={msg.id} className="break-words text-white/85">
                <span
                  className={`font-bold ${
                    isMine ? 'text-pink-300' : 'text-cyan-300'
                  }`}
                >
                  {msg.playerName}:
                </span>{' '}
                <span className="text-white/80">{msg.text}</span>
              </p>
            );
          })
        )}
      </div>

      {/* Live Typing Indicator */}
      {typingText && (
        <div className="px-3.5 pb-1.5 text-[11px] font-medium text-cyan-300/80 animate-pulse">
          {typingText}
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-white/[0.06] bg-black/20 p-2"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => handleDraftChange(e.target.value)}
          onBlur={stopTypingSignal}
          maxLength={200}
          placeholder={t.chatPlaceholder}
          autoComplete="off"
          className="min-w-0 flex-1 rounded-xl bg-white/[0.06] px-3 py-2 text-base sm:text-xs font-medium text-white placeholder:text-white/30 focus:bg-white/[0.09] focus:outline-none focus:ring-1 focus:ring-white/25 transition"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          aria-label={t.sendMessage}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-pink-500 text-white active:scale-95 disabled:opacity-30 transition"
        >
          <ArrowUp className="h-4 w-4 stroke-[2.75]" />
        </button>
      </form>
    </section>
  );
};
