import test from 'node:test';
import assert from 'node:assert/strict';
import { MODE_CATEGORIES } from '@bingo-musical/shared';
import {
  checkCardWin,
  findWinningLine,
  generateBalancedBingoCard,
  getCardProgress,
  isOneAwayFromBingo,
} from './bingo.js';
import { evaluateAnswer } from './matcher.js';
import { isChatSpoiler, sanitizeChatText } from '../game/RoomManager.js';
import type { SongEntry } from '../data/songs.js';

test('generateBalancedBingoCard drops exact_year from 2 rows/cols and stays fair', () => {
  const cats = MODE_CATEGORIES.expert;
  for (let trial = 0; trial < 20; trial++) {
    const card = generateBalancedBingoCard(cats);
    assert.equal(card.cells.length, 5);
    let exactCount = 0;
    let rowsWithoutExact = 0;
    let colsWithoutExact = 0;
    for (let r = 0; r < 5; r++) {
      const rowCats = card.cells[r].map((c) => c.category);
      const count = rowCats.filter((c) => c === 'exact_year').length;
      exactCount += count;
      if (count === 0) rowsWithoutExact++;
      else assert.equal(new Set(rowCats).size, 5);
    }
    for (let c = 0; c < 5; c++) {
      const colCats = card.cells.map((row) => row[c].category);
      if (colCats.filter((cat) => cat === 'exact_year').length === 0) colsWithoutExact++;
    }
    assert.equal(exactCount, 3);
    assert.equal(rowsWithoutExact, 2);
    assert.equal(colsWithoutExact, 2);
  }

  // Easy mode (without exact_year) remains a pure 5x5 Latin square
  const easyCats = MODE_CATEGORIES.easy;
  const easyCard = generateBalancedBingoCard(easyCats);
  for (let r = 0; r < 5; r++) {
    assert.equal(new Set(easyCard.cells[r].map((c) => c.category)).size, 5);
  }
});

test('findWinningLine detects horizontal and vertical lines, NOT diagonals', () => {
  const card = generateBalancedBingoCard(MODE_CATEGORIES.expert);

  // Mark main diagonal -> MUST NOT WIN
  for (let i = 0; i < 5; i++) {
    card.cells[i][i].marked = true;
  }
  assert.equal(findWinningLine(card), null, 'Main diagonal should NOT win');

  // Mark anti-diagonal -> MUST NOT WIN
  const card2 = generateBalancedBingoCard(MODE_CATEGORIES.expert);
  for (let i = 0; i < 5; i++) {
    card2.cells[i][4 - i].marked = true;
  }
  assert.equal(findWinningLine(card2), null, 'Anti-diagonal should NOT win');

  // Mark row 2 -> WINS
  const card3 = generateBalancedBingoCard(MODE_CATEGORIES.expert);
  for (let c = 0; c < 5; c++) {
    card3.cells[2][c].marked = true;
  }
  assert.deepEqual(findWinningLine(card3), { type: 'row', index: 2 });
  assert.equal(getCardProgress(card3).bestLineCount, 5);

  // Mark col 4 -> WINS
  const card4 = generateBalancedBingoCard(MODE_CATEGORIES.expert);
  for (let r = 0; r < 5; r++) {
    card4.cells[r][4].marked = true;
  }
  assert.deepEqual(findWinningLine(card4), { type: 'col', index: 4 });
});

