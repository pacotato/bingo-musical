import React, { useEffect, useRef, useState } from 'react';
import { Check, Languages } from 'lucide-react';
import { LANGUAGES, type LangCode, useI18n } from '../lib/i18n';

const FlagIcon: React.FC<{ code: LangCode }> = ({ code }) => {
  switch (code) {
    case 'es':
      return (
        <svg viewBox="0 0 24 16" className="h-3 w-4.5 shrink-0 rounded-[2px] shadow-xs">
          <rect width="24" height="16" fill="#AA151B" />
          <rect y="4" width="24" height="8" fill="#F1BF00" />
        </svg>
      );
    case 'en':
      return (
        <svg viewBox="0 0 24 16" className="h-3 w-4.5 shrink-0 rounded-[2px] shadow-xs">
          <rect width="24" height="16" fill="#012169" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#FFF" strokeWidth="3.2" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.6" />
          <path d="M12 0V16M0 8H24" stroke="#FFF" strokeWidth="5" />
          <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="3" />
        </svg>
      );
    case 'fr':
      return (
        <svg viewBox="0 0 24 16" className="h-3 w-4.5 shrink-0 rounded-[2px] shadow-xs">
          <rect width="8" height="16" fill="#002395" />
          <rect x="8" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" width="8" height="16" fill="#ED2939" />
        </svg>
      );
    case 'de':
      return (
        <svg viewBox="0 0 24 16" className="h-3 w-4.5 shrink-0 rounded-[2px] shadow-xs">
          <rect width="24" height="5.33" fill="#000000" />
          <rect y="5.33" width="24" height="5.34" fill="#DD0000" />
          <rect y="10.67" width="24" height="5.33" fill="#FFCE00" />
        </svg>
      );
    case 'it':
      return (
        <svg viewBox="0 0 24 16" className="h-3 w-4.5 shrink-0 rounded-[2px] shadow-xs">
          <rect width="8" height="16" fill="#009246" />
          <rect x="8" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" width="8" height="16" fill="#CE2B37" />
        </svg>
      );
    case 'pt':
      return (
        <svg viewBox="0 0 24 16" className="h-3 w-4.5 shrink-0 rounded-[2px] shadow-xs">
          <rect width="9.5" height="16" fill="#006600" />
          <rect x="9.5" width="14.5" height="16" fill="#FF0000" />
          <circle cx="9.5" cy="8" r="3" fill="#FFCC00" />
        </svg>
      );
  }
};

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
        <div className="absolute right-0 mt-1.5 z-50 w-40 overflow-hidden rounded-2xl bg-[#141624] p-1 ring-1 ring-white/10 shadow-2xl">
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
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-white/10 text-white'
                    : 'text-white/65 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2">
                  <FlagIcon code={opt.code} />
                  <span>{opt.label}</span>
                </span>
                {active && <Check className="h-3.5 w-3.5 shrink-0 text-pink-400" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
