import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PackId } from '@bingo-musical/shared';
import { SONGS, type SongEntry } from '../src/data/songs.js';
import {
  searchDeezer,
  searchItunes,
  type ResolvedTrackMedia,
} from '../src/services/musicResolver.js';
import type {
  OfflineManifest,
  OfflineManifestEntry,
} from '../src/services/offlineCache.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REPO_ROOT = path.resolve(__dirname, '../..');
const CACHE_DIR = path.resolve(
  process.env.OFFLINE_CACHE_DIR?.trim() || path.join(REPO_ROOT, 'offline-cache')
);
const AUDIO_DIR = path.join(CACHE_DIR, 'audio');
const ART_DIR = path.join(CACHE_DIR, 'art');
const MANIFEST_PATH = path.join(CACHE_DIR, 'manifest.json');
const MIN_AUDIO_BYTES = 10 * 1024; // Reject tiny error payloads

function parseArgs(argv: string[]) {
  let concurrency = 5;
  let retryFailed = false;
  let skipArt = false;
  let packFilter: PackId[] | null = null;

  for (const arg of argv) {
    if (arg === '--retry-failed') {
      retryFailed = true;
    } else if (arg === '--skip-art') {
      skipArt = true;
    } else if (arg.startsWith('--concurrency=')) {
      const n = Number.parseInt(arg.split('=')[1], 10);
      if (Number.isFinite(n) && n >= 1 && n <= 12) concurrency = n;
    } else if (arg.startsWith('--packs=')) {
      const list = arg
        .split('=')[1]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean) as PackId[];
      if (list.length > 0) packFilter = list;
    }
  }

  return { concurrency, retryFailed, skipArt, packFilter };
}

function sanitizeFileId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function extFromAudioType(contentType: string, fallbackUrl: string): string {
  const ct = contentType.toLowerCase();
  if (ct.includes('mp4') || ct.includes('aac') || ct.includes('m4a')) return 'm4a';
  if (ct.includes('mpeg') || ct.includes('mp3')) return 'mp3';
  if (fallbackUrl.toLowerCase().includes('.m4a')) return 'm4a';
  return 'mp3';
}

function extFromImageType(contentType: string): string {
  const ct = contentType.toLowerCase();
  if (ct.includes('png')) return 'png';
  if (ct.includes('webp')) return 'webp';
  return 'jpg';
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}m${String(s).padStart(2, '0')}s`;
}

function loadManifest(): OfflineManifest {
  if (fs.existsSync(MANIFEST_PATH)) {
    try {
      const raw = fs.readFileSync(MANIFEST_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<OfflineManifest>;
      return {
        generatedAt: parsed.generatedAt ?? new Date().toISOString(),
        totalSongs: SONGS.length,
        downloadedCount: 0,
        failedIds: Array.isArray(parsed.failedIds) ? parsed.failedIds : [],
        entries: parsed.entries ?? {},
      };
    } catch {
      console.warn('⚠️  manifest.json corrupto, empezando uno nuevo.');
    }
  }
  return {
    generatedAt: new Date().toISOString(),
    totalSongs: SONGS.length,
    downloadedCount: 0,
    failedIds: [],
    entries: {},
  };
}

function saveManifest(manifest: OfflineManifest, failedSet: Set<string>): void {
  manifest.generatedAt = new Date().toISOString();
  manifest.totalSongs = SONGS.length;
  manifest.downloadedCount = Object.keys(manifest.entries).length;
  manifest.failedIds = Array.from(failedSet).sort();
  const tmpPath = `${MANIFEST_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(manifest, null, 2), 'utf8');
  fs.renameSync(tmpPath, MANIFEST_PATH);
}

async function downloadBuffer(
  url: string,
  timeoutMs = 15000
): Promise<{ buffer: Buffer; contentType: string } | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'BingoMusical/1.0' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const arrayBuffer = await res.arrayBuffer();
    const contentType = res.headers.get('content-type') || '';
    return { buffer: Buffer.from(arrayBuffer), contentType };
  } catch {
    return null;
  }
}

