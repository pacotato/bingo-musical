import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import {
  MUSIC_PACKS,
  type CategoryId,
  type CreateRoomPayload,
  type JoinRoomPayload,
  type RoomActionResult,
  type RoomSettings,
} from '@bingo-musical/shared';
import { SONG_BY_ID, SONGS } from './data/songs.js';
import { SPECIAL_SONG_META } from './data/specialMeta.js';
import { clearMediaCacheEntry, resolveSongMedia } from './services/musicResolver.js';
import {
  getOfflineEntry,
  getOfflineStats,
  hasOfflineAudio,
  isOfflineMode,
} from './services/offlineCache.js';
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
  transports: ['websocket', 'polling'],
  pingInterval: 10000,
  pingTimeout: 8000,
});

const roomManager = new RoomManager(io);

// --- Feedback Anti-Spam & Sanitization ---
const FEEDBACK_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const FEEDBACK_MAX_PER_IP = 3;
const feedbackBuckets = new Map<string, number[]>();

function getRequestIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  if (Array.isArray(fwd) && fwd[0]) {
    return fwd[0].split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function sanitizeFeedbackMessage(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    // Preserve normal newlines, strip other control chars & bidi overrides
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 1000);
}

// --- REST Endpoints ---

app.get('/api/health', (_req, res) => {
  const offline = getOfflineStats();
  res.json({
    ok: true,
    songsCount: SONGS.length,
    offlineMode: offline.offlineMode,
    offlineAudioCount: offline.audioCount,
    timestamp: Date.now(),
  });
});

app.get('/api/packs', (_req, res) => {
  const offline = getOfflineStats();
  const useOfflineFilter = offline.offlineMode && offline.audioCount > 0;
  const playableSongs = useOfflineFilter
    ? SONGS.filter((s) => hasOfflineAudio(s.id))
    : SONGS;
  const packsWithCounts = MUSIC_PACKS.map((pack) => ({
    ...pack,
    songCount: playableSongs.filter((s) => s.packs.includes(pack.id)).length,
  }));
  res.json({
    packs: packsWithCounts,
    totalUniqueSongs: playableSongs.length,
    offlineMode: offline.offlineMode,
  });
});

app.get('/api/offline-catalog', (_req, res) => {
  const songs = SONGS.map((s) => {
    const sp = SPECIAL_SONG_META[s.id];
    return {
      id: s.id,
      title: s.title,
      artist: s.artist,
      year: s.year,
      packs: s.packs,
      ...(sp
        ? {
            workTitle: sp.workTitle,
            leadStar: sp.leadStar,
            mediaFormat: sp.mediaFormat,
            country: sp.country,
            gameOrigin: sp.gameOrigin,
            eurovisionCountry: sp.eurovisionCountry,
            eurovisionWinner: sp.eurovisionWinner,
            classicalCentury: sp.classicalCentury,
            composerCountry: sp.composerCountry,
            tvKind: sp.tvKind,
            christmasKind: sp.christmasKind,
            christmasLang: sp.christmasLang,
          }
        : {}),
    };
  });
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.json({ songs });
});

app.get('/api/rooms/:code', (req, res) => {
  const summary = roomManager.getRoomSummary(req.params.code);
  res.json(summary);
});

app.post('/api/feedback', async (req, res) => {
  const body = (req.body ?? {}) as {
    type?: unknown;
    message?: unknown;
    lang?: unknown;
    website?: unknown; // invisible honeypot
  };

  // Honeypot check: silently pretend success if a bot filled the hidden field
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    res.json({ ok: true });
    return;
  }

  const type = body.type === 'bug' ? 'bug' : 'suggestion';
  const message = sanitizeFeedbackMessage(body.message);
  const lang = typeof body.lang === 'string' ? body.lang.slice(0, 8) : 'es';

  if (message.length < 5) {
    res.status(400).json({ ok: false, error: 'Escribe al menos 5 caracteres.' });
    return;
  }

  // Per-IP sliding-window rate limit
  const ip = getRequestIp(req);
  const now = Date.now();
  const recent = (feedbackBuckets.get(ip) ?? []).filter(
    (ts) => now - ts < FEEDBACK_WINDOW_MS
  );
  if (recent.length >= FEEDBACK_MAX_PER_IP) {
    res.status(429).json({
      ok: false,
      error: 'Has enviado varios mensajes seguidos. Inténtalo de nuevo más tarde.',
    });
    return;
  }

  const formspreeUrl = process.env.FORMSPREE_ENDPOINT?.trim();
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const resendTo = process.env.FEEDBACK_TO_EMAIL?.trim();

  const subject =
    type === 'bug'
      ? '[Bingo Musical] Bug reportado'
      : '[Bingo Musical] Nueva sugerencia';
  const timestamp = new Date(now).toISOString();

  try {
    if (formspreeUrl) {
      const resp = await fetch(formspreeUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          _subject: subject,
          tipo: type === 'bug' ? 'Bug' : 'Sugerencia',
          mensaje: message,
          idioma: lang,
          fecha: timestamp,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!resp.ok) {
        console.error('[feedback formspree error]', resp.status);
        res.status(502).json({
          ok: false,
          error: 'No se pudo enviar ahora mismo. Inténtalo de nuevo.',
        });
        return;
      }
    } else if (resendKey && resendTo) {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'Bingo Musical <onboarding@resend.dev>',
          to: [resendTo],
          subject,
          text: `Tipo: ${type === 'bug' ? 'Bug' : 'Sugerencia'}\nIdioma: ${lang}\nFecha: ${timestamp}\n\n${message}`,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!resp.ok) {
        console.error('[feedback resend error]', resp.status);
        res.status(502).json({
          ok: false,
          error: 'No se pudo enviar ahora mismo. Inténtalo de nuevo.',
        });
        return;
      }
    } else {
      console.warn('[feedback] No FORMSPREE_ENDPOINT or RESEND_API_KEY configured');
      res.status(503).json({
        ok: false,
        error: 'El envío por correo aún no está configurado en el servidor.',
      });
      return;
    }

    recent.push(now);
    feedbackBuckets.set(ip, recent);
    res.json({ ok: true });
  } catch (err) {
    console.error('[feedback error]', err);
    res.status(502).json({
      ok: false,
      error: 'Error de conexión al enviar el mensaje.',
    });
  }
});

