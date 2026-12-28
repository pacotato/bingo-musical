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

  for (const candidate of candidates) {
    const normCand = normalizeAnswerText(candidate);
    if (!normCand) continue;

    if (normInput === normCand) return true;

    const compactCand = normCand.replace(/\s+/g, '');
    if (compactInput === compactCand) return true;

    // Also compare stripping "and"/"y" for band names like "Guns N Roses" vs "Guns and Roses"
    const stripAndInput = normInput.replace(/\b(and|y|n)\b/g, '').replace(/\s+/g, '');
    const stripAndCand = normCand.replace(/\b(and|y|n)\b/g, '').replace(/\s+/g, '');
    if (stripAndInput.length >= 3 && stripAndInput === stripAndCand) return true;

    const maxLen = Math.max(normInput.length, normCand.length);
    const dist = levenshtein(normInput, normCand);

    // Tolerance thresholds:
    // len 2-3: exact only (already checked)
    // len 4-6: 1 typo allowed
    // len 7-11: 2 typos allowed
    // len 12+: up to ~22% edits
    let allowed = 0;
    if (maxLen >= 4 && maxLen <= 6) allowed = 1;
    else if (maxLen >= 7 && maxLen <= 11) allowed = 2;
    else if (maxLen >= 12) allowed = Math.max(2, Math.floor(maxLen * 0.22));

    if (dist <= allowed) return true;

    // Also check compact (spacing typos like "ac dc" vs "acdc" or "bohemianrhapsody")
    const compactDist = levenshtein(compactInput, compactCand);
    const compactMax = Math.max(compactInput.length, compactCand.length);
    if (compactMax >= 4 && compactDist <= allowed) return true;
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
      // Also allow full title without stripping parentheses in case alias is inside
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
      // Accept "1980", "1980s", "80s", "80", "los 80", etc.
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
