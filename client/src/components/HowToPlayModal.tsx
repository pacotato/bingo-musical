import React from 'react';
import { HelpCircle, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';

interface HowToPlayModalProps {
  open: boolean;
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({
  open,
  onClose,
}) => {
  const { t } = useI18n();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-3xl bg-[#131522] p-5 ring-1 ring-white/10 shadow-2xl max-h-[85dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className="absolute right-3.5 top-3.5 rounded-full p-1.5 text-white/40 hover:bg-white/10 hover:text-white transition"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-cyan-400" />
          <h3 className="text-base font-extrabold text-white">
            {t.howToPlay}
          </h3>
        </div>

        <ol className="space-y-3">
          {t.rulesSteps.map((s, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3 rounded-2xl bg-white/[0.04] p-3"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-pink-500/20 font-mono text-xs font-black text-pink-300">
                {idx + 1}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">{s.title}</div>
                <p className="mt-0.5 text-xs leading-relaxed text-white/60">
                  {s.desc}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-4 space-y-1.5 rounded-2xl bg-white/[0.03] px-3.5 py-3 text-[11px] leading-relaxed text-white/50">
          <p>
            <strong className="text-white/80">{t.rulesTipTitle}</strong>{' '}
            {t.rulesTipBody}
          </p>
          <p>
            <strong className="text-white/80">{t.rulesSalonTitle}</strong>{' '}
            {t.rulesSalonBody}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-xl bg-white py-2.5 text-xs font-bold text-slate-950 active:scale-95 transition"
        >
          {t.gotIt}
        </button>
      </div>
    </div>
  );
};
