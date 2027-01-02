import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CategoryId,
  ChatMessage,
  ChatTypingEvent,
  ReactionEmoji,
  RoomActionResult,
  RoomNoticePayload,
  RoomPublicState,
  RoomReactionEvent,
  RoomSettings,
} from '@bingo-musical/shared';
import {
  getLastRoomCode,
  getSavedPlayerName,
  getSessionToken,
  getSocket,
  saveLastRoomCode,
  savePlayerName,
} from './lib/socket';
import { audioController } from './lib/audioPlayer';
import { useI18n } from './lib/i18n';
import { HomeView } from './components/HomeView';
import { LobbyView } from './components/LobbyView';
import { GameView } from './components/GameView';
import { FloatingReactions } from './components/ReactionBar';

function parseRoomCodeFromUrl(): string | null {
  const pathMatch = window.location.pathname.match(/^\/room\/([A-Za-z0-9]{3,8})\/?$/i);
  if (pathMatch) return pathMatch[1].toUpperCase();
  const params = new URLSearchParams(window.location.search);
  const q = params.get('room');
  if (q && /^[A-Za-z0-9]{3,8}$/.test(q)) return q.toUpperCase();
  return null;
}

export const App: React.FC = () => {
  const { t } = useI18n();
  const [room, setRoom] = useState<RoomPublicState | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [inviteCode, setInviteCode] = useState<string | null>(() =>
    parseRoomCodeFromUrl()
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [muted, setMuted] = useState(false);
  const [userTouchedMute, setUserTouchedMute] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [serverTimeOffsetMs, setServerTimeOffsetMs] = useState(0);
  const [socketConnected, setSocketConnected] = useState(true);
  const [reactions, setReactions] = useState<RoomReactionEvent[]>([]);
  const [typingMap, setTypingMap] = useState<Record<string, { name: string; expiresAt: number }>>({});

  const sessionToken = useMemo(() => getSessionToken(), []);
  const activeRoomCodeRef = useRef<string | null>(null);
  const myPlayerIdRef = useRef<string | null>(null);
  myPlayerIdRef.current = myPlayerId;
  const tRef = useRef(t);
  tRef.current = t;

  const showToast = useCallback((msg: string, durationMs = 3000) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, durationMs);
  }, []);

  // Audio state listeners
  useEffect(() => {
    const unsubBlocked = audioController.onBlockedChange(setAudioBlocked);
    const unsubPlaying = audioController.onPlayingChange(setAudioPlaying);
    return () => {
      unsubBlocked();
      unsubPlaying();
    };
  }, []);

  // Socket lifecycle & auto-reconnect
  useEffect(() => {
    const socket = getSocket();

    const tryReconnect = () => {
      const targetCode =
        activeRoomCodeRef.current ?? parseRoomCodeFromUrl() ?? getLastRoomCode();
      if (!targetCode) return;

      socket.emit(
        'room:reconnect',
        { roomCode: targetCode, sessionToken },
        (res: RoomActionResult) => {
          if (res?.ok && res.state && res.playerId) {
            activeRoomCodeRef.current = res.state.code;
            setRoom(res.state);
            setMyPlayerId(res.playerId);
            setServerTimeOffsetMs(res.state.serverTime - Date.now());
            saveLastRoomCode(res.state.code);
            window.history.replaceState({}, '', `/room/${res.state.code}`);
          } else {
            // If last saved room no longer exists, clear it
            if (!parseRoomCodeFromUrl()) {
              saveLastRoomCode(null);
            }
          }
        }
      );
    };

    const onConnect = () => {
      setSocketConnected(true);
      tryReconnect();
    };

    const onDisconnect = () => {
      setSocketConnected(false);
    };

    const onConnectError = () => {
      setSocketConnected(false);
    };

    const onRoomState = (nextState: RoomPublicState) => {
      setRoom((prev) => ({
        ...nextState,
        chatMessages: nextState.chatMessages ?? prev?.chatMessages ?? [],
      }));
      setServerTimeOffsetMs(nextState.serverTime - Date.now());
    };

    const onChatMessage = (msg: ChatMessage) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const prevMsgs = prev.chatMessages ?? [];
        if (prevMsgs.some((m) => m.id === msg.id)) return prev;
        const nextMessages = [...prevMsgs, msg].slice(-100);
        return { ...prev, chatMessages: nextMessages };
      });
      setTypingMap((prev) => {
        if (!(msg.playerId in prev)) return prev;
        const next = { ...prev };
        delete next[msg.playerId];
        return next;
      });
    };

    const onChatTyping = (payload: ChatTypingEvent) => {
      if (!payload?.playerId || payload.playerId === myPlayerIdRef.current) return;
      setTypingMap((prev) => {
        const next = { ...prev };
        if (payload.isTyping) {
          next[payload.playerId] = {
            name: payload.playerName,
            expiresAt: Date.now() + 3500,
          };
        } else {
          delete next[payload.playerId];
        }
        return next;
      });
    };

    const onRoomReaction = (event: RoomReactionEvent) => {
      if (!event?.id) return;
      setReactions((prev) => [...prev.slice(-11), event]);
      window.setTimeout(() => {
        setReactions((curr) => curr.filter((r) => r.id !== event.id));
      }, 2350);
    };

    const onRoomNotice = (payload: RoomNoticePayload) => {
      const text = tRef.current.formatNotice(
        payload?.code,
        payload?.params,
        payload?.message ?? ''
      );
      if (text) {
        showToast(text, 5000);
      }
    };

    const onRoomKicked = (payload: { reason?: string }) => {
      audioController.stop();
      activeRoomCodeRef.current = null;
      saveLastRoomCode(null);
      setRoom(null);
      setMyPlayerId(null);
      setInviteCode(null);
      setReactions([]);
      setTypingMap({});
      setError(
        payload?.reason ?? 'Has sido expulsado de la sala por el anfitrión.'
      );
      window.history.replaceState({}, '', '/');
    };

    const handleForegroundResync = () => {
      if (document.visibilityState === 'hidden') return;
      if (!socket.connected) {
        socket.connect();
      } else if (activeRoomCodeRef.current) {
        tryReconnect();
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('room:state', onRoomState);
    socket.on('chat:message', onChatMessage);
    socket.on('chat:typing', onChatTyping);
    socket.on('room:reaction', onRoomReaction);
    socket.on('room:notice', onRoomNotice);
    socket.on('room:kicked', onRoomKicked);
    document.addEventListener('visibilitychange', handleForegroundResync);
    window.addEventListener('online', handleForegroundResync);

    if (socket.connected) {
      setSocketConnected(true);
      tryReconnect();
    }

    const typingCleanup = window.setInterval(() => {
      const now = Date.now();
      setTypingMap((prev) => {
        const entries = Object.entries(prev);
        if (entries.length === 0) return prev;
        let changed = false;
        const next: Record<string, { name: string; expiresAt: number }> = {};
        for (const [id, info] of entries) {
          if (info.expiresAt > now) {
            next[id] = info;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1000);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('room:state', onRoomState);
      socket.off('chat:message', onChatMessage);
      socket.off('chat:typing', onChatTyping);
      socket.off('room:reaction', onRoomReaction);
      socket.off('room:notice', onRoomNotice);
      socket.off('room:kicked', onRoomKicked);
      document.removeEventListener('visibilitychange', handleForegroundResync);
      window.removeEventListener('online', handleForegroundResync);
      window.clearInterval(typingCleanup);
    };
  }, [sessionToken, showToast]);

  const me = useMemo(
    () => room?.players.find((p) => p.id === myPlayerId) ?? null,
    [room, myPlayerId]
  );

  // Sync default mute with host_only setting unless player manually toggled
  useEffect(() => {
    if (!room || !me || userTouchedMute) return;
    const shouldMute = room.settings.audioMode === 'host_only' && !me.isHost;
    setMuted(shouldMute);
    audioController.setMuted(shouldMute);
  }, [room?.settings.audioMode, me?.isHost, userTouchedMute]);

  // Trigger audio playback, roulette music, and bingo fanfare per game phase
  const playingAudioUrl =
    room?.phase === 'playing' ? room.currentRound?.audioUrl ?? null : null;
  const playStartedAt = room?.currentRound?.playStartedAt ?? null;
  const currentRoundNumber = room?.currentRound?.roundNumber ?? 0;

  useEffect(() => {
    if (room?.phase === 'spinning') {
      audioController.stop();
      audioController.playRouletteMusic();
    } else if (room?.phase === 'playing' && playingAudioUrl) {
      const nowServer = Date.now() + serverTimeOffsetMs;
      const elapsedSec = playStartedAt ? Math.max(0, (nowServer - playStartedAt) / 1000) : 0;
      audioController.playTrack(playingAudioUrl, elapsedSec % 30, true);
    } else if (room?.phase === 'finished') {
      audioController.stop();
      audioController.playBingoFanfare();
    } else if (room?.phase === 'lobby' || !room) {
      audioController.stop();
    } else if (room?.phase === 'reveal') {
      audioController.pause();
    }
  }, [room?.phase, currentRoundNumber, playingAudioUrl, playStartedAt, serverTimeOffsetMs]);

  const handleToggleMute = useCallback(() => {
    audioController.unlock();
    setUserTouchedMute(true);
    setMuted((prev) => {
      const next = !prev;
      audioController.setMuted(next);
      return next;
    });
  }, []);

  const handleCreateRoom = useCallback(
    (playerName: string) => {
      setError(null);
      setLoading(true);
      savePlayerName(playerName);
      const socket = getSocket();

      socket.emit(
        'room:create',
        { playerName, sessionToken },
        (res: RoomActionResult) => {
          setLoading(false);
          if (!res?.ok || !res.state || !res.playerId) {
            setError(res?.error ?? 'No se pudo crear la sala.');
            return;
          }
          activeRoomCodeRef.current = res.state.code;
          setRoom(res.state);
          setMyPlayerId(res.playerId);
          setInviteCode(null);
          setUserTouchedMute(false);
          saveLastRoomCode(res.state.code);
          window.history.replaceState({}, '', `/room/${res.state.code}`);
        }
      );
    },
    [sessionToken]
  );

  const handleJoinRoom = useCallback(
    (roomCode: string, playerName: string) => {
      setError(null);
      setLoading(true);
      savePlayerName(playerName);
      const socket = getSocket();

      socket.emit(
        'room:join',
        { roomCode, playerName, sessionToken },
        (res: RoomActionResult) => {
          setLoading(false);
          if (!res?.ok || !res.state || !res.playerId) {
            setError(res?.error ?? 'No se pudo entrar en la sala.');
            return;
          }
          activeRoomCodeRef.current = res.state.code;
          setRoom(res.state);
          setMyPlayerId(res.playerId);
          setInviteCode(null);
          setUserTouchedMute(false);
          saveLastRoomCode(res.state.code);
          window.history.replaceState({}, '', `/room/${res.state.code}`);
        }
      );
    },
    [sessionToken]
  );

  const handleLeave = useCallback(() => {
    const socket = getSocket();
    socket.emit('room:leave');
    audioController.stop();
    activeRoomCodeRef.current = null;
    saveLastRoomCode(null);
    setRoom(null);
    setMyPlayerId(null);
    setInviteCode(null);
    setError(null);
    setReactions([]);
    setTypingMap({});
    window.history.replaceState({}, '', '/');
  }, []);

  const handleShareLink = useCallback(async () => {
    if (!room) return;
    const shareUrl = `${window.location.origin}/room/${room.code}`;
    const shareText = t.shareText(room.code);

    if (navigator.share) {
      try {
        await navigator.share({
          title: t.appName,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled or unsupported -> fallback to copy
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      showToast(t.copiedToast);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      showToast(shareUrl);
    }
  }, [room, showToast, t]);

  const emitAction = useCallback(
    (event: string, payload?: unknown) => {
      const socket = getSocket();
      const cb = (res: RoomActionResult) => {
        if (res && !res.ok && res.error) {
          showToast(res.error);
        }
      };
      if (payload !== undefined) {
        socket.emit(event, payload, cb);
      } else {
        socket.emit(event, cb);
      }
    },
    [showToast]
  );

  const handleSendReaction = useCallback((emoji: ReactionEmoji) => {
    const socket = getSocket();
    socket.emit('room:react', { emoji });
  }, []);

  const handleChatTyping = useCallback((isTyping: boolean) => {
    const socket = getSocket();
    socket.emit('chat:typing', { isTyping });
  }, []);

  const typingNames = useMemo(
    () => Object.values(typingMap).map((entry) => entry.name),
    [typingMap]
  );

  return (
    <>
      {!room || !me ? (
        <HomeView
          initialName={getSavedPlayerName()}
          inviteRoomCode={inviteCode}
          error={error}
          loading={loading}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onClearInvite={() => {
            setInviteCode(null);
            setError(null);
            window.history.replaceState({}, '', '/');
          }}
          onClearError={() => setError(null)}
        />
      ) : room.phase === 'lobby' ? (
        <LobbyView
          room={room}
          me={me}
          muted={muted}
          typingNames={typingNames}
          onToggleMute={handleToggleMute}
          onUpdateSettings={(partial: Partial<RoomSettings>) =>
            emitAction('room:updateSettings', partial)
          }
          onStartGame={() => emitAction('game:startRound')}
          onSendChat={(text) => emitAction('chat:send', { text })}
          onChatTyping={handleChatTyping}
          onSendReaction={handleSendReaction}
          onForceNextCategory={(categoryId: CategoryId | null) =>
            emitAction('room:forceNextCategory', { categoryId })
          }
          onTransferHost={(targetPlayerId) =>
            emitAction('room:transferHost', { targetPlayerId })
          }
          onKickPlayer={(targetPlayerId) =>
            emitAction('room:kickPlayer', { targetPlayerId })
          }
          onLeave={handleLeave}
          onShareLink={handleShareLink}
          copied={copied}
        />
      ) : (
        <GameView
          room={room}
          me={me}
          muted={muted}
          copied={copied}
          audioBlocked={audioBlocked}
          audioPlaying={audioPlaying}
          serverTimeOffsetMs={serverTimeOffsetMs}
          typingNames={typingNames}
          onToggleMute={handleToggleMute}
          onSubmitAnswer={(answer) => emitAction('game:submitAnswer', { answer })}
          onEndRoundNow={() => emitAction('game:endRoundNow')}
          onToggleOverride={(playerId) =>
            emitAction('game:toggleOverride', { playerId })
          }
          onMarkCell={(row, col) => emitAction('game:markCell', { row, col })}
          onNextRound={() => emitAction('game:startRound')}
          onResetGame={() => emitAction('game:reset')}
          onSendChat={(text) => emitAction('chat:send', { text })}
          onChatTyping={handleChatTyping}
          onSendReaction={handleSendReaction}
          onForceNextCategory={(categoryId: CategoryId | null) =>
            emitAction('room:forceNextCategory', { categoryId })
          }
          onUpdateSettings={(partial: Partial<RoomSettings>) =>
            emitAction('room:updateSettings', partial)
          }
          onTransferHost={(targetPlayerId) =>
            emitAction('room:transferHost', { targetPlayerId })
          }
          onKickPlayer={(targetPlayerId) =>
            emitAction('room:kickPlayer', { targetPlayerId })
          }
          onShareLink={handleShareLink}
          onLeave={handleLeave}
        />
      )}

      {/* Live Floating Emoji Reactions */}
      {room && <FloatingReactions reactions={reactions} />}

      {/* Discreet Reconnecting Indicator */}
      {room && !socketConnected && (
        <div className="on-color fixed left-1/2 top-14 z-50 -translate-x-1/2 flex items-center gap-2 rounded-full bg-amber-500/95 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-lg backdrop-blur-md animate-pulse">
          <span className="h-2 w-2 rounded-full bg-slate-950" />
          <span>{t.reconnecting}</span>
        </div>
      )}

      {/* Floating Toast */}
      {toast && (
        <div className="fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-full border border-white/15 bg-slate-900/95 px-4 py-2 text-xs font-bold text-white shadow-2xl backdrop-blur-md">
          {toast}
        </div>
      )}
    </>
  );
};

export default App;
