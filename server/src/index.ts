import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import {
  MUSIC_PACKS,
  type CreateRoomPayload,
  type JoinRoomPayload,
  type RoomActionResult,
  type RoomSettings,
} from '@bingo-musical/shared';
import { SONG_BY_ID, SONGS } from './data/songs.js';
import { clearMediaCacheEntry, resolveSongMedia } from './services/musicResolver.js';
import { RoomManager } from './game/RoomManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3001);

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const roomManager = new RoomManager(io);

// --- REST Endpoints ---

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, songsCount: SONGS.length, timestamp: Date.now() });
});

app.get('/api/packs', (_req, res) => {
  const packsWithCounts = MUSIC_PACKS.map((pack) => ({
    ...pack,
    songCount: SONGS.filter((s) => s.packs.includes(pack.id)).length,
  }));
  res.json({ packs: packsWithCounts, totalUniqueSongs: SONGS.length });
});

app.get('/api/rooms/:code', (req, res) => {
  const summary = roomManager.getRoomSummary(req.params.code);
  res.json(summary);
});

/**
 * Seamless audio proxy with HTTP Range support (essential for iOS Safari & mobile browsers).
 * Keeps audio source completely integrated and avoids CORS / expiring token issues on clients.
 */
app.get('/api/audio/:songId', async (req, res) => {
  const song = SONG_BY_ID.get(req.params.songId);
  if (!song) {
    res.status(404).json({ error: 'Canción no encontrada' });
    return;
  }

  let media = await resolveSongMedia(song);
  if (!media) {
    res.status(404).json({ error: 'Audio no disponible para esta canción' });
    return;
  }

  const fetchUpstream = async (previewUrl: string) => {
    const headers: Record<string, string> = {
      'User-Agent': 'BingoMusical/1.0',
    };
    if (req.headers.range) {
      headers.Range = req.headers.range;
    }
    return fetch(previewUrl, { headers, signal: AbortSignal.timeout(10000) });
  };

  try {
    let upstream = await fetchUpstream(media.previewUrl);

    // If a cached signed URL expired, refresh once
    if (!upstream.ok && upstream.status !== 206) {
      clearMediaCacheEntry(song.id);
      media = await resolveSongMedia(song);
      if (!media) {
        res.status(502).json({ error: 'No se pudo cargar el audio' });
        return;
      }
      upstream = await fetchUpstream(media.previewUrl);
    }

    if (!upstream.ok && upstream.status !== 206) {
      res.status(502).json({ error: 'Error al descargar el clip de audio' });
      return;
    }

    res.status(upstream.status);
    res.setHeader(
      'Content-Type',
      upstream.headers.get('content-type') || media.contentType
    );
    const contentLength = upstream.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);
    const contentRange = upstream.headers.get('content-range');
    if (contentRange) res.setHeader('Content-Range', contentRange);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=300');

    const arrayBuffer = await upstream.arrayBuffer();
    res.end(Buffer.from(arrayBuffer));
  } catch (err) {
    console.error('[audio proxy error]', song.id, err);
    if (!res.headersSent) {
      res.status(502).json({ error: 'Error reproduciendo el audio' });
    }
  }
});

// --- Socket.IO Events ---

function getSocketIp(socket: {
  handshake: { headers: Record<string, string | string[] | undefined>; address: string };
}): string | null {
  const fwd = socket.handshake.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  if (Array.isArray(fwd) && fwd[0]) {
    return fwd[0].split(',')[0].trim();
  }
  return socket.handshake.address || null;
}

