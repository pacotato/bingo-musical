import React, { useEffect, useRef, useState } from 'react';
import { Check, Languages } from 'lucide-react';
import { LANGUAGES, useI18n } from '../lib/i18n';

export const LanguagePicker: React.FC = () => {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t.languageLabel}
        title={t.languageLabel}
        className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.05] text-white/55 hover:bg-white/10 hover:text-white transition"
      >
        <Languages className="h-4 w-4" />
      </button>

      {open && (
        <div className="absolute right-0 mt-1.5 z-50 w-36 overflow-hidden rounded-2xl bg-[#141624] p-1 ring-1 ring-white/10 shadow-2xl">
          {LANGUAGES.map((opt) => {
            const active = opt.code === lang;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => {
                  setLang(opt.code);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-white/10 text-white'
                    : 'text-white/65 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <span>{opt.label}</span>
                {active && <Check className="h-3.5 w-3.5 text-pink-400" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
