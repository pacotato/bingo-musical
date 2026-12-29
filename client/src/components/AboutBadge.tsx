import React, { useState } from 'react';
import { Bug, CheckCircle2, Lightbulb, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';

export const AboutBadge: React.FC = () => {
  const { lang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [feedbackType, setFeedbackType] = useState<'bug' | 'suggestion'>('suggestion');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleClose = () => {
    setOpen(false);
    setErrorMsg(null);
    if (sent) {
      setSent(false);
      setMessage('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = message.trim();
    if (clean.length < 5 || submitting) return;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: feedbackType,
          message: clean,
          lang,
          website: honeypot,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || t.feedbackError);
      } else {
        setSent(true);
        setMessage('');
      }
    } catch {
      setErrorMsg(t.feedbackError);
    } finally {
      setSubmitting(false);
    }
  };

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
          onClick={handleClose}
        >
          <div
            className="relative w-full max-w-xs rounded-3xl bg-[#131522] p-6 text-center ring-1 ring-white/10 shadow-2xl max-h-[88dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={handleClose}
              aria-label={t.close}
              className="absolute right-3.5 top-3.5 rounded-full p-1.5 text-white/40 hover:bg-white/10 hover:text-white transition"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-white p-2 shadow-md">
              <img
                src="/pacotato.png"
                alt="pacotato"
                className="h-full w-full object-contain"
              />
            </div>

            <h3 className="text-base font-extrabold text-white">{t.appName}</h3>
            <p className="mt-1 text-xs text-white/55">
              {t.createdBy}{' '}
              <span className="font-semibold text-white/85">pacotato</span>
            </p>
            <p className="mt-2.5 text-xs leading-relaxed text-white/45">
              {t.aboutDesc}
            </p>

            {/* Discreet Bugs & Suggestions Form (no email exposed) */}
            <div className="mt-5 border-t border-white/[0.08] pt-4 text-left">
              <div className="mb-2.5 text-xs font-bold text-white/80">
                {t.feedbackTitle}
              </div>

              {sent ? (
                <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/15 px-3.5 py-3 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/35">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{t.feedbackSent}</span>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-2.5">
                  {/* Type selector */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFeedbackType('suggestion')}
                      className={`flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold transition ${
                        feedbackType === 'suggestion'
                          ? 'bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/45'
                          : 'bg-white/[0.04] text-white/55'
                      }`}
                    >
                      <Lightbulb className="h-3.5 w-3.5" />
                      <span>{t.feedbackSuggestion}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFeedbackType('bug')}
                      className={`flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold transition ${
                        feedbackType === 'bug'
                          ? 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-400/45'
                          : 'bg-white/[0.04] text-white/55'
                      }`}
                    >
                      <Bug className="h-3.5 w-3.5" />
                      <span>{t.feedbackBug}</span>
                    </button>
                  </div>

                  {/* Invisible anti-bot honeypot */}
                  <input
                    type="text"
                    name="website"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden="true"
                    className="hidden"
                  />

                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={3}
                    maxLength={1000}
                    placeholder={t.feedbackPlaceholder}
                    className="w-full resize-none rounded-xl bg-white/[0.06] px-3 py-2 text-base sm:text-xs font-medium text-white ring-1 ring-white/10 placeholder:text-white/30 focus:bg-white/[0.08] focus:outline-none focus:ring-1 focus:ring-pink-400 transition"
                  />

                  {errorMsg && (
                    <p className="text-[11px] font-medium text-rose-300">
                      {errorMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={message.trim().length < 5 || submitting}
                    className="w-full rounded-xl bg-pink-500 py-2 text-xs font-bold text-white active:scale-95 disabled:opacity-35 transition"
                  >
                    {submitting ? t.feedbackSending : t.feedbackSend}
                  </button>
                </form>
              )}
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="mt-4 w-full rounded-xl bg-white/[0.08] py-2 text-xs font-bold text-white/80 hover:bg-white/15 transition"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