test('evaluateAnswer handles fuzzy titles, artists, years, decades and before_2000', () => {
  const queen: SongEntry = {
    id: 'test-1',
    title: 'Bohemian Rhapsody',
    artist: 'Queen',
    year: 1975,
    packs: ['rock'],
    searchQuery: 'Queen Bohemian Rhapsody',
  };

  assert.equal(evaluateAnswer('title', 'Bohemian Rapsody', queen), true);
  assert.equal(evaluateAnswer('title', 'bohemian rhapsody', queen), true);
  assert.equal(evaluateAnswer('title', 'We Will Rock You', queen), false);

  assert.equal(evaluateAnswer('artist', 'queen', queen), true);
  assert.equal(evaluateAnswer('artist', 'Quen', queen), true);
  assert.equal(evaluateAnswer('artist', 'Beatles', queen), false);

  assert.equal(evaluateAnswer('exact_year', '1975', queen), true);
  assert.equal(evaluateAnswer('exact_year', '1976', queen), false);

  assert.equal(evaluateAnswer('year_pm3', '1972', queen), true);
  assert.equal(evaluateAnswer('year_pm3', '1978', queen), true);
  assert.equal(evaluateAnswer('year_pm3', '1979', queen), false);

  assert.equal(evaluateAnswer('year_pm2', '1977', queen), true);
  assert.equal(evaluateAnswer('year_pm2', '1978', queen), false);

  assert.equal(evaluateAnswer('year_pm4', '1971', queen), true);
  assert.equal(evaluateAnswer('year_pm4', '1980', queen), false);

  assert.equal(evaluateAnswer('decade', '1970', queen), true);
  assert.equal(evaluateAnswer('decade', '70s', queen), true);
  assert.equal(evaluateAnswer('decade', '1980', queen), false);

  assert.equal(evaluateAnswer('before_2000', 'before', queen), true);
  assert.equal(evaluateAnswer('before_2000', 'after', queen), false);

  const rosalia: SongEntry = {
    id: 'test-2',
    title: 'Despechá',
    artist: 'ROSALÍA',
    year: 2022,
    packs: ['spanish'],
    searchQuery: 'Rosalia Despecha',
    titleAliases: ['Despecha'],
    artistAliases: ['Rosalia'],
  };

  assert.equal(evaluateAnswer('title', 'despecha', rosalia), true);
  assert.equal(evaluateAnswer('artist', 'rosalia', rosalia), true);
  assert.equal(evaluateAnswer('before_2000', 'after', rosalia), true);
  assert.equal(evaluateAnswer('before_2000', 'before', rosalia), false);
});

test('evaluateAnswer handles Spanish phonetic spellings and rejects wrong answers', () => {
  const daddyYankee: SongEntry = {
    id: 'test-dy',
    title: 'Gasolina',
    artist: 'Daddy Yankee',
    year: 2004,
    packs: ['spanish'],
    searchQuery: 'Daddy Yankee Gasolina',
  };
  assert.equal(evaluateAnswer('artist', 'Daddi yanki', daddyYankee), true);
  assert.equal(evaluateAnswer('artist', 'dady yankee', daddyYankee), true);
  assert.equal(evaluateAnswer('artist', 'dadi yanqui', daddyYankee), true);
  assert.equal(evaluateAnswer('artist', 'Bad Bunny', daddyYankee), false);

  const britney: SongEntry = {
    id: 'test-bs',
    title: 'Toxic',
    artist: 'Britney Spears',
    year: 2003,
    packs: ['international'],
    searchQuery: 'Britney Spears Toxic',
  };
  assert.equal(evaluateAnswer('artist', 'Britni Spirs', britney), true);
  assert.equal(evaluateAnswer('artist', 'Lady Gaga', britney), false);

  const rihanna: SongEntry = {
    id: 'test-ri',
    title: 'Umbrella',
    artist: 'Rihanna',
    year: 2007,
    packs: ['international'],
    searchQuery: 'Rihanna Umbrella',
  };
  assert.equal(evaluateAnswer('artist', 'Riana', rihanna), true);
  assert.equal(evaluateAnswer('artist', 'Shakira', rihanna), false);

  const sheeran: SongEntry = {
    id: 'test-ed',
    title: 'Shape of You',
    artist: 'Ed Sheeran',
    year: 2017,
    packs: ['international'],
    searchQuery: 'Ed Sheeran Shape of You',
  };
  assert.equal(evaluateAnswer('artist', 'Ed Shiran', sheeran), true);
  assert.equal(evaluateAnswer('artist', 'Coldplay', sheeran), false);

  // Strict matcher must reject changed/dropped words even if partially similar
  const hotel: SongEntry = {
    id: 'test-strict',
    title: 'Sweet Child o Mine',
    artist: 'Guns N Roses',
    year: 1987,
    packs: ['rock'],
    searchQuery: 'Guns N Roses Sweet Child o Mine',
  };
  assert.equal(evaluateAnswer('title', 'Sweet Child', hotel), false);
  assert.equal(evaluateAnswer('title', 'Sweet Boy o Mine', hotel), false);
  assert.equal(evaluateAnswer('artist', 'Guns Roses', hotel), true);
  assert.equal(evaluateAnswer('artist', 'Guns N Flowers', hotel), false);
});