async function tryDownloadCandidate(
  song: SongEntry,
  media: ResolvedTrackMedia,
  skipArt: boolean
): Promise<OfflineManifestEntry | null> {
  if (!media.previewUrl || media.previewUrl === 'local' || media.source === 'local') {
    return null;
  }

  const audioResp = await downloadBuffer(media.previewUrl, 15000);
  if (!audioResp || audioResp.buffer.length < MIN_AUDIO_BYTES) {
    return null;
  }

  const contentType = audioResp.contentType || media.contentType || 'audio/mpeg';
  // Reject accidental HTML error responses
  if (contentType.toLowerCase().includes('text/html')) {
    return null;
  }

  const safeId = sanitizeFileId(song.id);
  const ext = extFromAudioType(contentType, media.previewUrl);
  const audioRel = `audio/${safeId}.${ext}`;
  const audioAbs = path.join(CACHE_DIR, audioRel);
  fs.writeFileSync(audioAbs, audioResp.buffer);

  let artFile: string | null = null;
  let artContentType: string | null = null;
  if (!skipArt && media.artworkUrl) {
    const artResp = await downloadBuffer(media.artworkUrl, 10000);
    if (
      artResp &&
      artResp.buffer.length >= 1024 &&
      !artResp.contentType.toLowerCase().includes('text/html')
    ) {
      const aType = artResp.contentType || 'image/jpeg';
      const aExt = extFromImageType(aType);
      const artRel = `art/${safeId}.${aExt}`;
      fs.writeFileSync(path.join(CACHE_DIR, artRel), artResp.buffer);
      artFile = artRel;
      artContentType = aType;
    }
  }

  return {
    audioFile: audioRel,
    contentType,
    artFile,
    artContentType,
    source: media.source,
    bytes: audioResp.buffer.length,
  };
}

async function fetchSongOffline(
  song: SongEntry,
  skipArt: boolean
): Promise<OfflineManifestEntry | null> {
  const providers: Array<() => Promise<ResolvedTrackMedia | null>> = [
    () => searchDeezer(song),
    () => searchItunes(song, 'ES'),
    () => searchItunes(song, 'US'),
  ];

  for (const getMedia of providers) {
    try {
      const media = await getMedia();
      if (!media) continue;
      const saved = await tryDownloadCandidate(song, media, skipArt);
      if (saved) return saved;
    } catch {
      // try next provider
    }
  }

  return null;
}

