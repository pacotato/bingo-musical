import React, { useEffect, useMemo, useState } from 'react';
import {
  CATEGORIES,
  MODE_CATEGORIES,
  type CategoryId,
  type DifficultyMode,
} from '@bingo-musical/shared';
import { useI18n } from '../lib/i18n';
import { useTheme } from '../lib/theme';

interface CategoryRouletteProps {
  difficulty: DifficultyMode;
  categories?: CategoryId[];
  targetCategory: CategoryId;
  roundNumber: number;
  forcedByHost?: boolean;
}

const SPIN_VISUAL_MS = 4800;

export const CategoryRoulette: React.FC<CategoryRouletteProps> = ({
  difficulty,
  categories: customCategories,
  targetCategory,
  roundNumber,
  forcedByHost = false,
}) => {
  const { t } = useI18n();
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const strokeBg = isLight ? '#f4f6fb' : '#0b0c14';
  const categories =
    customCategories && customCategories.length > 0
      ? customCategories
      : MODE_CATEGORIES[difficulty];
  const sliceAngle = 360 / categories.length;
  const targetIndex = Math.max(0, categories.indexOf(targetCategory));

  const finalAngle = useMemo(() => {
    const centerOfTarget = targetIndex * sliceAngle + sliceAngle / 2;
    const extraSpins = 7 * 360;
    const jitter = ((roundNumber * 17) % 19) - 9;
    return extraSpins + (360 - centerOfTarget) + jitter;
  }, [targetIndex, sliceAngle, roundNumber]);

  const [rotation, setRotation] = useState(0);
  const [landed, setLanded] = useState(false);
  const [prepCountdown, setPrepCountdown] = useState(3);

  useEffect(() => {
    setLanded(false);
    setPrepCountdown(3);
    setRotation(0);

    const raf1 = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setRotation(finalAngle);
      });
    });

    const landTimer = window.setTimeout(() => {
      setLanded(true);
      setPrepCountdown(3);
    }, SPIN_VISUAL_MS);

    const t2 = window.setTimeout(() => setPrepCountdown(2), SPIN_VISUAL_MS + 1000);
    const t1 = window.setTimeout(() => setPrepCountdown(1), SPIN_VISUAL_MS + 2000);

    return () => {
      cancelAnimationFrame(raf1);
      window.clearTimeout(landTimer);
      window.clearTimeout(t2);
      window.clearTimeout(t1);
    };
  }, [finalAngle]);

  const meta = CATEGORIES[targetCategory];

  const polarToCartesian = (
    cx: number,
    cy: number,
    r: number,
    angleDeg: number
  ) => {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  const describeWedge = (
    cx: number,
    cy: number,
    r: number,
    startAngle: number,
    endAngle: number
  ) => {
    const start = polarToCartesian(cx, cy, r, endAngle);
    const end = polarToCartesian(cx, cy, r, startAngle);
    const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
    return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
  };

  return (
    <div className="relative flex min-h-[430px] w-full flex-col items-center justify-center py-3">
      {/* Full-Width Roulette Stage */}
      <div
        className={`flex w-full flex-col items-center transition-all duration-500 ${
          landed ? 'scale-90 opacity-20 blur-[1px]' : 'scale-100 opacity-100'
        }`}
      >
        <div className="relative flex w-full max-w-[390px] aspect-square items-center justify-center">
          {/* Top pointer */}
          <div className="absolute -top-2 left-1/2 z-20 -translate-x-1/2 drop-shadow-[0_3px_8px_rgba(0,0,0,0.45)]">
            <div
              className={`h-0 w-0 border-x-[14px] border-t-[24px] border-x-transparent ${
                isLight ? 'border-t-slate-900' : 'border-t-white'
              }`}
            />
          </div>

          <div
            className="h-full w-full rounded-full p-1 transition-shadow duration-500"
            style={{
              boxShadow: landed
                ? `0 0 48px ${meta.glowColor}`
                : '0 0 24px rgba(255, 255, 255, 0.06)',
            }}
          >
            <svg
              viewBox="0 0 280 280"
              className="h-full w-full"
              style={{
                transform: `rotate(${rotation}deg)`,
                transition:
                  rotation === 0
                    ? 'none'
                    : `transform ${SPIN_VISUAL_MS}ms cubic-bezier(0.12, 0.86, 0.16, 1)`,
              }}
            >
              {categories.map((catId, i) => {
                const cat = CATEGORIES[catId];
                const startAngle = i * sliceAngle;
                const endAngle = (i + 1) * sliceAngle;
                const midAngle = startAngle + sliceAngle / 2;
                const labelPos = polarToCartesian(140, 140, 84, midAngle);

                return (
                  <g key={catId}>
                    <path
                      d={describeWedge(140, 140, 136, startAngle, endAngle)}
                      fill={cat.colorHex}
                      stroke={strokeBg}
                      strokeWidth="3"
                    />
                    <text
                      x={labelPos.x}
                      y={labelPos.y}
                      fill="#ffffff"
                      fontSize="16.5"
                      fontWeight="900"
                      letterSpacing="0.02em"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${midAngle}, ${labelPos.x}, ${labelPos.y})`}
                      style={{ textShadow: '0 1px 4px rgba(0,0,0,0.6)' }}
                    >
                      {t.categories[catId].shortLabel}
                    </text>
                  </g>
                );
              })}

              <circle
                cx="140"
                cy="140"
                r="136"
                fill="none"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="3"
              />
              <circle
                cx="140"
                cy="140"
                r="22"
                fill={strokeBg}
                stroke={isLight ? '#0f172a' : 'rgba(255,255,255,0.85)'}
                strokeWidth="2.5"
              />
            </svg>
          </div>
        </div>

        <p className="mt-5 text-sm font-medium text-white/50">
          {t.spinningWheel}
        </p>
        {forcedByHost && (
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-bold text-amber-300 ring-1 ring-amber-400/40">
            <span>👑 {t.manualPickBadge}</span>
          </div>
        )}
      </div>

      {/* Big Clear Category Spotlight for ~3 seconds after landing */}
      {landed && (
        <div className="absolute inset-0 z-30 flex items-center justify-center px-2">
          <div
            className="on-color w-full rounded-3xl px-6 py-8 text-center shadow-2xl transition-all duration-300"
            style={{
              backgroundColor: meta.colorHex,
              boxShadow: `0 20px 60px ${meta.glowColor}`,
            }}
          >
            {forcedByHost && (
              <div className="mb-2 inline-flex items-center gap-1 rounded-full bg-black/30 px-3 py-1 text-[11px] font-bold text-amber-200 ring-1 ring-white/25">
                <span>👑 {t.manualPickBadge}</span>
              </div>
            )}
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-white/80">
              {t.roundCategory}
            </div>
            <div className="mt-2 text-3xl sm:text-4xl font-black tracking-tight text-white">
              {t.categories[targetCategory].label}
            </div>
            <p className="mt-2.5 text-sm font-semibold text-white/90">
              {t.categories[targetCategory].prompt}
            </p>
            <div className="mt-6 flex justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-black/25 font-mono text-4xl font-black text-white ring-2 ring-white/30">
                {prepCountdown}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
