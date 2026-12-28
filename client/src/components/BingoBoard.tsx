import React from 'react';
import { Check, Sparkles } from 'lucide-react';
import {
  CATEGORIES,
  MODE_CATEGORIES,
  type BingoCard,
  type CategoryId,
  type DifficultyMode,
  type WinningLine,
} from '@bingo-musical/shared';

interface BingoBoardProps {
  card: BingoCard;
  difficulty: DifficultyMode;
  selectableCategory?: CategoryId | null;
  winningLine?: WinningLine | null;
  onSelectCell?: (row: number, col: number) => void;
  compact?: boolean;
  showLegend?: boolean;
}

export const BingoBoard: React.FC<BingoBoardProps> = ({
  card,
  difficulty,
  selectableCategory = null,
  winningLine = null,
  onSelectCell,
  compact = false,
  showLegend = true,
}) => {
  const activeCategories = MODE_CATEGORIES[difficulty];

  const isCellInWinningLine = (r: number, c: number) => {
    if (!winningLine) return false;
    return winningLine.type === 'row'
      ? winningLine.index === r
      : winningLine.index === c;
  };

  return (
    <div className="w-full">
      {selectableCategory && (
        <div
          className="mb-3 flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-center text-sm font-bold text-white shadow-lg"
          style={{
            backgroundColor: `${CATEGORIES[selectableCategory].colorHex}33`,
            borderColor: CATEGORIES[selectableCategory].colorHex,
          }}
        >
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>
            ¡Acertaste! Toca una casilla{' '}
            <span className="underline">
              {CATEGORIES[selectableCategory].label}
            </span>{' '}
            para tacharla
          </span>
        </div>
      )}

      <div
        className={`grid grid-cols-5 ${
          compact ? 'gap-1.5' : 'gap-2'
        } rounded-2xl bg-white/5 p-2.5 border border-white/10 shadow-xl`}
      >
        {card.cells.map((row, r) =>
          row.map((cell, c) => {
            const meta = CATEGORIES[cell.category];
            const canTap =
              Boolean(selectableCategory) &&
              cell.category === selectableCategory &&
              !cell.marked &&
              Boolean(onSelectCell);
            const inWinLine = isCellInWinningLine(r, c);

            return (
              <button
                key={`${r}-${c}`}
                type="button"
                disabled={!canTap}
                onClick={() => canTap && onSelectCell?.(r, c)}
                className={`relative aspect-square flex flex-col items-center justify-center rounded-xl border-2 transition-all ${
                  canTap
                    ? 'cell-selectable cursor-pointer scale-[1.03] active:scale-95 z-10'
                    : 'cursor-default'
                } ${
                  inWinLine
                    ? 'ring-2 ring-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.7)]'
                    : ''
                }`}
                style={{
                  backgroundColor: cell.marked
                    ? meta.colorHex
                    : canTap
                    ? `${meta.colorHex}55`
                    : `${meta.colorHex}26`,
                  borderColor: inWinLine
                    ? '#fde047'
                    : cell.marked || canTap
                    ? meta.colorHex
                    : `${meta.colorHex}66`,
                  opacity:
                    selectableCategory && !canTap && !cell.marked ? 0.45 : 1,
                }}
              >
                {cell.marked ? (
                  <>
                    <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-black/35 text-white shadow-inner">
                      <Check className="h-5 w-5 stroke-[3]" />
                    </div>
                    {!compact && (
                      <span className="mt-0.5 text-[9px] font-extrabold uppercase tracking-tight text-white/90 leading-none">
                        {meta.shortLabel}
                      </span>
                    )}
                  </>
                ) : (
                  <span
                    className={`px-0.5 text-center font-extrabold uppercase leading-tight ${
                      compact ? 'text-[9px]' : 'text-[10px] sm:text-xs'
                    } ${canTap ? 'text-white' : 'text-white/85'}`}
                  >
                    {meta.shortLabel}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      {showLegend && (
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
          {activeCategories.map((catId) => {
            const cat = CATEGORIES[catId];
            return (
              <span
                key={catId}
                className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-white/75 border border-white/10"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: cat.colorHex }}
                />
                {cat.label}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
};