async function main() {
  const { concurrency, retryFailed, skipArt, packFilter } = parseArgs(
    process.argv.slice(2)
  );

  fs.mkdirSync(AUDIO_DIR, { recursive: true });
  fs.mkdirSync(ART_DIR, { recursive: true });

  const manifest = loadManifest();
  const failedSet = new Set<string>(manifest.failedIds);

  const targetSongs = packFilter
    ? SONGS.filter((s) => s.packs.some((p) => packFilter.includes(p)))
    : SONGS;

  const queue: SongEntry[] = [];
  let skipped = 0;

  for (const song of targetSongs) {
    const existing = manifest.entries[song.id];
    if (existing?.audioFile) {
      const abs = path.join(CACHE_DIR, existing.audioFile);
      if (fs.existsSync(abs) && fs.statSync(abs).size >= MIN_AUDIO_BYTES) {
        failedSet.delete(song.id);
        skipped++;
        continue;
      }
      delete manifest.entries[song.id];
    }
    if (!retryFailed && failedSet.has(song.id)) {
      skipped++;
      continue;
    }
    queue.push(song);
  }

  let totalBytes = 0;
  for (const e of Object.values(manifest.entries)) {
    totalBytes += e.bytes || 0;
  }

  console.log('======================================================');
  console.log('📦 Bingo Musical — Descarga de caché offline');
  console.log(`📁 Carpeta: ${CACHE_DIR}`);
  console.log(
    `🎵 Objetivo: ${targetSongs.length} canciones | Ya listas/saltadas: ${skipped} | Pendientes: ${queue.length}`
  );
  console.log(
    `⚙️  Concurrencia: ${concurrency} | Carátulas: ${skipArt ? 'NO' : 'SÍ'}`
  );
  console.log('======================================================\n');

  if (queue.length === 0) {
    saveManifest(manifest, failedSet);
    const mb = (totalBytes / (1024 * 1024)).toFixed(1);
    console.log(
      `✅ Todo listo. ${Object.keys(manifest.entries).length}/${SONGS.length} audios disponibles (${mb} MB).`
    );
    if (failedSet.size > 0) {
      console.log(
        `ℹ️  ${failedSet.size} canciones fallaron antes. Puedes reintentarlas con: npm run offline:download -- --retry-failed`
      );
    }
    return;
  }

  let stopping = false;
  process.on('SIGINT', () => {
    if (stopping) process.exit(1);
    stopping = true;
    console.log('\n⏹  Interrumpiendo y guardando progreso...');
  });

  let processed = 0;
  let okCount = 0;
  let failCount = 0;
  const startedAt = Date.now();
  let nextIdx = 0;

  async function worker() {
    while (!stopping) {
      const idx = nextIdx++;
      if (idx >= queue.length) return;
      const song = queue[idx];

      const entry = await fetchSongOffline(song, skipArt);
      if (entry) {
        manifest.entries[song.id] = entry;
        failedSet.delete(song.id);
        totalBytes += entry.bytes;
        okCount++;
      } else {
        failedSet.add(song.id);
        failCount++;
      }

      processed++;
      if (processed % 20 === 0 || processed === queue.length) {
        saveManifest(manifest, failedSet);
      }

      const pct = Math.round((processed / queue.length) * 100);
      const elapsedMs = Date.now() - startedAt;
      const rate = processed / Math.max(1, elapsedMs / 1000);
      const remainingMs = ((queue.length - processed) / Math.max(0.1, rate)) * 1000;
      const mb = (totalBytes / (1024 * 1024)).toFixed(1);
      const statusIcon = entry ? '✓' : '✗';
      const line = `[${processed}/${queue.length}] ${String(pct).padStart(3)}% ${statusIcon} OK:${okCount} ERR:${failCount} | ${mb} MB | ETA ${formatDuration(remainingMs)} | ${song.title.slice(0, 28)}`;

      if (process.stdout.isTTY) {
        process.stdout.write(`\r${line.padEnd(108).slice(0, 108)}`);
      } else if (processed % 15 === 0 || !entry || processed === queue.length) {
        console.log(line);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  saveManifest(manifest, failedSet);

  if (process.stdout.isTTY) {
    process.stdout.write('\n');
  }

  const finalMb = (totalBytes / (1024 * 1024)).toFixed(1);
  console.log('\n======================================================');
  console.log(
    stopping
      ? '⏸  Descarga pausada (progreso guardado). Vuelve a ejecutar para continuar.'
      : '✅ Descarga finalizada.'
  );
  console.log(
    `🎵 Audios listos en disco: ${Object.keys(manifest.entries).length}/${SONGS.length} (${finalMb} MB)`
  );
  if (failCount > 0 || failedSet.size > 0) {
    console.log(
      `⚠️  Sin audio: ${failedSet.size} canciones (se omitirán automáticamente en modo offline).`
    );
    const sample = Array.from(failedSet).slice(0, 8).join(', ');
    console.log(`   Ejemplos: ${sample}${failedSet.size > 8 ? '...' : ''}`);
  }
  console.log('======================================================');
}

main().catch((err) => {
  console.error('❌ Error descargando el caché offline:', err);
  process.exit(1);
});
