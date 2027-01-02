import React from 'react';
import { Check, History, Music2, X } from 'lucide-react';
import {
  CATEGORIES,
  type CategoryId,
  type RoundHistoryEntry,
} from '@bingo-musical/shared';
import { useI18n } from '../lib/i18n';

interface HistoryModalProps {
  open: boolean;
  history: RoundHistoryEntry[];
  onClose: () => void;
}

export const HistoryModal: React.FC<HistoryModalProps> = ({
  open,
  history,
  onClose,
}) => {
  const { t } = useI18n();
  if (!open) return null;

  const formatCorrect = (entry: RoundHistoryEntry) => {
    const s = entry.song;
    switch (entry.category) {
      case 'title':
        return s.title;
      case 'artist':
      case 'composer':
        return s.artist;
      case 'work_title':
      case 'anime_title':
      case 'game_title':
        return s.workTitle ?? s.title;
      case 'lead_star':
        return s.leadStar ?? s.artist;
      case 'exact_year':
      case 'year_pm2':
      case 'year_pm3':
      case 'year_pm4':
        return String(s.year);
      case 'decade':
        return `${s.decade}s`;
      case 'before_2000':
        return s.year < 2000 ? t.before2000Btn : t.after2000Btn;
      case 'before_1850':
        return s.year < 1850 ? t.before1850Btn : t.after1850Btn;
      case 'eurovision_country':
        return s.eurovisionCountry ?? '';
      case 'eurovision_winner':
        return s.eurovisionWinner ? t.euroWon : t.euroNotWon;
      case 'media_format':
        return s.mediaFormat === 'series' ? t.mediaSeries : t.mediaMovie;
      case 'production_country':
        return s.country === 'uk'
          ? t.countryUK
          : s.country === 'eu'
          ? t.countryEU
          : s.country === 'other'
          ? t.countryOther
          : t.countryUS;
      case 'game_origin':
        return s.gameOrigin === 'nintendo'
          ? t.gameNintendo
          : s.gameOrigin === 'playstation'
          ? t.gamePlayStation
          : s.gameOrigin === 'japan'
          ? t.gameJapan
          : t.gamePcMulti;
      case 'classical_century':
        return `${t.centuryPrefix} ${s.classicalCentury ?? 'XIX'}`;
      case 'composer_country':
        return s.composerCountry === 'it'
          ? t.composerIt
          : s.composerCountry === 'fr'
          ? t.composerFr
          : s.composerCountry === 'other'
          ? t.composerOther
          : t.composerDeAt;
      case 'tv_kind':
        return s.tvKind === 'show' ? t.tvShow : t.tvSeries;
      case 'christmas_kind':
        return s.christmasKind === 'carol' ? t.christmasCarol : t.christmasPop;
      case 'christmas_lang':
        return s.christmasLang === 'es' ? t.langSpanish : t.langEnglish;
    }
  };

  const formatRaw = (cat: CategoryId, raw: string) => {
    if (!raw) return t.noAnswerShort;
    if (cat === 'decade') return `${raw}s`;
    if (cat === 'before_2000') return raw === 'before' ? t.before2000Btn : t.after2000Btn;
    if (cat === 'before_1850') return raw === 'before' ? t.before1850Btn : t.after1850Btn;
    if (cat === 'eurovision_winner') return raw === 'yes' ? t.euroWon : t.euroNotWon;
    if (cat === 'media_format') return raw === 'series' ? t.mediaSeries : t.mediaMovie;
    if (cat === 'tv_kind') return raw === 'show' ? t.tvShow : t.tvSeries;
    if (cat === 'christmas_kind') return raw === 'carol' ? t.christmasCarol : t.christmasPop;
    if (cat === 'christmas_lang') return raw === 'es' ? t.langSpanish : t.langEnglish;
    return raw;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 py-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[88dvh] w-full max-w-md flex-col rounded-3xl bg-[#131522] p-5 ring-1 ring-white/10 shadow-2xl"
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
          <History className="h-5 w-5 text-cyan-400" />
          <h3 className="text-base font-extrabold text-white">
            {t.historyTitle} ({history.length})
          </h3>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-0.5">
          {history.length === 0 ? (
            <p className="py-10 text-center text-xs text-white/40">
              {t.historyEmpty}
            </p>
          ) : (
            [...history].reverse().map((entry) => {
              const catMeta = CATEGORIES[entry.category];
              return (
                <article
                  key={entry.roundNumber}
                  className="rounded-2xl bg-white/[0.045] p-3 ring-1 ring-white/[0.07] space-y-2.5"
                >
                  <div className="flex items-center gap-3">
                    {entry.song.artworkUrl ? (
                      <img
                        src={entry.song.artworkUrl}
                        alt={entry.song.title}
                        className="h-12 w-12 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10">
                        <Music2 className="h-5 w-5 text-white/60" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-bold text-white/40">
                          R{entry.roundNumber}
                        </span>
                        <span
                          className="on-color rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                          style={{ backgroundColor: catMeta.colorHex }}
                        >
                          {t.categories[entry.category].shortLabel}
                        </span>
                        {entry.forcedByHost && (
                          <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                            👑
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-sm font-extrabold text-white">
                        {entry.song.title}
                      </div>
                      <div className="truncate text-[11px] text-white/55">
                        {entry.song.artist} · {entry.song.year}
                        {formatCorrect(entry) ? ` · ${formatCorrect(entry)}` : ''}
                      </div>
                    </div>
                  </div>

                  {entry.answers.length > 0 && (
                    <div className="grid grid-cols-1 gap-1 border-t border-white/[0.06] pt-2">
                      {entry.answers.map((ans) => (
                        <div
                          key={ans.playerId}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-semibold text-white/85">
                              {ans.playerName}:
                            </span>{' '}
                            <span className="text-white/55">
                              {formatRaw(entry.category, ans.rawAnswer)}
                            </span>
                          </div>
                          {ans.isCorrect ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400 stroke-[3]" />
                          ) : (
                            <X className="h-3.5 w-3.5 shrink-0 text-rose-400 stroke-[2.5]" />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
