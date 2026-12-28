import type { CategoryId } from '@bingo-musical/shared';
import type { SongEntry } from '../data/songs.js';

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
      return isFuzzyTextMatch(trimmed, candidates);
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
  }
}
