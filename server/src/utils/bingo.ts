import type {
  BingoCard,
  BingoCell,
  CategoryId,
  WinMode,
  WinningLine,
} from '@bingo-musical/shared';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generates a fair, randomized 5x5 Bingo card.
 * Starts from a randomized Latin Square (every row/col has all 5 categories once),
 * and when 'exact_year' is present, replaces 2 randomly selected 'exact_year' cells
 * with distinct easier categories from the set. That way every player gets the exact
 * same odds (3 exact_year cells) while 2 rows and 2 columns contain NO exact_year
 * and have a duplicated category instead.
 */
export function generateBalancedBingoCard(categories: CategoryId[]): BingoCard {
  if (categories.length !== 5) {
    throw new Error(`Expected 5 categories, got ${categories.length}`);
  }

  const steps = [1, 2, 3, 4];
  const step = steps[Math.floor(Math.random() * steps.length)];

  const symbolPerm = shuffle(categories);
  const rowPerm = shuffle([0, 1, 2, 3, 4]);
  const colPerm = shuffle([0, 1, 2, 3, 4]);
  const transpose = Math.random() < 0.5;

  const cells: BingoCell[][] = [];
  for (let r = 0; r < 5; r++) {
    const rowCells: BingoCell[] = [];
    for (let c = 0; c < 5; c++) {
      const rr = transpose ? colPerm[c] : rowPerm[r];
      const cc = transpose ? rowPerm[r] : colPerm[c];
      const symbolIndex = (rr * step + cc) % 5;
      rowCells.push({
        row: r,
        col: c,
        category: symbolPerm[symbolIndex],
        marked: false,
      });
    }
    cells.push(rowCells);
  }

  if (categories.includes('exact_year')) {
    const exactCells: BingoCell[] = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (cells[r][c].category === 'exact_year') {
          exactCells.push(cells[r][c]);
        }
      }
    }
    const others = shuffle(categories.filter((cat) => cat !== 'exact_year'));
    const toReplace = shuffle(exactCells).slice(0, 2);
    toReplace.forEach((cell, idx) => {
      cell.category = others[idx % others.length];
    });
  }

  return { cells };
}

/**
 * Returns ALL completed horizontal rows and vertical columns (NO diagonals).
 */
export function findCompletedLines(card: BingoCard): WinningLine[] {
  const lines: WinningLine[] = [];

  for (let r = 0; r < 5; r++) {
    if (card.cells[r].every((cell) => cell.marked)) {
      lines.push({ type: 'row', index: r });
    }
  }

  for (let c = 0; c < 5; c++) {
    let allMarked = true;
    for (let r = 0; r < 5; r++) {
      if (!card.cells[r][c].marked) {
        allMarked = false;
        break;
      }
    }
    if (allMarked) {
      lines.push({ type: 'col', index: c });
    }
  }

  return lines;
}

/**
 * Checks for the first winning horizontal row or vertical column (NO diagonals).
 */
export function findWinningLine(card: BingoCard): WinningLine | null {
  return findCompletedLines(card)[0] ?? null;
}

export function checkCardWin(
  card: BingoCard,
  winMode: WinMode
): { won: boolean; lines: WinningLine[] } {
  const lines = findCompletedLines(card);
  if (winMode === 'full_card') {
    const { markedCount } = getCardProgress(card);
    return { won: markedCount === 25, lines };
  }
  if (winMode === 'two_lines') {
    return { won: lines.length >= 2, lines };
  }
  return { won: lines.length >= 1, lines };
}

export function isOneAwayFromBingo(card: BingoCard, winMode: WinMode): boolean {
  const { markedCount, bestLineCount } = getCardProgress(card);
  const completed = findCompletedLines(card);

  if (winMode === 'full_card') {
    return markedCount === 24;
  }

  if (winMode === 'one_line') {
    return completed.length === 0 && bestLineCount === 4;
  }

  // two_lines: needs 1 line already completed AND at least one other line with 4/5
  if (completed.length !== 1) return false;
  for (let r = 0; r < 5; r++) {
    const count = card.cells[r].filter((cell) => cell.marked).length;
    if (count === 4) return true;
  }
  for (let c = 0; c < 5; c++) {
    let count = 0;
    for (let r = 0; r < 5; r++) {
      if (card.cells[r][c].marked) count++;
    }
    if (count === 4) return true;
  }
  return false;
}

export function getCardProgress(card: BingoCard): {
  markedCount: number;
  bestLineCount: number;
  completedLinesCount: number;
} {
  let markedCount = 0;
  let bestLineCount = 0;
  let completedLinesCount = 0;

  for (let r = 0; r < 5; r++) {
    let rowCount = 0;
    for (let c = 0; c < 5; c++) {
      if (card.cells[r][c].marked) {
        markedCount++;
        rowCount++;
      }
    }
    if (rowCount === 5) completedLinesCount++;
    if (rowCount > bestLineCount) bestLineCount = rowCount;
  }

  for (let c = 0; c < 5; c++) {
    let colCount = 0;
    for (let r = 0; r < 5; r++) {
      if (card.cells[r][c].marked) colCount++;
    }
    if (colCount === 5) completedLinesCount++;
    if (colCount > bestLineCount) bestLineCount = colCount;
  }

  return { markedCount, bestLineCount, completedLinesCount };
}

export function getOneAwayCategory(
  card: BingoCard,
  winMode: WinMode
): CategoryId | null {
  if (!isOneAwayFromBingo(card, winMode)) return null;

  if (winMode === 'full_card') {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (!card.cells[r][c].marked) return card.cells[r][c].category;
      }
    }
    return null;
  }

  for (let r = 0; r < 5; r++) {
    const unmarked = card.cells[r].filter((cell) => !cell.marked);
    if (unmarked.length === 1) return unmarked[0].category;
  }
  for (let c = 0; c < 5; c++) {
    const unmarked: BingoCell[] = [];
    for (let r = 0; r < 5; r++) {
      if (!card.cells[r][c].marked) unmarked.push(card.cells[r][c]);
    }
    if (unmarked.length === 1) return unmarked[0].category;
  }
  return null;
}

export function hasUnmarkedCategoryCell(
  card: BingoCard,
  category: CategoryId
): boolean {
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const cell = card.cells[r][c];
      if (cell.category === category && !cell.marked) {
        return true;
      }
    }
  }
  return false;
}
