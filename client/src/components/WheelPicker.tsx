import React, { useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface DrumColumnProps {
  options: Array<{ value: number; label: string }>;
  value: number;
  onChange: (val: number) => void;
  widthClass?: string;
  accentColor?: string;
  ariaLabel: string;
}

const ITEM_HEIGHT = 48;

const DrumColumn: React.FC<DrumColumnProps> = ({
  options,
  value,
  onChange,
  widthClass = 'w-20',
  accentColor = '#f59e0b',
  ariaLabel,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const isProgrammaticRef = useRef(false);

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );

  // Keep scroll position synced when value changes externally (or options shrink)
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const targetTop = selectedIndex * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - targetTop) > 2) {
      isProgrammaticRef.current = true;
      el.scrollTo({ top: targetTop, behavior: 'smooth' });
      window.setTimeout(() => {
        isProgrammaticRef.current = false;
      }, 220);
    }
  }, [selectedIndex, options.length]);

  const handleScroll = () => {
    if (isProgrammaticRef.current) return;
    if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => {
      const el = scrollRef.current;
      if (!el) return;
      const idx = Math.round(el.scrollTop / ITEM_HEIGHT);
      const clamped = Math.max(0, Math.min(options.length - 1, idx));
      if (options[clamped] && options[clamped].value !== value) {
        onChange(options[clamped].value);
      }
    }, 65);
  };

  const step = (delta: number) => {
    const nextIdx = Math.max(
      0,
      Math.min(options.length - 1, selectedIndex + delta)
    );
    if (options[nextIdx]) {
      onChange(options[nextIdx].value);
    }
  };

  return (
    <div className={`flex flex-col items-center select-none ${widthClass}`}>
      <button
        type="button"
        onClick={() => step(-1)}
        disabled={selectedIndex <= 0}
        aria-label={`Subir ${ariaLabel}`}
        className="flex h-9 w-full items-center justify-center rounded-t-xl bg-white/5 text-white/70 active:bg-white/15 disabled:opacity-25 transition"
      >
        <ChevronUp className="h-5 w-5" />
      </button>

      <div className="relative h-[144px] w-full overflow-hidden bg-slate-950/90 border-x border-white/10">
        {/* Highlight center window */}
        <div
          className="pointer-events-none absolute inset-x-1 top-1/2 -translate-y-1/2 h-[48px] rounded-xl border-2 bg-white/10"
          style={{ borderColor: accentColor }}
        />
        {/* Top & bottom fade masks */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-slate-950 to-transparent z-10" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-slate-950 to-transparent z-10" />

        <div
          ref={scrollRef}
          onScroll={handleScroll}
          aria-label={ariaLabel}
          className="no-scrollbar h-full w-full overflow-y-auto snap-y snap-mandatory"
          style={{ paddingTop: ITEM_HEIGHT, paddingBottom: ITEM_HEIGHT }}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange(opt.value)}
                className={`flex h-[48px] w-full snap-center items-center justify-center font-mono font-bold transition-all ${
                  active
                    ? 'text-2xl text-white scale-105'
                    : 'text-lg text-white/35 scale-95'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={() => step(1)}
        disabled={selectedIndex >= options.length - 1}
        aria-label={`Bajar ${ariaLabel}`}
        className="flex h-9 w-full items-center justify-center rounded-b-xl bg-white/5 text-white/70 active:bg-white/15 disabled:opacity-25 transition"
      >
        <ChevronDown className="h-5 w-5" />
      </button>
    </div>
  );
};

interface YearWheelPickerProps {
  year: number;
  onChange: (year: number) => void;
  accentColor?: string;
}

const MAX_YEAR = 2026;
const MIN_YEAR = 1950;

export const YearWheelPicker: React.FC<YearWheelPickerProps> = ({
  year,
  onChange,
  accentColor = '#f59e0b',
}) => {
  const clampedYear = Math.max(MIN_YEAR, Math.min(MAX_YEAR, year));
  const century = Math.floor(clampedYear / 100); // 19 or 20
  const decadeDigit = Math.floor((clampedYear % 100) / 10); // 0..9
  const unitDigit = clampedYear % 10; // 0..9

  const centuryOptions = [
    { value: 19, label: '19' },
    { value: 20, label: '20' },
  ];

  const decadeDigits =
    century === 19 ? [5, 6, 7, 8, 9] : [0, 1, 2];
  const decadeOptions = decadeDigits.map((d) => ({
    value: d,
    label: String(d),
  }));

  const maxUnit = century === 20 && decadeDigit === 2 ? 6 : 9;
  const unitOptions = Array.from({ length: maxUnit + 1 }, (_, i) => ({
    value: i,
    label: String(i),
  }));

  const updateParts = (nextCentury: number, nextDecade: number, nextUnit: number) => {
    let d = nextDecade;
    let u = nextUnit;
    if (nextCentury === 19 && d < 5) d = 5;
    if (nextCentury === 20 && d > 2) d = 2;
    if (nextCentury === 20 && d === 2 && u > 6) u = 6;
    const composed = nextCentury * 100 + d * 10 + u;
    onChange(Math.max(MIN_YEAR, Math.min(MAX_YEAR, composed)));
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center justify-center gap-2">
        <DrumColumn
          options={centuryOptions}
          value={century}
          onChange={(c) => updateParts(c, decadeDigit, unitDigit)}
          widthClass="w-24"
          accentColor={accentColor}
          ariaLabel="Siglo"
        />
        <DrumColumn
          options={decadeOptions}
          value={decadeDigit}
          onChange={(d) => updateParts(century, d, unitDigit)}
          widthClass="w-20"
          accentColor={accentColor}
          ariaLabel="Década"
        />
        <DrumColumn
          options={unitOptions}
          value={unitDigit}
          onChange={(u) => updateParts(century, decadeDigit, u)}
          widthClass="w-20"
          accentColor={accentColor}
          ariaLabel="Año"
        />
      </div>
      <div className="text-xs text-white/50">
        Desliza cada rueda o pulsa las flechas · Año seleccionado:{' '}
        <span className="font-mono font-bold text-white">{clampedYear}</span>
      </div>
    </div>
  );
};

interface DecadeWheelPickerProps {
  decade: number;
  onChange: (decade: number) => void;
  accentColor?: string;
}

const DECADES = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];

export const DecadeWheelPicker: React.FC<DecadeWheelPickerProps> = ({
  decade,
  onChange,
  accentColor = '#8b5cf6',
}) => {
  const options = DECADES.map((d) => ({
    value: d,
    label: `${d}s`,
  }));

  const normalized = DECADES.includes(decade) ? decade : 1990;

  return (
    <div className="flex flex-col items-center gap-3">
      <DrumColumn
        options={options}
        value={normalized}
        onChange={onChange}
        widthClass="w-44"
        accentColor={accentColor}
        ariaLabel="Década"
      />
      <div className="text-xs text-white/50">
        Década elegida:{' '}
        <span className="font-mono font-bold text-white">
          {normalized} – {normalized + 9}
        </span>
      </div>
    </div>
  );
};
