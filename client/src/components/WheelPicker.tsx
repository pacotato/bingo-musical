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

  const repeatedItems = useMemo(() => {
    const list: Array<{
      key: string;
      copy: number;
      optIdx: number;
      value: number;
      label: string;
    }> = [];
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
    if (programmaticTimerRef.current)
      window.clearTimeout(programmaticTimerRef.current);
    programmaticTimerRef.current = window.setTimeout(() => {
      isProgrammaticRef.current = false;
    }, ms);
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || count === 0) return;
    const centerTop = (CENTER_COPY * count + selectedIndex) * ITEM_HEIGHT;
    setProgrammaticGuard(80);
    el.scrollTop = centerTop;
  }, [count]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || count === 0) return;
    const currentRawIdx = Math.round(el.scrollTop / ITEM_HEIGHT);
    const currentOptIdx = ((currentRawIdx % count) + count) % count;
    if (currentOptIdx === selectedIndex) return;

    let delta = selectedIndex - currentOptIdx;
    if (delta > count / 2) delta -= count;
    if (delta < -count / 2) delta += count;

    const targetRawIdx = currentRawIdx + delta;
    const targetTop = targetRawIdx * ITEM_HEIGHT;

    setProgrammaticGuard(240);
    el.scrollTo({ top: targetTop, behavior: 'smooth' });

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
        aria-label={`Subir ${ariaLabel}`}
        className="flex h-8 w-full items-center justify-center rounded-t-2xl bg-white/[0.04] text-white/55 hover:text-white active:bg-white/10 transition"
      >
        <ChevronUp className="h-4 w-4" />
      </button>

      <div className="relative h-[144px] w-full overflow-hidden bg-white/[0.025]">
        <div
          className="pointer-events-none absolute inset-x-1 top-1/2 -translate-y-1/2 h-[48px] rounded-xl bg-white/[0.07]"
          style={{ boxShadow: `inset 0 0 0 1.5px ${accentColor}cc` }}
        />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-11 z-10"
          style={{
            background:
              'linear-gradient(to bottom, var(--bg-page), transparent)',
          }}
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-11 z-10"
          style={{
            background: 'linear-gradient(to top, var(--bg-page), transparent)',
          }}
        />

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
                    ? 'text-2xl text-white'
                    : 'text-lg text-white/25'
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
        aria-label={`Bajar ${ariaLabel}`}
        className="flex h-8 w-full items-center justify-center rounded-b-2xl bg-white/[0.04] text-white/55 hover:text-white active:bg-white/10 transition"
      >
        <ChevronDown className="h-4 w-4" />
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
  const century = Math.floor(clampedYear / 100);
  const decadeDigit = Math.floor((clampedYear % 100) / 10);
  const unitDigit = clampedYear % 10;

  // Descending order (higher values above, lower values below):
  // ▲ always increases the number, ▼ always decreases it, with infinite wrap!
  const centuryOptions = useMemo(
    () => [
      { value: 20, label: '20' },
      { value: 19, label: '19' },
    ],
    []
  );

  const decadeOptions = useMemo(() => {
    const digits = century === 19 ? [9, 8, 7, 6, 5] : [2, 1, 0];
    return digits.map((d) => ({ value: d, label: String(d) }));
  }, [century]);

  const maxUnit = century === 20 && decadeDigit === 2 ? 6 : 9;
  const unitOptions = useMemo(
    () =>
      Array.from({ length: maxUnit + 1 }, (_, i) => ({
        value: maxUnit - i,
        label: String(maxUnit - i),
      })),
    [maxUnit]
  );

  const updateParts = (
    nextCentury: number,
    nextDecade: number,
    nextUnit: number
  ) => {
    let d = nextDecade;
    let u = nextUnit;
    if (nextCentury === 19 && d < 5) d = 5;
    if (nextCentury === 20 && d > 2) d = 2;
    if (nextCentury === 20 && d === 2 && u > 6) u = 6;
    const composed = nextCentury * 100 + d * 10 + u;
    onChange(Math.max(MIN_YEAR, Math.min(MAX_YEAR, composed)));
  };

  return (
    <div className="flex items-center justify-center gap-2 py-1">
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
  );
};

interface DecadeWheelPickerProps {
  decade: number;
  onChange: (decade: number) => void;
  accentColor?: string;
}

// Descending order so ▲ moves up in time and ▼ moves down in time
const DECADES = [2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950];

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
    <div className="flex flex-col items-center gap-2 py-1">
      <DrumColumn
        options={options}
        value={normalized}
        onChange={onChange}
        widthClass="w-44"
        accentColor={accentColor}
        ariaLabel="Década"
      />
      <span className="font-mono text-xs text-white/40">
        {normalized} – {normalized + 9}
      </span>
    </div>
  );
};
