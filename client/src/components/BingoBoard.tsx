import React from 'react';
import { Check } from 'lucide-react';
import {
  CATEGORIES,
  type BingoCard,
  type CategoryId,
  type DifficultyMode,
  type WinningLine,
} from '@bingo-musical/shared';

import { audioController } from '../lib/audioPlayer';
import { useI18n } from '../lib/i18n';

interface BingoBoardProps {
  card: BingoCard;
  difficulty: DifficultyMode;
  selectableCategory?: CategoryId | null;
  winningLine?: WinningLine | null;
  winningLines?: WinningLine[];
  onSelectCell?: (row: number, col: number) => void;
  compact?: boolean;
}

export const BingoBoard: React.FC<BingoBoardProps> = ({
  card,
  selectableCategory = null,
  winningLine = null,
  winningLines = [],
  onSelectCell,
  compact = false,
}) => {
  const { t } = useI18n();
  const allWinningLines =
    winningLines.length > 0 ? winningLines : winningLine ? [winningLine] : [];

  const isCellInWinningLine = (r: number, c: number) => {
    return allWinningLines.some((line) =>
      line.type === 'row' ? line.index === r : line.index === c
    );
  };

  // Compute marked counts per row/col to guide strategic tile selection
  const showGuides = Boolean(selectableCategory);
  const rowCounts = card.cells.map((row) => row.filter((cell) => cell.marked).length);
  const colCounts = [0, 1, 2, 3, 4].map(
    (c) => card.cells.filter((row) => row[c].marked).length
  );

  return (
    <div className="w-full space-y-1.5">
      <div
        className={`grid ${
          showGuides ? 'grid-cols-[repeat(5,minmax(0,1fr))_1.15rem]' : 'grid-cols-5'
        } ${compact ? 'gap-1.5' : 'gap-2'} w-full items-center`}
      >
        {card.cells.map((row, r) => (
          <React.Fragment key={`row-${r}`}>
            {row.map((cell, c) => {
              const meta = CATEGORIES[cell.category];
              const canTap =
                Boolean(selectableCategory) &&
                cell.category === selectableCategory &&
                !cell.marked &&
                Boolean(onSelectCell);
              const inWinLine = isCellInWinningLine(r, c);
              const dimmed = Boolean(selectableCategory) && !canTap && !cell.marked;
              const completesLine =
                canTap && (rowCounts[r] === 4 || colCounts[c] === 4);

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  disabled={!canTap}
                  onClick={() => {
                    if (!canTap) return;
                    audioController.playMarkSound();
                    onSelectCell?.(r, c);
                  }}
                  className={`relative aspect-square flex flex-col items-center justify-center rounded-xl transition-all ${
                    canTap
                      ? 'cell-selectable on-color cursor-pointer scale-[1.03] active:scale-95 z-10 ring-2 ring-white'
                      : 'cursor-default'
                  } ${
                    inWinLine
                      ? 'ring-2 ring-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.55)]'
                      : ''
                  }`}
                  style={{
                    backgroundColor: cell.marked
                      ? meta.colorHex
                      : canTap
                      ? `${meta.colorHex}d9`
                      : `${meta.colorHex}24`,
                    border: inWinLine
                      ? '1.5px solid #fde047'
                      : cell.marked || canTap
                      ? `1.5px solid ${meta.colorHex}`
                      : `1px solid ${meta.colorHex}45`,
                    opacity: dimmed ? 0.34 : 1,
                  }}
                >
                  {completesLine && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[9px] font-black text-slate-950 shadow">
                      ★
                    </span>
                  )}

                  {cell.marked ? (
                    <div className="on-color flex h-7 w-7 items-center justify-center rounded-full bg-black/30 text-white">
                      <Check className="h-4 w-4 stroke-[3]" />
                    </div>
                  ) : (
                    <span
                      className={`px-0.5 text-center font-bold uppercase tracking-tight leading-tight ${
                        compact ? 'text-[9px]' : 'text-[10px]'
                      } ${canTap ? 'text-white drop-shadow-sm' : 'text-white/80'}`}
                    >
                      {t.categories[cell.category].shortLabel}
                    </span>
                  )}
                </button>
              );
            })}

            {showGuides && (
              <div
                aria-hidden="true"
                className={`text-center font-mono text-[10px] font-bold tabular-nums ${
                  rowCounts[r] >= 4
                    ? 'text-amber-300'
                    : rowCounts[r] === 3
                    ? 'text-cyan-300'
                    : 'text-white/30'
                }`}
              >
                {rowCounts[r]}
              </div>
            )}
          </React.Fragment>
        ))}
      </div>

      {showGuides && (
        <div
          aria-hidden="true"
          className={`grid grid-cols-[repeat(5,minmax(0,1fr))_1.15rem] ${
            compact ? 'gap-1.5' : 'gap-2'
          } w-full`}
        >
          {colCounts.map((cnt, c) => (
            <div
              key={`col-guide-${c}`}
              className={`text-center font-mono text-[10px] font-bold tabular-nums ${
                cnt >= 4
                  ? 'text-amber-300'
                  : cnt === 3
                  ? 'text-cyan-300'
                  : 'text-white/30'
              }`}
            >
              {cnt}
            </div>
          ))}
          <div />
        </div>
      )}
    </div>
  );
};
