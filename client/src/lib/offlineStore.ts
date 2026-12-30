import type { PackId } from '@bingo-musical/shared';

export interface OfflineCatalogSong {
  id: string;
  title: string;
  artist: string;
  year: number;
  packs: PackId[];
  workTitle?: string;
  leadStar?: string;
  mediaFormat?: string;
  country?: string;
  gameOrigin?: string;
  eurovisionCountry?: string;
  eurovisionWinner?: boolean;
  classicalCentury?: string;
  composerCountry?: string;
  tvKind?: string;
  christmasKind?: string;
  christmasLang?: string;
}

const AUDIO_CACHE_NAME = 'bm-offline-audio-v1';
const CATALOG_KEY = 'bm_offline_catalog_v1';
const SAVED_IDS_KEY = 'bm_offline_song_ids_v1';

export function loadLocalCatalog(): OfflineCatalogSong[] {
  try {
    const raw = localStorage.getItem(CATALOG_KEY);
    return raw ? (JSON.parse(raw) as OfflineCatalogSong[]) : [];
  } catch {
    return [];
  }
}

export function loadSavedSongIds(): Set<string> {
  try {
    const raw = localStorage.getItem(SAVED_IDS_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function saveSongIds(ids: Set<string>): void {
  try {
    localStorage.setItem(SAVED_IDS_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // ignore quota error
  }
}

export async function fetchAndStoreCatalog(): Promise<OfflineCatalogSong[]> {
  const res = await fetch('/api/offline-catalog');
  if (!res.ok) throw new Error('catalog');
  const data = (await res.json()) as { songs?: OfflineCatalogSong[] };
  const songs = data.songs ?? [];
  localStorage.setItem(CATALOG_KEY, JSON.stringify(songs));
  return songs;
}

export async function syncSavedIdsWithCache(): Promise<Set<string>> {
  const saved = new Set<string>();
  if (!('caches' in window)) return saved;
  const cache = await caches.open(AUDIO_CACHE_NAME);
  const keys = await cache.keys();
  for (const req of keys) {
    const m = new URL(req.url).pathname.match(/^\/api\/audio\/(.+)$/);
    if (m) saved.add(decodeURIComponent(m[1]));
  }
  saveSongIds(saved);
  return saved;
}

export async function downloadPackToPhone(
  songs: OfflineCatalogSong[],
  onProgress: (done: number, total: number, ok: number) => void,
  signal?: AbortSignal
): Promise<Set<string>> {
  if (navigator.storage?.persist) {
    navigator.storage.persist().catch(() => {});
  }
  const cache = await caches.open(AUDIO_CACHE_NAME);
  const saved = await syncSavedIdsWithCache();
  const pending = songs.filter((s) => !saved.has(s.id));
  let done = songs.length - pending.length;
  let ok = done;
  onProgress(done, songs.length, ok);

  let idx = 0;
  const worker = async () => {
    while (idx < pending.length && !signal?.aborted) {
      const song = pending[idx++];
      const url = `/api/audio/${encodeURIComponent(song.id)}`;
      try {
        const res = await fetch(url, { signal });
        if (res.ok && res.status === 200) {
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (!ct.includes('text/html')) {
            await cache.put(url, res);
            saved.add(song.id);
            ok++;
          }
        }
      } catch {
        // skip single failure or abort
      }
      done++;
      if (done % 10 === 0 || done === songs.length) saveSongIds(saved);
      onProgress(done, songs.length, ok);
    }
  };

  await Promise.all(Array.from({ length: 4 }, worker));
  saveSongIds(saved);
  return saved;
}

export async function deletePackFromPhone(songs: OfflineCatalogSong[]): Promise<Set<string>> {
  const cache = await caches.open(AUDIO_CACHE_NAME);
  for (const s of songs) {
    await cache.delete(`/api/audio/${encodeURIComponent(s.id)}`);
  }
  return syncSavedIdsWithCache();
}

export async function getOfflineAudioBlobUrl(songId: string): Promise<string | null> {
  if (!('caches' in window)) return null;
  const cache = await caches.open(AUDIO_CACHE_NAME);
  const res = await cache.match(`/api/audio/${encodeURIComponent(songId)}`);
  if (!res) return null;
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