test('sanitizeChatText strips control/bidi chars, collapses whitespace, and caps length', () => {
  assert.equal(sanitizeChatText('  Hola\n\tmundo\u0000!  '), 'Hola mundo !');
  assert.equal(sanitizeChatText('texto\u202Eoculto'), 'texto oculto');
  assert.equal(sanitizeChatText('   \n\t  '), '');
  assert.equal(sanitizeChatText(12345), '');
  assert.equal(sanitizeChatText('a'.repeat(300)).length, 200);
  // Plain text like HTML tags is preserved as inert string (React escapes on render)
  assert.equal(sanitizeChatText('<script>alert(1)</script>'), '<script>alert(1)</script>');
});

test('win modes (one_line, two_lines, full_card) and 1-away alerts work accurately', () => {
  const card = generateBalancedBingoCard(MODE_CATEGORIES.expert);

  // Mark 4 cells of row 0 -> 1 away from one_line!
  for (let c = 0; c < 4; c++) card.cells[0][c].marked = true;
  assert.equal(isOneAwayFromBingo(card, 'one_line'), true);
  assert.equal(checkCardWin(card, 'one_line').won, false);

  // Complete row 0 -> wins one_line, NOT two_lines
  card.cells[0][4].marked = true;
  assert.equal(checkCardWin(card, 'one_line').won, true);
  assert.equal(checkCardWin(card, 'two_lines').won, false);

  // Mark 4 cells of col 0 (cell 0,0 already marked -> mark r=1,2,3) -> 1 away from two_lines!
  for (let r = 1; r <= 3; r++) card.cells[r][0].marked = true;
  assert.equal(isOneAwayFromBingo(card, 'two_lines'), true);

  // Complete col 0 -> wins two_lines, NOT full_card
  card.cells[4][0].marked = true;
  assert.equal(checkCardWin(card, 'two_lines').won, true);
  assert.equal(checkCardWin(card, 'full_card').won, false);
});

test('isChatSpoiler blocks title, artist and exact year during active round', () => {
  const song: SongEntry = {
    id: 'sp-1',
    title: 'Bohemian Rhapsody',
    artist: 'Queen',
    year: 1975,
    packs: ['rock'],
    searchQuery: 'Queen Bohemian Rhapsody',
  };
  assert.equal(isChatSpoiler('Bohemian Rhapsody', 'exact_year', song), true);
  assert.equal(isChatSpoiler('es de Queen clarisimo', 'title', song), true);
  assert.equal(isChatSpoiler('yo diria 1975', 'exact_year', song), true);
  assert.equal(isChatSpoiler('temazo jaja', 'title', song), false);
});

