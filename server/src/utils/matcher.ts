import type { CategoryId } from '@bingo-musical/shared';
import type { SongEntry } from '../data/songs.js';
import { getSpecialMeta } from '../data/specialMeta.js';

const LEADING_ARTICLES = /^(the|el|la|los|las|un|una|a|an)\s+/i;

export function normalizeAnswerText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // Remove parentheticals like "(Remastered)" or "(feat. X)"
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    // Common connectors
    .replace(/\b(feat\.?|ft\.?|featuring)\b.*/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/['’`´]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(LEADING_ARTICLES, '')
    .trim();
}

/**
 * Phonetic normalization tailored for Spanish speakers typing English & Spanish
 * song titles / artist names fast on mobile (e.g. "Daddi yanki" -> "Daddy Yankee",
 * "Riana" -> "Rihanna", "Britni Spirs" -> "Britney Spears", "Ed Shiran" -> "Ed Sheeran").
 */
export function phoneticNormalize(input: string): string {
  let s = normalizeAnswerText(input);
  if (!s) return '';

  // Common digraphs & silent letters
  s = s
    .replace(/ph/g, 'f')
    .replace(/sh/g, 's')
    .replace(/th/g, 't')
    .replace(/rh/g, 'r')
    .replace(/ch/g, 'x') // preserve ch sound distinct from silent h
    .replace(/h/g, '') // drop silent h (Rihanna -> riana, Bohemian -> boemian)
    .replace(/x/g, 'ch');

  // English vowel clusters that map to Spanish "i" / "u"
  s = s
    .replace(/ee/g, 'i')
    .replace(/ea/g, 'i')
    .replace(/ey/g, 'i')
    .replace(/ie/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/y/g, 'i');

  // Spanish / English consonant equivalences
  s = s
    .replace(/ck/g, 'k')
    .replace(/qu/g, 'k')
    .replace(/q/g, 'k')
    .replace(/c(?=[ei])/g, 's')
    .replace(/c/g, 'k')
    .replace(/z/g, 's')
    .replace(/v/g, 'b')
    .replace(/w/g, 'u');

  // Collapse repeated letters ("daddy" -> "dadi", "billie" -> "bili", "metallica" -> "metalika")
  s = s.replace(/([a-z0-9])\1+/g, '$1');

  return s.replace(/\s+/g, ' ').trim();
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

function isFuzzyTextMatch(rawInput: string, candidates: string[]): boolean {
  const normInput = normalizeAnswerText(rawInput);
  if (!normInput || normInput.length < 2) return false;

  const compactInput = normInput.replace(/\s+/g, '');
  const phonInput = phoneticNormalize(rawInput);
  const phonCompactInput = phonInput.replace(/\s+/g, '');

  for (const candidate of candidates) {
    const normCand = normalizeAnswerText(candidate);
    if (!normCand) continue;

    if (normInput === normCand) return true;

    const compactCand = normCand.replace(/\s+/g, '');
    if (compactInput === compactCand) return true;

    // Also compare stripping "and"/"y"/"n" for band names like "Guns N Roses" vs "Guns and Roses"
    const stripAndInput = normInput.replace(/\b(and|y|n)\b/g, '').replace(/\s+/g, '');
    const stripAndCand = normCand.replace(/\b(and|y|n)\b/g, '').replace(/\s+/g, '');
    if (stripAndInput.length >= 3 && stripAndInput === stripAndCand) return true;

    // Standard Levenshtein tolerance
    const maxLen = Math.max(normInput.length, normCand.length);
    const dist = levenshtein(normInput, normCand);

    let allowed = 0;
    if (maxLen >= 4 && maxLen <= 6) allowed = 1;
    else if (maxLen >= 7 && maxLen <= 10) allowed = 2;
    else if (maxLen >= 11) allowed = Math.max(3, Math.floor(maxLen * 0.28));

    if (dist <= allowed) return true;

    const compactDist = levenshtein(compactInput, compactCand);
    const compactMax = Math.max(compactInput.length, compactCand.length);
    if (compactMax >= 4 && compactDist <= allowed) return true;

    // Phonetic matching (catches "Daddi yanki" == "Daddy Yankee", "Riana" == "Rihanna", etc.)
    const phonCand = phoneticNormalize(candidate);
    const phonCompactCand = phonCand.replace(/\s+/g, '');
    if (phonCompactInput.length >= 3 && phonCompactCand.length >= 3) {
      if (phonInput === phonCand || phonCompactInput === phonCompactCand) {
        return true;
      }

      const phonMax = Math.max(phonCompactInput.length, phonCompactCand.length);
      const phonMin = Math.min(phonCompactInput.length, phonCompactCand.length);
      // Guard length ratio so very short guesses don't match long titles
      if (phonMin / phonMax >= 0.6) {
        const phonDist = levenshtein(phonCompactInput, phonCompactCand);
        const phonAllowed =
          phonMax >= 9 ? 2 : phonMax >= 5 ? 1 : 0;
        if (phonDist <= phonAllowed) return true;
      }
    }
  }

  return false;
}

// Words that are NOT distinctive solo-artist surnames (common first names, band nouns, generic words)
const NON_SURNAME_WORDS = new Set([
  'john', 'david', 'michael', 'carlos', 'martin', 'mark', 'paul', 'luis', 'juan', 'jose',
  'james', 'robert', 'george', 'frank', 'chris', 'alex', 'alejandro', 'daniel', 'enrique',
  'girls', 'boys', 'band', 'club', 'park', 'day', 'roses', 'stones', 'dragons', 'monkeys',
  'stripes', 'peas', 'kings', 'queens', 'minds', 'fears', 'cell', 'mode', 'cure', 'verve',
  'nuts', 'gnu', 'project', 'generation', 'horizon', 'belts', 'unlimited', 'police', 'eagles',
  'clash', 'oasis', 'muse', 'blur', 'queen', 'king', 'bunny', 'lady', 'bad', 'daddy', 'don',
  'fire', 'wind', 'earth', 'water', 'world', 'life', 'night', 'light', 'love', 'hero', 'star',
  'rock', 'pop', 'house', 'time', 'zone', 'one', 'two', 'fox', 'tin', 'ice', 'sky', 'sun',
  'silencio', 'loco', 'palo', 'rio', 'zona', 'uno', 'sol', 'mar', 'luna', 'vida', 'amor',
  'noche', 'dia', 'cielo', 'fuego', 'tierra', 'gogh', 'trogloditas', 'dinarama', 'fitipaldis',
  'news', 'blackhearts',
]);

const GROUP_LEADERS = new Set(['the', 'los', 'las', 'el', 'la']);

function extractDistinctiveSurnames(artistNames: string[]): string[] {
  const surnames: string[] = [];
  for (const raw of artistNames) {
    const lower = raw.toLowerCase().trim();
    // Skip duos/collaborations or explicit bands starting with articles
    if (/[&+]/.test(lower) || /\b(and|y|feat\.?|ft\.?)\b/.test(lower)) continue;
    const rawFirst = lower.split(/\s+/)[0];
    if (GROUP_LEADERS.has(rawFirst)) continue;

    const norm = normalizeAnswerText(raw);
    const words = norm.split(' ').filter(Boolean);
    // Solo artist pattern: 2 or 3 words (e.g., "David Bisbal", "Alejandro Sanz", "Ray Parker Jr")
    if (words.length < 2 || words.length > 3) continue;

    const filtered = words.filter((w) => w !== 'jr' && w !== 'sr');
    if (filtered.length < 2) continue;

    const last = filtered[filtered.length - 1];
    if (last.length >= 4 && !NON_SURNAME_WORDS.has(last)) {
      surnames.push(last);
    }
  }
  return surnames;
}

export function evaluateAnswer(
  category: CategoryId,
  rawAnswer: string,
  song: SongEntry
): boolean {
  const trimmed = (rawAnswer ?? '').trim();
  if (!trimmed) return false;

  switch (category) {
    case 'title': {
      const candidates = [song.title, ...(song.titleAliases ?? [])];
      const rawNoParens = song.title.replace(/[()]/g, ' ');
      if (rawNoParens !== song.title) candidates.push(rawNoParens);
      return isFuzzyTextMatch(trimmed, candidates);
    }

    case 'artist': {
      const candidates = [song.artist, ...(song.artistAliases ?? [])];
      if (isFuzzyTextMatch(trimmed, candidates)) return true;

      // Also accept a distinctive solo-artist surname (e.g. "Bisbal" for "David Bisbal"),
      // while rejecting generic first names alone (e.g. "David").
      const surnames = extractDistinctiveSurnames(candidates);
      if (surnames.length > 0 && isFuzzyTextMatch(trimmed, surnames)) {
        return true;
      }
      return false;
    }

    case 'exact_year': {
      const parsed = Number.parseInt(trimmed, 10);
      return Number.isFinite(parsed) && parsed === song.year;
    }

    case 'year_pm2': {
      const parsed = Number.parseInt(trimmed, 10);
      return Number.isFinite(parsed) && Math.abs(parsed - song.year) <= 2;
    }

    case 'year_pm3': {
      const parsed = Number.parseInt(trimmed, 10);
      return Number.isFinite(parsed) && Math.abs(parsed - song.year) <= 3;
    }

    case 'year_pm4': {
      const parsed = Number.parseInt(trimmed, 10);
      return Number.isFinite(parsed) && Math.abs(parsed - song.year) <= 4;
    }

    case 'decade': {
      const match = trimmed.match(/\d{2,4}/);
      if (!match) return false;
      let val = Number.parseInt(match[0], 10);
      if (val < 100) {
        val = val >= 40 ? 1900 + val : 2000 + val;
      }
      const guessedDecade = Math.floor(val / 10) * 10;
      const songDecade = Math.floor(song.year / 10) * 10;
      return guessedDecade === songDecade;
    }

    case 'before_2000': {
      const norm = trimmed.toLowerCase();
      const isBefore = song.year < 2000;
      if (norm === 'before' || norm === 'antes' || norm === '<2000') {
        return isBefore;
      }
      if (norm === 'after' || norm === 'despues' || norm === 'después' || norm === '>=2000') {
        return !isBefore;
      }
      return false;
    }

    case 'work_title':
    case 'anime_title':
    case 'game_title': {
      const meta = getSpecialMeta(song);
      const candidates = [meta.workTitle, ...(meta.workAliases ?? [])];
      if (meta.workTitle.includes('/')) {
        for (const part of meta.workTitle.split('/')) {
          if (part.trim()) candidates.push(part.trim());
        }
      }
      return isFuzzyTextMatch(trimmed, candidates);
    }

    case 'lead_star': {
      const meta = getSpecialMeta(song);
      const candidates: string[] = [];
      if (meta.leadStar) {
        candidates.push(meta.leadStar);
        if (meta.leadStar.includes('/')) {
          for (const part of meta.leadStar.split('/')) {
            if (part.trim()) candidates.push(part.trim());
          }
        }
      }
      if (meta.leadAliases) {
        candidates.push(...meta.leadAliases);
      }
      if (candidates.length === 0) return false;
      if (isFuzzyTextMatch(trimmed, candidates)) return true;

      const surnames = extractDistinctiveSurnames(candidates);
      if (surnames.length > 0 && isFuzzyTextMatch(trimmed, surnames)) {
        return true;
      }
      return false;
    }

    case 'media_format': {
      const meta = getSpecialMeta(song);
      const expected = meta.mediaFormat ?? 'movie';
      const norm = trimmed.toLowerCase();
      if (norm === 'movie' || norm === 'pelicula' || norm === 'película' || norm === 'cine') {
        return expected === 'movie';
      }
      if (norm === 'series' || norm === 'serie' || norm === 'tv') {
        return expected === 'series';
      }
      return false;
    }

    case 'production_country': {
      const meta = getSpecialMeta(song);
      const accepted = meta.acceptedCountries ?? [meta.country ?? 'us'];
      const norm = trimmed.toLowerCase();
      return accepted.includes(norm as 'us' | 'uk' | 'eu' | 'other');
    }

    case 'game_origin': {
      const meta = getSpecialMeta(song);
      const accepted = meta.acceptedGameOrigins ?? [meta.gameOrigin ?? 'pc_multi'];
      const norm = trimmed.toLowerCase();
      return accepted.includes(norm as 'nintendo' | 'playstation' | 'japan' | 'pc_multi');
    }

    case 'eurovision_country': {
      const meta = getSpecialMeta(song);
      const candidates = [
        ...(meta.eurovisionCountry ? [meta.eurovisionCountry] : []),
        ...(meta.eurovisionCountryAliases ?? []),
      ];
      if (candidates.length === 0) return false;
      return isFuzzyTextMatch(trimmed, candidates);
    }

    case 'eurovision_winner': {
      const meta = getSpecialMeta(song);
      const won = Boolean(meta.eurovisionWinner);
      const norm = trimmed.toLowerCase();
      if (norm === 'yes' || norm === 'si' || norm === 'sí' || norm === 'winner' || norm === 'gano' || norm === 'ganó') {
        return won;
      }
      if (norm === 'no' || norm === 'non_winner') {
        return !won;
      }
      return false;
    }

    case 'composer': {
      const candidates = [song.artist, ...(song.artistAliases ?? [])];
      if (isFuzzyTextMatch(trimmed, candidates)) return true;
      const surnames = extractDistinctiveSurnames(candidates);
      if (surnames.length > 0 && isFuzzyTextMatch(trimmed, surnames)) {
        return true;
      }
      return false;
    }

    case 'classical_century': {
      const meta = getSpecialMeta(song);
      const accepted = meta.acceptedCenturies ?? [meta.classicalCentury ?? '19'];
      const norm = trimmed.toLowerCase();
      return accepted.includes(norm as '17' | '18' | '19' | '20');
    }

    case 'composer_country': {
      const meta = getSpecialMeta(song);
      const accepted = meta.acceptedComposerCountries ?? [meta.composerCountry ?? 'de_at'];
      const norm = trimmed.toLowerCase();
      return accepted.includes(norm as 'de_at' | 'it' | 'fr' | 'other');
    }

    case 'before_1850': {
      const norm = trimmed.toLowerCase();
      const isBefore = song.year < 1850;
      if (norm === 'before' || norm === 'antes' || norm === '<1850') {
        return isBefore;
      }
      if (norm === 'after' || norm === 'despues' || norm === 'después' || norm === '>=1850') {
        return !isBefore;
      }
      return false;
    }

    case 'tv_kind': {
      const meta = getSpecialMeta(song);
      const expected = meta.tvKind ?? 'series';
      const norm = trimmed.toLowerCase();
      if (norm === 'series' || norm === 'serie') return expected === 'series';
      if (norm === 'show' || norm === 'programa' || norm === 'concurso') return expected === 'show';
      return false;
    }

    case 'christmas_kind': {
      const meta = getSpecialMeta(song);
      const expected = meta.christmasKind ?? 'pop';
      const norm = trimmed.toLowerCase();
      if (norm === 'pop' || norm === 'moderno') return expected === 'pop';
      if (norm === 'carol' || norm === 'villancico' || norm === 'clasico') return expected === 'carol';
      return false;
    }

    case 'christmas_lang': {
      const meta = getSpecialMeta(song);
      const expected = meta.christmasLang ?? 'en';
      const norm = trimmed.toLowerCase();
      if (norm === 'es' || norm === 'espanol' || norm === 'español') return expected === 'es';
      if (norm === 'en' || norm === 'ingles' || norm === 'inglés' || norm === 'english') return expected === 'en';
      return false;
    }
  }
}
