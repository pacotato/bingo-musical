import type { SongEntry } from '../data/songs.js';
import { getOfflineEntry, isOfflineMode } from './offlineCache.js';

export interface ResolvedTrackMedia {
  previewUrl: string;
  artworkUrl: string | null;
  source: 'itunes' | 'deezer' | 'local';
  contentType: string;
  resolvedAt: number;
}

const CACHE_TTL_MS = 12 * 60 * 1000; // 12 minutes (safe for expiring CDN tokens)
const mediaCache = new Map<string, ResolvedTrackMedia>();

function normalizeQuick(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function overlapScore(candidate: string, expected: string): number {
  const cTokens = new Set(normalizeQuick(candidate).split(' ').filter(Boolean));
  const eTokens = normalizeQuick(expected).split(' ').filter(Boolean);
  if (eTokens.length === 0) return 0;
  let hits = 0;
  for (const t of eTokens) {
    if (cTokens.has(t)) hits++;
  }
  return hits / eTokens.length;
}

function isBadCover(trackName: string, artistName: string, expectedArtist: string): boolean {
  const combined = `${trackName} ${artistName}`.toLowerCase();
  const expectedLower = expectedArtist.toLowerCase();
  const penaltyWords = ['karaoke', 'tribute', 'lullaby', 'ringtone', '8-bit', '8 bit', 'music box', 'piano cover'];
  return penaltyWords.some((w) => combined.includes(w) && !expectedLower.includes(w));
}

export async function searchItunes(song: SongEntry, country = 'ES'): Promise<ResolvedTrackMedia | null> {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(song.searchQuery)}&entity=song&limit=8&country=${country}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'BingoMusical/1.0' },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) return null;

  const data = (await res.json()) as {
    results?: Array<{
      trackName?: string;
      artistName?: string;
      previewUrl?: string;
      artworkUrl100?: string;
    }>;
  };

  const results = (data.results ?? []).filter((r) => Boolean(r.previewUrl));
  if (results.length === 0) return null;

  let best = results[0];
  let bestScore = -10;

  for (const r of results) {
    const titleScore = overlapScore(r.trackName ?? '', song.title);
    const artistScore = overlapScore(r.artistName ?? '', song.artist);
    let score = titleScore * 2 + artistScore * 1.5;
    if (isBadCover(r.trackName ?? '', r.artistName ?? '', song.artist)) {
      score -= 3;
    }
    if (score > bestScore) {
      bestScore = score;
      best = r;
    }
  }

  if (!best.previewUrl) return null;
  const artworkUrl = best.artworkUrl100
    ? best.artworkUrl100.replace('100x100bb', '400x400bb')
    : null;

  return {
    previewUrl: best.previewUrl,
    artworkUrl,
    source: 'itunes',
    contentType: 'audio/mp4',
    resolvedAt: Date.now(),
  };
}

export async function searchDeezer(song: SongEntry): Promise<ResolvedTrackMedia | null> {
  const url = `https://api.deezer.com/search?q=${encodeURIComponent(song.searchQuery)}&limit=8`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'BingoMusical/1.0' },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) return null;

  const data = (await res.json()) as {
    data?: Array<{
      title?: string;
      preview?: string;
      artist?: { name?: string };
      album?: { cover_big?: string; cover_medium?: string };
    }>;
  };

  const results = (data.data ?? []).filter((r) => Boolean(r.preview));
  if (results.length === 0) return null;

  let best = results[0];
  let bestScore = -10;

  for (const r of results) {
    const titleScore = overlapScore(r.title ?? '', song.title);
    const artistScore = overlapScore(r.artist?.name ?? '', song.artist);
    let score = titleScore * 2 + artistScore * 1.5;
    if (isBadCover(r.title ?? '', r.artist?.name ?? '', song.artist)) {
      score -= 3;
    }
    if (score > bestScore) {
      bestScore = score;
      best = r;
    }
  }

  if (!best.preview) return null;
  return {
    previewUrl: best.preview,
    artworkUrl: best.album?.cover_big ?? best.album?.cover_medium ?? null,
    source: 'deezer',
    contentType: 'audio/mpeg',
    resolvedAt: Date.now(),
  };
}

export async function resolveSongMedia(song: SongEntry): Promise<ResolvedTrackMedia | null> {
  // Prefer local offline-cache when available (instant, zero internet needed)
  const local = getOfflineEntry(song.id);
  if (local) {
    return {
      previewUrl: 'local',
      artworkUrl: local.artPath ? `/api/art/${encodeURIComponent(song.id)}` : null,
      source: 'local',
      contentType: local.contentType,
      resolvedAt: Date.now(),
    };
  }

  // Never stall waiting for external APIs when running strictly offline
  if (isOfflineMode()) {
    return null;
  }

  const cached = mediaCache.get(song.id);
  if (cached && Date.now() - cached.resolvedAt < CACHE_TTL_MS) {
    return cached;
  }

  // Prefer Deezer MP3 first (universal support across every browser/Android/iOS),
  // fallback to iTunes ES, then iTunes US (great coverage for OST & video games).
  try {
    const deezer = await searchDeezer(song);
    if (deezer) {
      mediaCache.set(song.id, deezer);
      return deezer;
    }
  } catch {
    // fallback to iTunes
  }

  try {
    const itunesEs = await searchItunes(song, 'ES');
    if (itunesEs) {
      mediaCache.set(song.id, itunesEs);
      return itunesEs;
    }
  } catch {
    // fallback to US store
  }

  try {
    const itunesUs = await searchItunes(song, 'US');
    if (itunesUs) {
      mediaCache.set(song.id, itunesUs);
      return itunesUs;
    }
  } catch {
    // unavailable
  }

  return null;
}

export function clearMediaCacheEntry(songId: string): void {
  mediaCache.delete(songId);
}
