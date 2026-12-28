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

  return (
    <div
      className={`grid grid-cols-5 ${
        compact ? 'gap-1.5' : 'gap-2'
      } w-full`}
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
          const dimmed = Boolean(selectableCategory) && !canTap && !cell.marked;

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
                  ? 'cell-selectable cursor-pointer scale-[1.03] active:scale-95 z-10 ring-2 ring-white'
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
                  ? `${meta.colorHex}52`
                  : `${meta.colorHex}22`,
                border: inWinLine
                  ? '1.5px solid #fde047'
                  : cell.marked || canTap
                  ? `1.5px solid ${meta.colorHex}`
                  : `1px solid ${meta.colorHex}45`,
                opacity: dimmed ? 0.32 : 1,
              }}
            >
              {cell.marked ? (
                <div className="on-color flex h-7 w-7 items-center justify-center rounded-full bg-black/30 text-white">
                  <Check className="h-4 w-4 stroke-[3]" />
                </div>
              ) : (
                <span
                  className={`px-0.5 text-center font-bold uppercase tracking-tight leading-tight ${
                    compact ? 'text-[9px]' : 'text-[10px]'
                  } ${canTap ? 'text-white' : 'text-white/80'}`}
                >
                  {t.categories[cell.category].shortLabel}
                </span>
              )}
            </button>
          );
        })
      )}
    </div>
  );
};
