import React, { useEffect, useMemo, useState } from 'react';
import {
  CATEGORIES,
  MODE_CATEGORIES,
  type CategoryId,
  type DifficultyMode,
} from '@bingo-musical/shared';

interface CategoryRouletteProps {
  difficulty: DifficultyMode;
  targetCategory: CategoryId;
  roundNumber: number;
}

export const CategoryRoulette: React.FC<CategoryRouletteProps> = ({
  difficulty,
  targetCategory,
  roundNumber,
}) => {
  const categories = MODE_CATEGORIES[difficulty];
  const sliceAngle = 360 / categories.length; // 72 deg
  const targetIndex = Math.max(0, categories.indexOf(targetCategory));

  // Pointer is at the top (0 deg / 12 o'clock).
  // Slice i is centered at angle: i * 72 + 36 (in SVG where 0 deg is 12 o'clock).
  // To align slice i's center with 0 deg (top), rotate wheel by -(i * 72 + 36) + multiple of 360.
  const finalAngle = useMemo(() => {
    const centerOfTarget = targetIndex * sliceAngle + sliceAngle / 2;
    const extraSpins = 5 * 360;
    // Slight realistic jitter within +/- 10 deg inside the wedge
    const jitter = ((roundNumber * 17) % 19) - 9;
    return extraSpins + (360 - centerOfTarget) + jitter;
  }, [targetIndex, sliceAngle, roundNumber]);

  const [rotation, setRotation] = useState(0);
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    setLanded(false);
    setRotation(0);
    const raf1 = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setRotation(finalAngle);
      });
    });
    const landTimer = window.setTimeout(() => setLanded(true), 2900);
    return () => {
      cancelAnimationFrame(raf1);
      window.clearTimeout(landTimer);
    };
  }, [finalAngle]);

  const meta = CATEGORIES[targetCategory];

  const polarToCartesian = (cx: number, cy: number, r: number, angleDeg: number) => {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  const describeWedge = (cx: number, cy: number, r: number, startAngle: number, endAngle: number) => {
    const start = polarToCartesian(cx, cy, r, endAngle);
    const end = polarToCartesian(cx, cy, r, startAngle);
    const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
    return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
  };

  return (
    <div className="flex flex-col items-center justify-center py-4">
      <div className="mb-3 text-center">
        <span className="inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-white/75">
          Ronda {roundNumber} · Girando ruleta
        </span>
      </div>

      <div className="relative flex items-center justify-center">
        {/* Top pointer */}
        <div className="absolute -top-3 left-1/2 z-20 -translate-x-1/2 drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]">
          <div className="h-0 w-0 border-x-[14px] border-t-[24px] border-x-transparent border-t-white" />
        </div>

        {/* Outer disco glow */}
        <div
          className="rounded-full p-2 transition-shadow duration-500"
          style={{
            boxShadow: landed
              ? `0 0 55px ${meta.glowColor}`
              : '0 0 35px rgba(139, 92, 246, 0.35)',
          }}
        >
          <svg
            viewBox="0 0 280 280"
            className="h-64 w-64 sm:h-72 sm:w-72"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition:
                rotation === 0
                  ? 'none'
                  : 'transform 2.9s cubic-bezier(0.15, 0.85, 0.18, 1)',
            }}
          >
            {categories.map((catId, i) => {
              const cat = CATEGORIES[catId];
              const startAngle = i * sliceAngle;
              const endAngle = (i + 1) * sliceAngle;
              const midAngle = startAngle + sliceAngle / 2;
              const labelPos = polarToCartesian(140, 140, 88, midAngle);

              return (
                <g key={catId}>
                  <path
                    d={describeWedge(140, 140, 134, startAngle, endAngle)}
                    fill={cat.colorHex}
                    stroke="#0a0817"
                    strokeWidth="3"
                  />
                  <text
                    x={labelPos.x}
                    y={labelPos.y}
                    fill="#ffffff"
                    fontSize="12"
                    fontWeight="800"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={`rotate(${midAngle}, ${labelPos.x}, ${labelPos.y})`}
                    style={{ textShadow: '0 1px 4px rgba(0,0,0,0.75)' }}
                  >
                    {cat.shortLabel}
                  </text>
                </g>
              );
            })}

            {/* Outer ring */}
            <circle
              cx="140"
              cy="140"
              r="134"
              fill="none"
              stroke="rgba(255,255,255,0.3)"
              strokeWidth="4"
            />
            {/* Disco center hub */}
            <circle
              cx="140"
              cy="140"
              r="30"
              fill="#0f172a"
              stroke="#ffffff"
              strokeWidth="3"
            />
            <text
              x="140"
              y="141"
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="20"
            >
              🪩
            </text>
          </svg>
        </div>
      </div>

      {/* Category reveal badge */}
      <div className="mt-5 min-h-[68px] text-center">
        {landed ? (
          <div className="animate-bounce">
            <div
              className="inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-lg font-extrabold text-white shadow-lg"
              style={{
                backgroundColor: meta.colorHex,
                boxShadow: `0 8px 25px ${meta.glowColor}`,
              }}
            >
              <span>{meta.label}</span>
            </div>
            <p className="mt-1.5 text-xs text-white/70">¡Prepara el oído!</p>
          </div>
        ) : (
          <p className="text-sm font-medium text-white/60">
            Preparando la canción...
          </p>
        )}
      </div>
    </div>
  );
};