test('evaluateAnswer accepts distinctive solo artist surnames but rejects first names or band nouns', () => {
  const bisbal: SongEntry = {
    id: 'test-bisbal',
    title: 'Ave María',
    artist: 'David Bisbal',
    year: 2002,
    packs: ['spanish'],
    searchQuery: 'David Bisbal Ave Maria',
  };
  assert.equal(evaluateAnswer('artist', 'Bisbal', bisbal), true);
  assert.equal(evaluateAnswer('artist', 'bisval', bisbal), true);
  assert.equal(evaluateAnswer('artist', 'David', bisbal), false);

  const mj: SongEntry = {
    id: 'test-mj',
    title: 'Billie Jean',
    artist: 'Michael Jackson',
    year: 1983,
    packs: ['international'],
    searchQuery: 'Michael Jackson Billie Jean',
  };
  assert.equal(evaluateAnswer('artist', 'Jackson', mj), true);
  assert.equal(evaluateAnswer('artist', 'Michael', mj), false);

  const sanz: SongEntry = {
    id: 'test-sanz',
    title: 'Corazón partío',
    artist: 'Alejandro Sanz',
    year: 1997,
    packs: ['spanish'],
    searchQuery: 'Alejandro Sanz Corazon partio',
  };
  assert.equal(evaluateAnswer('artist', 'Sanz', sanz), true);
  assert.equal(evaluateAnswer('artist', 'Alejandro', sanz), false);

  const spice: SongEntry = {
    id: 'test-sg',
    title: 'Wannabe',
    artist: 'Spice Girls',
    year: 1996,
    packs: ['international'],
    searchQuery: 'Spice Girls Wannabe',
  };
  assert.equal(evaluateAnswer('artist', 'Girls', spice), false);
});

