import React from 'react';
import { HelpCircle, X } from 'lucide-react';

interface HowToPlayModalProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    num: '1',
    title: 'Gira la ruleta',
    desc: 'Al empezar cada ronda, la ruleta elige una categoría de color (Título, Artista, Año, Década…).',
  },
  {
    num: '2',
    title: 'Escucha y responde',
    desc: 'Suena un fragmento de canción. Escribe o gira las ruedas antes de que acabe el tiempo (si se agota, se envía lo que tengas en pantalla).',
  },
  {
    num: '3',
    title: 'Tacha tu cartón',
    desc: 'Si aciertas, tienes 10 segundos para elegir y tachar una casilla de ese color en tu cartón 5×5.',
  },
  {
    num: '4',
    title: '¡Canta BINGO!',
    desc: 'Gana quien complete primero el objetivo de la sala en fila horizontal o columna vertical (las diagonales no cuentan).',
  },
];

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({
  open,
  onClose,
}) => {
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
          aria-label="Cerrar"
          className="absolute right-3.5 top-3.5 rounded-full p-1.5 text-white/40 hover:bg-white/10 hover:text-white transition"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-cyan-400" />
          <h3 className="text-base font-extrabold text-white">
            Cómo se juega
          </h3>
        </div>

        <ol className="space-y-3">
          {STEPS.map((s) => (
            <li
              key={s.num}
              className="flex items-start gap-3 rounded-2xl bg-white/[0.04] p-3"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-pink-500/20 font-mono text-xs font-black text-pink-300">
                {s.num}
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
            <strong className="text-white/80">Truco:</strong> No hace falta
            poner tildes ni escribirlo perfecto; también valen apellidos
            conocidos (ej. <em>Bisbal</em>).
          </p>
          <p>
            <strong className="text-white/80">Modo salón:</strong> Si estáis en
            la misma habitación, activa <em>Modo salón</em> para que suene solo
            en un móvil y evitar eco.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-xl bg-white py-2.5 text-xs font-bold text-slate-950 active:scale-95 transition"
        >
          ¡Entendido!
        </button>
      </div>
    </div>
  );
};
