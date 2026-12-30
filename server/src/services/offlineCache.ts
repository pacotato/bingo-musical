import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SongEntry } from '../data/songs.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface OfflineManifestEntry {
  audioFile: string; // relative path inside offline-cache, e.g. "audio/intl-01.mp3"
  contentType: string; // e.g. "audio/mpeg" or "audio/mp4"
  artFile: string | null; // e.g. "art/intl-01.jpg"
  artContentType: string | null;
  source: 'deezer' | 'itunes';
  bytes: number;
}

export interface OfflineManifest {
  generatedAt: string;
  totalSongs: number;
  downloadedCount: number;
  failedIds: string[];
  entries: Record<string, OfflineManifestEntry>;
}

export interface ResolvedOfflineEntry {
  audioPath: string;
  contentType: string;
  artPath: string | null;
  artContentType: string | null;
  source: 'deezer' | 'itunes';
  bytes: number;
}

export function isOfflineMode(): boolean {
  const flag = (process.env.OFFLINE_MODE ?? '').trim().toLowerCase();
  return flag === '1' || flag === 'true' || flag === 'yes';
}

export function resolveOfflineCacheDir(): string {
  const envDir = process.env.OFFLINE_CACHE_DIR?.trim();
  if (envDir) {
    return path.resolve(envDir);
  }
  const candidates = [
    path.resolve(__dirname, '../../../offline-cache'),
    path.resolve(process.cwd(), 'offline-cache'),
    path.resolve(process.cwd(), '../offline-cache'),
  ];
  const existing = candidates.find((dir) =>
    fs.existsSync(path.join(dir, 'manifest.json'))
  );
  return existing ?? candidates[0];
}

let loadedCacheDir: string | null = null;
let loadedEntries: Map<string, ResolvedOfflineEntry> | null = null;

function ensureLoaded(): Map<string, ResolvedOfflineEntry> {
  const cacheDir = resolveOfflineCacheDir();
  if (loadedEntries && loadedCacheDir === cacheDir) {
    return loadedEntries;
  }

  loadedCacheDir = cacheDir;
  loadedEntries = new Map();

  const manifestPath = path.join(cacheDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    return loadedEntries;
  }

  try {
    const raw = fs.readFileSync(manifestPath, 'utf8');
    const manifest = JSON.parse(raw) as Partial<OfflineManifest>;
    const entries = manifest.entries ?? {};

    for (const [songId, entry] of Object.entries(entries)) {
      if (!entry?.audioFile) continue;
      const audioPath = path.resolve(cacheDir, entry.audioFile);
      if (!audioPath.startsWith(cacheDir + path.sep)) continue;
      if (!fs.existsSync(audioPath)) continue;

      let artPath: string | null = null;
      if (entry.artFile) {
        const candidateArt = path.resolve(cacheDir, entry.artFile);
        if (
          candidateArt.startsWith(cacheDir + path.sep) &&
          fs.existsSync(candidateArt)
        ) {
          artPath = candidateArt;
        }
      }

      loadedEntries.set(songId, {
        audioPath,
        contentType: entry.contentType || 'audio/mpeg',
        artPath,
        artContentType: artPath ? entry.artContentType || 'image/jpeg' : null,
        source: entry.source === 'itunes' ? 'itunes' : 'deezer',
        bytes: typeof entry.bytes === 'number' ? entry.bytes : 0,
      });
    }
  } catch (err) {
    console.warn('[offline-cache] Failed to load manifest.json:', err);
  }

  return loadedEntries;
}

export function reloadOfflineCache(): number {
  loadedCacheDir = null;
  loadedEntries = null;
  return ensureLoaded().size;
}

export function getOfflineEntry(songId: string): ResolvedOfflineEntry | null {
  return ensureLoaded().get(songId) ?? null;
}

export function hasOfflineAudio(songId: string): boolean {
  return ensureLoaded().has(songId);
}

export function getOfflineStats(): {
  cacheDir: string;
  offlineMode: boolean;
  audioCount: number;
  artCount: number;
  totalBytes: number;
} {
  const map = ensureLoaded();
  let artCount = 0;
  let totalBytes = 0;
  for (const entry of map.values()) {
    if (entry.artPath) artCount++;
    totalBytes += entry.bytes;
  }
  return {
    cacheDir: resolveOfflineCacheDir(),
    offlineMode: isOfflineMode(),
    audioCount: map.size,
    artCount,
    totalBytes,
  };
}

/**
 * In OFFLINE_MODE, keep only songs whose audio file exists locally so
 * players never get a silent round in the rural house.
 */
export function filterSongsForOffline(songs: SongEntry[]): SongEntry[] {
  if (!isOfflineMode()) return songs;
  const map = ensureLoaded();
  if (map.size === 0) return songs;
  const available = songs.filter((s) => map.has(s.id));
  return available.length > 0 ? available : songs;
}