test('special pack categories evaluate work titles, lead stars, format, country and game origin', async () => {
  const { SONGS, SONG_BY_ID } = await import('../data/songs.js');
  const { SPECIAL_SONG_META } = await import('../data/specialMeta.js');
  const { getCategoriesForRoom } = await import('@bingo-musical/shared');

  // Verify every song in every special pack has curated metadata
  for (const pack of ['disney', 'anime', 'videogames', 'movies', 'soundtracks'] as const) {
    const list = SONGS.filter((s) => s.packs.includes(pack));
    assert.ok(list.length >= 30, `Pack ${pack} should have >= 30 songs`);
    for (const song of list) {
      const meta = SPECIAL_SONG_META[song.id];
      assert.ok(meta?.workTitle, `Missing specialMeta.workTitle for ${song.id} (${song.title})`);
      if (pack === 'soundtracks') {
        assert.ok(meta.leadStar, `Missing leadStar for soundtrack ${song.id} (${song.title})`);
      }
      if (pack === 'videogames') {
        assert.ok(meta.gameOrigin, `Missing gameOrigin for videogame ${song.id} (${song.title})`);
      }
    }
  }

  // Verify tailored categories exclude 'artist' for all special packs
  for (const pack of ['disney', 'anime', 'videogames', 'movies', 'soundtracks'] as const) {
    assert.equal(getCategoriesForRoom('expert', [pack]).includes('artist'), false);
    assert.equal(getCategoriesForRoom('easy', [pack]).includes('artist'), false);
    assert.equal(getCategoriesForRoom('expert', [pack]).length, 5);
    assert.equal(getCategoriesForRoom('easy', [pack]).length, 5);
  }

  // Spot check answer evaluation
  const titanic = SONG_BY_ID.get('mov-12')!;
  assert.equal(evaluateAnswer('work_title', 'Titanic', titanic), true);
  assert.equal(evaluateAnswer('lead_star', 'DiCaprio', titanic), true);
  assert.equal(evaluateAnswer('lead_star', 'Kate Winslet', titanic), true);
  assert.equal(evaluateAnswer('production_country', 'us', titanic), true);
  assert.equal(evaluateAnswer('media_format', 'movie', titanic), true);
  assert.equal(evaluateAnswer('media_format', 'series', titanic), false);

  const casaDePapel = SONG_BY_ID.get('mov-33')!;
  assert.equal(evaluateAnswer('media_format', 'series', casaDePapel), true);
  assert.equal(evaluateAnswer('production_country', 'eu', casaDePapel), true);

  const mario = SONG_BY_ID.get('vg-17')!;
  assert.equal(evaluateAnswer('game_title', 'Super Mario', mario), true);
  assert.equal(evaluateAnswer('game_origin', 'nintendo', mario), true);
  assert.equal(evaluateAnswer('game_origin', 'playstation', mario), false);

  const dragonBall = SONG_BY_ID.get('ani-02')!;
  assert.equal(evaluateAnswer('anime_title', 'Bola de Dragon Z', dragonBall), true);

  // Verify the 4 new special packs (eurovision, classical, tv_spain, christmas)
  for (const pack of ['eurovision', 'classical', 'tv_spain', 'christmas'] as const) {
    const list = SONGS.filter((s) => s.packs.includes(pack));
    assert.ok(list.length >= 40, `Pack ${pack} should have >= 40 iconic songs`);
    assert.equal(getCategoriesForRoom('expert', [pack]).length, 5);
    assert.equal(getCategoriesForRoom('easy', [pack]).length, 5);
    assert.equal(getCategoriesForRoom('expert', [pack]).includes('artist'), false);
    for (const song of list) {
      const meta = SPECIAL_SONG_META[song.id];
      assert.ok(meta, `Missing specialMeta for ${pack} song ${song.id} (${song.title})`);
      if (pack === 'eurovision') assert.ok(meta.eurovisionCountry, `Missing eurovisionCountry for ${song.id}`);
      if (pack === 'classical') assert.ok(meta.classicalCentury && meta.composerCountry, `Missing classical meta for ${song.id}`);
      if (pack === 'christmas') assert.ok(meta.christmasKind && meta.christmasLang, `Missing christmas meta for ${song.id}`);
    }
  }

  // Verify all 12 standard packs have >= 100 songs and zero catalog duplicates
  const seenPairs = new Set<string>();
  for (const s of SONGS) {
    const key = `${s.title}|${s.artist}`.toLowerCase().replace(/[^a-z0-9|]/g, '');
    assert.equal(seenPairs.has(key), false, `Duplicate song in catalog: ${s.id} (${s.title} - ${s.artist})`);
    seenPairs.add(key);
  }
  for (const pack of [
    'international', 'spanish', 'pop', 'fiesta', 'retro80s90s', 'retro2000s',
    'rock', 'urbano', 'dance', 'indie_es', 'classics60s70s', 'ballads',
  ] as const) {
    const count = SONGS.filter((s) => s.packs.includes(pack)).length;
    assert.ok(count >= 100, `Standard pack ${pack} should have >= 100 songs, got ${count}`);
  }

  const waterloo = SONG_BY_ID.get('eur-01')!;
  assert.equal(evaluateAnswer('eurovision_country', 'Suecia', waterloo), true);
  assert.equal(evaluateAnswer('eurovision_country', 'Sweden', waterloo), true);
  assert.equal(evaluateAnswer('eurovision_winner', 'yes', waterloo), true);

  const fifth = SONG_BY_ID.get('cla-01')!;
  assert.equal(evaluateAnswer('composer', 'Beethoven', fifth), true);
  assert.equal(evaluateAnswer('classical_century', '19', fifth), true);
  assert.equal(evaluateAnswer('composer_country', 'de_at', fifth), true);
  assert.equal(evaluateAnswer('before_1850', 'before', fifth), true);

  const grandPrix = SONG_BY_ID.get('tv-07')!;
  assert.equal(evaluateAnswer('work_title', 'Grand Prix', grandPrix), true);
  assert.equal(evaluateAnswer('tv_kind', 'show', grandPrix), true);

  const mariah = SONG_BY_ID.get('xms-01')!;
  assert.equal(evaluateAnswer('christmas_kind', 'pop', mariah), true);
  assert.equal(evaluateAnswer('christmas_lang', 'en', mariah), true);
});
