import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ChatMessage,
  RoomActionResult,
  RoomNoticePayload,
  RoomPublicState,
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

  const sessionToken = useMemo(() => getSessionToken(), []);
  const activeRoomCodeRef = useRef<string | null>(null);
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

    const onRoomState = (nextState: RoomPublicState) => {
      setRoom(nextState);
      setServerTimeOffsetMs(nextState.serverTime - Date.now());
    };

    const onChatMessage = (msg: ChatMessage) => {
      setRoom((prev) => {
        if (!prev) return prev;
        if (prev.chatMessages.some((m) => m.id === msg.id)) return prev;
        const nextMessages = [...prev.chatMessages, msg].slice(-100);
        return { ...prev, chatMessages: nextMessages };
      });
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
      setError(
        payload?.reason ?? 'Has sido expulsado de la sala por el anfitrión.'
      );
      window.history.replaceState({}, '', '/');
    };

    socket.on('connect', tryReconnect);
    socket.on('room:state', onRoomState);
    socket.on('chat:message', onChatMessage);
    socket.on('room:notice', onRoomNotice);
    socket.on('room:kicked', onRoomKicked);

    if (socket.connected) {
      tryReconnect();
    }

    return () => {
      socket.off('connect', tryReconnect);
      socket.off('room:state', onRoomState);
      socket.off('chat:message', onChatMessage);
      socket.off('room:notice', onRoomNotice);
      socket.off('room:kicked', onRoomKicked);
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
          onToggleMute={handleToggleMute}
          onUpdateSettings={(partial: Partial<RoomSettings>) =>
            emitAction('room:updateSettings', partial)
          }
          onStartGame={() => emitAction('game:startRound')}
          onSendChat={(text) => emitAction('chat:send', { text })}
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
