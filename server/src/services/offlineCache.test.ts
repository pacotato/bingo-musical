import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  filterSongsForOffline,
  getOfflineEntry,
  isOfflineMode,
  reloadOfflineCache,
} from './offlineCache.js';
import type { SongEntry } from '../data/songs.js';

test('offlineCache loads valid manifest entries, blocks traversal, and filters offline songs', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-offline-test-'));
  const prevDir = process.env.OFFLINE_CACHE_DIR;
  const prevMode = process.env.OFFLINE_MODE;

  try {
    const audioDir = path.join(tmpDir, 'audio');
    const artDir = path.join(tmpDir, 'art');
    fs.mkdirSync(audioDir, { recursive: true });
    fs.mkdirSync(artDir, { recursive: true });

    const audioPath = path.join(audioDir, 's1.mp3');
    const artPath = path.join(artDir, 's1.jpg');
    fs.writeFileSync(audioPath, Buffer.alloc(12000, 1));
    fs.writeFileSync(artPath, Buffer.alloc(2048, 2));

    fs.writeFileSync(
      path.join(tmpDir, 'manifest.json'),
      JSON.stringify({
        generatedAt: new Date().toISOString(),
        totalSongs: 2,
        downloadedCount: 1,
        failedIds: ['s2'],
        entries: {
          s1: {
            audioFile: 'audio/s1.mp3',
            contentType: 'audio/mpeg',
            artFile: 'art/s1.jpg',
            artContentType: 'image/jpeg',
            source: 'deezer',
            bytes: 12000,
          },
          evil: {
            audioFile: '../../etc/passwd',
            contentType: 'audio/mpeg',
            artFile: null,
            artContentType: null,
            source: 'deezer',
            bytes: 100,
          },
        },
      }),
      'utf8'
    );

    process.env.OFFLINE_CACHE_DIR = tmpDir;
    process.env.OFFLINE_MODE = '1';
    assert.equal(isOfflineMode(), true);
    assert.equal(reloadOfflineCache(), 1);

    const entry = getOfflineEntry('s1');
    assert.ok(entry);
    assert.equal(entry.contentType, 'audio/mpeg');
    assert.ok(entry.artPath?.endsWith('s1.jpg'));
    assert.equal(getOfflineEntry('evil'), null);
    assert.equal(getOfflineEntry('s2'), null);

    const songs: SongEntry[] = [
      { id: 's1', title: 'A', artist: 'B', year: 2000, packs: ['pop'], searchQuery: 'A B' },
      { id: 's2', title: 'C', artist: 'D', year: 2001, packs: ['pop'], searchQuery: 'C D' },
    ];
    const filtered = filterSongsForOffline(songs);
    assert.deepEqual(filtered.map((s) => s.id), ['s1']);
  } finally {
    if (prevDir === undefined) delete process.env.OFFLINE_CACHE_DIR;
    else process.env.OFFLINE_CACHE_DIR = prevDir;
    if (prevMode === undefined) delete process.env.OFFLINE_MODE;
    else process.env.OFFLINE_MODE = prevMode;
    reloadOfflineCache();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
