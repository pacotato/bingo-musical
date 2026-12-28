import type { BingoCard, BingoCell, CategoryId, WinningLine } from '@bingo-musical/shared';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generates a mathematically fair 5x5 Bingo card using a randomized Latin Square.
 * Every row and every column contains each of the 5 categories exactly once,
 * guaranteeing identical odds for every player and every possible horizontal/vertical line.
 */
export function generateBalancedBingoCard(categories: CategoryId[]): BingoCard {
  if (categories.length !== 5) {
    throw new Error(`Expected 5 categories, got ${categories.length}`);
  }

  // Pick a random cyclic shift step (1, 2, 3, or 4) — all are coprime with 5,
  // producing structurally varied Latin squares (e.g. knight-move patterns too!).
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

  return { cells };
}

/**
 * Checks for a winning horizontal row or vertical column (NO diagonals).
 */
export function findWinningLine(card: BingoCard): WinningLine | null {
  // Check rows
  for (let r = 0; r < 5; r++) {
    if (card.cells[r].every((cell) => cell.marked)) {
      return { type: 'row', index: r };
    }
  }
  // Check columns
  for (let c = 0; c < 5; c++) {
    let allMarked = true;
    for (let r = 0; r < 5; r++) {
      if (!card.cells[r][c].marked) {
        allMarked = false;
        break;
      }
    }
    if (allMarked) {
      return { type: 'col', index: c };
    }
  }
  return null;
}

export function getCardProgress(card: BingoCard): {
  markedCount: number;
  bestLineCount: number;
} {
  let markedCount = 0;
  let bestLineCount = 0;

  for (let r = 0; r < 5; r++) {
    let rowCount = 0;
    for (let c = 0; c < 5; c++) {
      if (card.cells[r][c].marked) {
        markedCount++;
        rowCount++;
      }
    }
    if (rowCount > bestLineCount) bestLineCount = rowCount;
  }

  for (let c = 0; c < 5; c++) {
    let colCount = 0;
    for (let r = 0; r < 5; r++) {
      if (card.cells[r][c].marked) colCount++;
    }
    if (colCount > bestLineCount) bestLineCount = colCount;
  }

  return { markedCount, bestLineCount };
}

export function hasUnmarkedCategoryCell(card: BingoCard, category: CategoryId): boolean {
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
