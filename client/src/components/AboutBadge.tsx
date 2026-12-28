import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../lib/i18n';

export const AboutBadge: React.FC = () => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="flex justify-center pt-4 pb-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-medium text-white/35 hover:text-white/65 transition"
        >
          <span className="flex h-4 w-4 items-center justify-center overflow-hidden rounded-full bg-white/90 p-0.5 opacity-80">
            <img
              src="/pacotato.png"
              alt="pacotato"
              className="h-full w-full object-contain"
            />
          </span>
          <span>{t.aboutTrigger}</span>
        </button>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-5 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="relative w-full max-w-xs rounded-3xl bg-[#131522] p-6 text-center ring-1 ring-white/10 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar"
              className="absolute right-3.5 top-3.5 rounded-full p-1.5 text-white/40 hover:bg-white/10 hover:text-white transition"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto mb-3.5 flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-white p-2 shadow-lg">
              <img
                src="/pacotato.png"
                alt="pacotato"
                className="h-full w-full object-contain"
              />
            </div>

            <h3 className="text-base font-extrabold text-white">
              {t.appName}
            </h3>
            <p className="mt-1 text-xs text-white/55">
              {t.createdBy}{' '}
              <span className="font-semibold text-white/85">pacotato</span>
            </p>
            <p className="mt-3 text-xs leading-relaxed text-white/45">
              {t.aboutDesc}
            </p>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-5 w-full rounded-xl bg-white/[0.08] py-2.5 text-xs font-bold text-white/85 hover:bg-white/15 transition"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