app.get('/api/art/:songId', (req, res) => {
  const entry = getOfflineEntry(req.params.songId);
  if (!entry?.artPath) {
    res.status(404).end();
    return;
  }
  res.setHeader('Content-Type', entry.artContentType || 'image/jpeg');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  fs.createReadStream(entry.artPath).pipe(res);
});

/**
 * Seamless audio proxy with HTTP Range support (essential for iOS Safari & mobile browsers).
 * Serves from local offline-cache/ first when present (zero internet required).
 */
app.get('/api/audio/:songId', async (req, res) => {
  const song = SONG_BY_ID.get(req.params.songId);
  if (!song) {
    res.status(404).json({ error: 'Canción no encontrada' });
    return;
  }

  // Serve directly from local disk cache when available (works 100% offline!)
  const offlineEntry = getOfflineEntry(song.id);
  if (offlineEntry) {
    try {
      const stat = fs.statSync(offlineEntry.audioPath);
      const total = stat.size;
      const rangeHeader = req.headers.range;

      res.setHeader('Content-Type', offlineEntry.contentType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=86400');

      if (rangeHeader) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
        if (match) {
          const start = match[1] ? Number.parseInt(match[1], 10) : 0;
          const end = match[2] ? Math.min(Number.parseInt(match[2], 10), total - 1) : total - 1;
          if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= total) {
            res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
            return;
          }
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
          res.setHeader('Content-Length', String(end - start + 1));
          fs.createReadStream(offlineEntry.audioPath, { start, end }).pipe(res);
          return;
        }
      }

      res.status(200);
      res.setHeader('Content-Length', String(total));
      fs.createReadStream(offlineEntry.audioPath).pipe(res);
      return;
    } catch (err) {
      console.error('[offline audio error]', song.id, err);
    }
  }

  if (isOfflineMode()) {
    res.status(404).json({ error: 'Audio no descargado en el caché offline' });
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

  socket.on('chat:typing', (payload: { isTyping?: boolean }) => {
    roomManager.setChatTyping(socket.id, Boolean(payload?.isTyping));
  });

  socket.on(
    'room:react',
    (payload: { emoji?: unknown }, cb?: (res: RoomActionResult) => void) => {
      const result = roomManager.sendReaction(socket.id, payload?.emoji);
      cb?.(result);
    }
  );

  socket.on(
    'room:forceNextCategory',
    (
      payload: { categoryId?: CategoryId | null },
      cb?: (res: RoomActionResult) => void
    ) => {
      const result = roomManager.forceNextCategory(
        socket.id,
        payload?.categoryId ?? null
      );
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

function getLocalLanUrls(port: number): string[] {
  const urls: string[] = [];
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const net of entries) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push(`http://${net.address}:${port}`);
      }
    }
  }
  return urls;
}

httpServer.listen(PORT, '0.0.0.0', () => {
  const offline = getOfflineStats();
  const lanUrls = getLocalLanUrls(PORT);
  console.log(`\n🎵 Bingo Musical server listening on http://localhost:${PORT}`);
  if (lanUrls.length > 0) {
    console.log('📱 Red local (abre esta URL en los móviles):');
    for (const u of lanUrls) {
      console.log(`   → ${u}`);
    }
  }
  if (offline.offlineMode) {
    const mb = (offline.totalBytes / (1024 * 1024)).toFixed(1);
    console.log(
      `📦 MODO OFFLINE ACTIVO: ${offline.audioCount}/${SONGS.length} audios (${mb} MB) y ${offline.artCount} carátulas en ${offline.cacheDir}`
    );
    if (offline.audioCount === 0) {
      console.log(
        '⚠️  AVISO: No se encontraron audios offline. Ejecuta primero download-offline.bat (o npm run offline:download).'
      );
    }
  } else if (offline.audioCount > 0) {
    console.log(
      `📦 Caché local detectado: ${offline.audioCount}/${SONGS.length} audios listos en disco.`
    );
  }
  console.log('');
});
