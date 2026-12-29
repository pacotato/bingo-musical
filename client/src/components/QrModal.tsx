import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Share2, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';

interface QrModalProps {
  open: boolean;
  roomCode: string;
  copied: boolean;
  onShareLink: () => void;
  onClose: () => void;
}

export const QrModal: React.FC<QrModalProps> = ({
  open,
  roomCode,
  copied,
  onShareLink,
  onClose,
}) => {
  const { t } = useI18n();
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const url = `${window.location.origin}/room/${roomCode}`;
    QRCode.toDataURL(url, {
      width: 260,
      margin: 2,
      color: {
        dark: '#0b0c14',
        light: '#ffffff',
      },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [open, roomCode]);

  if (!open) return null;

  const canNativeShare = typeof navigator !== 'undefined' && 'share' in navigator;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-5 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xs rounded-3xl bg-[#131522] p-6 text-center ring-1 ring-white/10 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className="absolute right-3.5 top-3.5 rounded-full p-1.5 text-white/45 hover:bg-white/10 hover:text-white transition"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="text-xs font-semibold uppercase tracking-wider text-white/50">
          {t.scanToJoin}
        </div>
        <div className="mt-1 font-mono text-2xl font-black tracking-[0.22em] text-white">
          {roomCode}
        </div>

        <div className="mx-auto mt-4 flex h-56 w-56 items-center justify-center overflow-hidden rounded-2xl bg-white p-2 shadow-lg">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`${t.qrCode} ${roomCode}`}
              className="h-full w-full object-contain"
            />
          ) : (
            <span className="text-xs text-slate-400">{t.generatingQr}</span>
          )}
        </div>

        <button
          type="button"
          onClick={onShareLink}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-xs font-bold text-slate-950 active:scale-95 transition"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-600" />
              <span>{t.linkCopied}</span>
            </>
          ) : (
            <>
              {canNativeShare ? (
                <Share2 className="h-4 w-4" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{t.shareLink}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
