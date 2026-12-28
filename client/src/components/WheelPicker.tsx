import React, { useEffect, useMemo, useRef } from 'react';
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
const COPIES = 5;
const CENTER_COPY = 2;

const DrumColumn: React.FC<DrumColumnProps> = ({
  options,
  value,
  onChange,
  widthClass = 'w-20',
  accentColor = '#f59e0b',
  ariaLabel,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const programmaticTimerRef = useRef<number | null>(null);
  const isProgrammaticRef = useRef(false);

  const count = options.length;
  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );

  // Repeat options 5 times so scrolling can seamlessly wrap around infinitely
  const repeatedItems = useMemo(() => {
    const list: Array<{ key: string; copy: number; optIdx: number; value: number; label: string }> = [];
    for (let copy = 0; copy < COPIES; copy++) {
      for (let optIdx = 0; optIdx < count; optIdx++) {
        const opt = options[optIdx];
        list.push({
          key: `${copy}-${opt.value}`,
          copy,
          optIdx,
          value: opt.value,
          label: opt.label,
        });
      }
    }
    return list;
  }, [options, count]);

  const setProgrammaticGuard = (ms: number) => {
    isProgrammaticRef.current = true;
    if (programmaticTimerRef.current) window.clearTimeout(programmaticTimerRef.current);
    programmaticTimerRef.current = window.setTimeout(() => {
      isProgrammaticRef.current = false;
    }, ms);
  };

  // Position in the center copy on mount or when options length changes
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || count === 0) return;
    const centerTop = (CENTER_COPY * count + selectedIndex) * ITEM_HEIGHT;
    setProgrammaticGuard(80);
    el.scrollTop = centerTop;
  }, [count]);

  // Sync scroll position if `value` changes externally (e.g. reset on new round or button tap)
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || count === 0) return;
    const currentRawIdx = Math.round(el.scrollTop / ITEM_HEIGHT);
    const currentOptIdx = ((currentRawIdx % count) + count) % count;
    if (currentOptIdx === selectedIndex) return;

    // Pick shortest circular step from currentRawIdx to selectedIndex
    let delta = selectedIndex - currentOptIdx;
    if (delta > count / 2) delta -= count;
    if (delta < -count / 2) delta += count;

    const targetRawIdx = currentRawIdx + delta;
    const targetTop = targetRawIdx * ITEM_HEIGHT;

    setProgrammaticGuard(240);
    el.scrollTo({ top: targetTop, behavior: 'smooth' });

    // Re-center silently after smooth scroll finishes
    window.setTimeout(() => {
      const node = scrollRef.current;
      if (!node) return;
      const centeredTop = (CENTER_COPY * count + selectedIndex) * ITEM_HEIGHT;
      if (Math.abs(node.scrollTop - centeredTop) > 2) {
        setProgrammaticGuard(60);
        node.scrollTop = centeredTop;
      }
    }, 250);
  }, [selectedIndex, count]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el || count === 0 || isProgrammaticRef.current) return;

    const cyclePx = count * ITEM_HEIGHT;
    // Keep user safely away from top/bottom hard edges while dragging continuously
    if (el.scrollTop < cyclePx * 0.75) {
      setProgrammaticGuard(40);
      el.scrollTop += cyclePx * 2;
    } else if (el.scrollTop > cyclePx * (COPIES - 1.75)) {
      setProgrammaticGuard(40);
      el.scrollTop -= cyclePx * 2;
    }

    if (settleTimerRef.current) window.clearTimeout(settleTimerRef.current);
    settleTimerRef.current = window.setTimeout(() => {
      const node = scrollRef.current;
      if (!node) return;
      const rawIdx = Math.round(node.scrollTop / ITEM_HEIGHT);
      const wrappedIdx = ((rawIdx % count) + count) % count;

      // Silently recenter to the middle copy so subsequent spins always have room
      const centerTop = (CENTER_COPY * count + wrappedIdx) * ITEM_HEIGHT;
      if (Math.abs(node.scrollTop - centerTop) > 1) {
        setProgrammaticGuard(60);
        node.scrollTop = centerTop;
      }

      if (options[wrappedIdx] && options[wrappedIdx].value !== value) {
        onChange(options[wrappedIdx].value);
      }
    }, 85);
  };

  // Infinite circular step for chevron buttons (0 -> 9 and 9 -> 0)
  const step = (delta: number) => {
    if (count === 0) return;
    const nextIdx = (selectedIndex + delta + count) % count;
    const el = scrollRef.current;

    if (el) {
      const currentRawIdx = Math.round(el.scrollTop / ITEM_HEIGHT);
      const targetRawIdx = currentRawIdx + delta;
      setProgrammaticGuard(220);
      el.scrollTo({ top: targetRawIdx * ITEM_HEIGHT, behavior: 'smooth' });

      window.setTimeout(() => {
        const node = scrollRef.current;
        if (!node) return;
        setProgrammaticGuard(50);
        node.scrollTop = (CENTER_COPY * count + nextIdx) * ITEM_HEIGHT;
      }, 220);
    }

    onChange(options[nextIdx].value);
  };

  return (
    <div className={`flex flex-col items-center select-none ${widthClass}`}>
      <button
        type="button"
        onClick={() => step(-1)}
        aria-label={`Anterior ${ariaLabel}`}
        className="flex h-9 w-full items-center justify-center rounded-t-xl bg-white/5 text-white/80 active:bg-white/20 hover:bg-white/10 transition"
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
          {repeatedItems.map((item) => {
            const active = item.value === value;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onChange(item.value)}
                className={`flex h-[48px] w-full snap-center items-center justify-center font-mono font-bold transition-all ${
                  active
                    ? 'text-2xl text-white scale-105'
                    : 'text-lg text-white/35 scale-95'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={() => step(1)}
        aria-label={`Siguiente ${ariaLabel}`}
        className="flex h-9 w-full items-center justify-center rounded-b-xl bg-white/5 text-white/80 active:bg-white/20 hover:bg-white/10 transition"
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

  const centuryOptions = useMemo(
    () => [
      { value: 19, label: '19' },
      { value: 20, label: '20' },
    ],
    []
  );

  const decadeOptions = useMemo(() => {
    const digits = century === 19 ? [5, 6, 7, 8, 9] : [0, 1, 2];
    return digits.map((d) => ({ value: d, label: String(d) }));
  }, [century]);

  const maxUnit = century === 20 && decadeDigit === 2 ? 6 : 9;
  const unitOptions = useMemo(
    () =>
      Array.from({ length: maxUnit + 1 }, (_, i) => ({
        value: i,
        label: String(i),
      })),
    [maxUnit]
  );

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
        Ruedas circulares · Año seleccionado:{' '}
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
  const options = useMemo(
    () => DECADES.map((d) => ({ value: d, label: `${d}s` })),
    []
  );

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