io.on('connection', (socket) => {
  const clientIp = getSocketIp(socket);

  socket.on(
    'room:create',
    (payload: CreateRoomPayload, cb?: (res: RoomActionResult) => void) => {
      const result = roomManager.createRoom(
        socket.id,
        payload?.playerName ?? '',
        payload?.sessionToken ?? socket.id,
        payload?.settings,
        clientIp
      );
      cb?.(result);
    }
  );

  socket.on(
    'room:join',
    (payload: JoinRoomPayload, cb?: (res: RoomActionResult) => void) => {
      const result = roomManager.joinRoom(
        socket.id,
        payload?.roomCode ?? '',
        payload?.playerName ?? '',
        payload?.sessionToken ?? socket.id,
        clientIp
      );
      cb?.(result);
    }
  );

  socket.on(
    'room:reconnect',
    (
      payload: { roomCode: string; sessionToken: string },
      cb?: (res: RoomActionResult) => void
    ) => {
      const result = roomManager.reconnectSession(
        socket.id,
        payload?.roomCode ?? '',
        payload?.sessionToken ?? '',
        clientIp
      );
      cb?.(result);
    }
  );

  socket.on(
    'room:updateSettings',
    (settings: Partial<RoomSettings>, cb?: (res: RoomActionResult) => void) => {
      const result = roomManager.updateSettings(socket.id, settings);
      cb?.(result);
    }
  );

  socket.on('game:startRound', async (cb?: (res: RoomActionResult) => void) => {
    const result = await roomManager.startGameOrNextRound(socket.id);
    cb?.(result);
  });

  socket.on(
    'game:submitAnswer',
    (payload: { answer: string }, cb?: (res: RoomActionResult) => void) => {
      const result = roomManager.submitAnswer(socket.id, payload?.answer ?? '');
      cb?.(result);
    }
  );

  socket.on('game:endRoundNow', (cb?: (res: RoomActionResult) => void) => {
    const result = roomManager.endRoundNow(socket.id);
    cb?.(result);
  });

  socket.on(
    'game:toggleOverride',
    (payload: { playerId: string }, cb?: (res: RoomActionResult) => void) => {
      const result = roomManager.toggleOverrideAnswer(
        socket.id,
        payload?.playerId ?? ''
      );
      cb?.(result);
    }
  );

  socket.on(
    'game:markCell',
    (
      payload: { row: number; col: number },
      cb?: (res: RoomActionResult) => void
    ) => {
      const result = roomManager.markCell(
        socket.id,
        Number(payload?.row),
        Number(payload?.col)
      );
      cb?.(result);
    }
  );

  socket.on('game:reset', (cb?: (res: RoomActionResult) => void) => {
    const result = roomManager.resetGame(socket.id);
    cb?.(result);
  });

  socket.on(
    'chat:send',
    (payload: { text?: unknown }, cb?: (res: RoomActionResult) => void) => {
      const result = roomManager.sendChatMessage(socket.id, payload?.text);
      cb?.(result);
    }
  );

  socket.on(
    'room:transferHost',
    (
      payload: { targetPlayerId?: string },
      cb?: (res: RoomActionResult) => void
    ) => {
      const result = roomManager.transferHost(
        socket.id,
        payload?.targetPlayerId ?? ''
      );
      cb?.(result);
    }
  );

  socket.on(
    'room:kickPlayer',
    (
      payload: { targetPlayerId?: string },
      cb?: (res: RoomActionResult) => void
    ) => {
      const result = roomManager.kickAndBanPlayer(
        socket.id,
        payload?.targetPlayerId ?? ''
      );
      cb?.(result);
    }
  );

  socket.on('room:leave', () => {
    roomManager.leaveRoom(socket.id);
  });

  socket.on('disconnect', () => {
    roomManager.handleDisconnect(socket.id);
  });
});

// --- Serve built client in production ---
const candidateClientDirs = [
  path.resolve(__dirname, '../../client/dist'),
  path.resolve(__dirname, '../../../../client/dist'),
  path.resolve(process.cwd(), '../client/dist'),
  path.resolve(process.cwd(), 'client/dist'),
];
const clientDistDir = candidateClientDirs.find((dir) =>
  fs.existsSync(path.join(dir, 'index.html'))
);
if (clientDistDir) {
  app.use(express.static(clientDistDir, { dotfiles: 'allow' }));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile('index.html', { root: clientDistDir, dotfiles: 'allow' });
  });
}

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`🎵 Bingo Musical server listening on http://0.0.0.0:${PORT}`);
});
