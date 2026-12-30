import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Play,
  RotateCcw,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  getCategoriesForRoom,
  isSpecialPack,
  MUSIC_PACKS,
  type CategoryId,
  type DifficultyMode,
  type PackId,
} from '@bingo-musical/shared';
import {
  deletePackFromPhone,
  downloadPackToPhone,
  fetchAndStoreCatalog,
  getOfflineAudioBlobUrl,
  loadLocalCatalog,
  loadSavedSongIds,
  syncSavedIdsWithCache,
  type OfflineCatalogSong,
} from '../lib/offlineStore';
import { audioController } from '../lib/audioPlayer';
import { CategoryRoulette } from './CategoryRoulette';
import { useI18n } from '../lib/i18n';

interface OfflineModalProps {
  open: boolean;
  onClose: () => void;
}

export const OfflineModal: React.FC<OfflineModalProps> = ({ open, onClose }) => {
  const { t } = useI18n();
  const [tab, setTab] = useState<'packs' | 'play'>('packs');
  const [catalog, setCatalog] = useState<OfflineCatalogSong[]>(() => loadLocalCatalog());
  const [savedIds, setSavedIds] = useState<Set<string>>(() => loadSavedSongIds());
  const [busyPack, setBusyPack] = useState<PackId | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number; ok: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Tabletop offline play state
  const [selectedPack, setSelectedPack] = useState<PackId>('spanish');
  const [difficulty, setDifficulty] = useState<DifficultyMode>('expert');
  const [phase, setPhase] = useState<'setup' | 'spin' | 'play' | 'reveal'>('setup');
  const [roundNum, setRoundNum] = useState(0);
  const [category, setCategory] = useState<CategoryId>('title');
  const [song, setSong] = useState<OfflineCatalogSong | null>(null);
  const [timeLeft, setTimeLeft] = useState(35);
  const [deckIds, setDeckIds] = useState<string[]>([]);
  const [playersInput, setPlayersInput] = useState('');
  const [scores, setScores] = useState<Record<string, number>>({});
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      audioController.stop();
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
      return;
    }
    syncSavedIdsWithCache().then(setSavedIds).catch(() => {});
    if (navigator.onLine) {
      fetchAndStoreCatalog()
        .then(setCatalog)
        .catch(() => {});
    }
  }, [open]);

  // Countdown + spin transition
  useEffect(() => {
    if (phase === 'spin') {
      audioController.stop();
      audioController.playRouletteMusic();
      const id = window.setTimeout(() => {
        setPhase('play');
        setTimeLeft(35);
        if (blobUrlRef.current) {
          audioController.playTrack(blobUrlRef.current, 0, true);
        }
      }, 8000);
      return () => window.clearTimeout(id);
    }
    if (phase === 'play') {
      const id = window.setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            audioController.pause();
            setPhase('reveal');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => window.clearInterval(id);
    }
  }, [phase, roundNum]);

  const packSongsMap = useMemo(() => {
    const map = new Map<PackId, OfflineCatalogSong[]>();
    for (const p of MUSIC_PACKS) {
      map.set(p.id, catalog.filter((s) => s.packs.includes(p.id)));
    }
    return map;
  }, [catalog]);

  const downloadedPacks = useMemo(
    () =>
      MUSIC_PACKS.filter((p) => {
        const list = packSongsMap.get(p.id) ?? [];
        return list.some((s) => savedIds.has(s.id));
      }),
    [packSongsMap, savedIds]
  );

  useEffect(() => {
    if (
      downloadedPacks.length > 0 &&
      !downloadedPacks.some((p) => p.id === selectedPack)
    ) {
      setSelectedPack(downloadedPacks[0].id);
    }
  }, [downloadedPacks, selectedPack]);

  const activeCategories = useMemo(
    () => getCategoriesForRoom(difficulty, [selectedPack]),
    [difficulty, selectedPack]
  );

  const playerNames = useMemo(
    () =>
      playersInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 12),
    [playersInput]
  );

  const handleDownload = async (packId: PackId) => {
    setErrorMsg(null);
    let list = packSongsMap.get(packId) ?? [];
    if (list.length === 0) {
      try {
        const fresh = await fetchAndStoreCatalog();
        setCatalog(fresh);
        list = fresh.filter((s) => s.packs.includes(packId));
      } catch {
        setErrorMsg('Necesitas internet para descargar packs.');
        return;
      }
    }
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBusyPack(packId);
    setProgress({ done: 0, total: list.length, ok: 0 });
    try {
      const updated = await downloadPackToPhone(
        list,
        (done, total, ok) => setProgress({ done, total, ok }),
        ctrl.signal
      );
      setSavedIds(new Set(updated));
    } catch {
      setErrorMsg('Espacio insuficiente o error de conexión.');
    } finally {
      setBusyPack(null);
      setProgress(null);
    }
  };

  const handleDelete = async (packId: PackId) => {
    const list = packSongsMap.get(packId) ?? [];
    const updated = await deletePackFromPhone(list);
    setSavedIds(new Set(updated));
  };

  const startRound = async () => {
    audioController.unlock();
    const available = (packSongsMap.get(selectedPack) ?? []).filter((s) =>
      savedIds.has(s.id)
    );
    if (available.length === 0) return;

    let pool = deckIds.length > 0 ? deckIds : available.map((s) => s.id);
    pool = [...pool];
    const pickIdx = Math.floor(Math.random() * pool.length);
    const chosenId = pool.splice(pickIdx, 1)[0];
    setDeckIds(pool);
    const chosen = available.find((s) => s.id === chosenId) ?? available[0];

    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    blobUrlRef.current = await getOfflineAudioBlobUrl(chosen.id);
    const nextCat = activeCategories[Math.floor(Math.random() * activeCategories.length)];
    setSong(chosen);
    setCategory(nextCat);
    setRoundNum((n) => n + 1);
    setPhase('spin');
  };

  const answerTextFor = (s: OfflineCatalogSong, cat: CategoryId): string => {
    switch (cat) {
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
        return String(s.year);
      case 'year_pm2':
        return `${s.year} (±2)`;
      case 'year_pm3':
        return `${s.year} (±3)`;
      case 'year_pm4':
        return `${s.year} (±4)`;
      case 'decade':
        return `${Math.floor(s.year / 10) * 10}s`;
      case 'before_2000':
        return `${s.year < 2000 ? t.before2000Btn : t.after2000Btn} (${s.year})`;
      case 'before_1850':
        return `${s.year < 1850 ? t.before1850Btn : t.after1850Btn} (${s.year})`;
      case 'media_format':
        return s.mediaFormat === 'series' ? t.mediaSeries : t.mediaMovie;
      case 'production_country':
        return s.country === 'uk' ? t.countryUK : s.country === 'eu' ? t.countryEU : s.country === 'other' ? t.countryOther : t.countryUS;
      case 'game_origin':
        return s.gameOrigin === 'nintendo' ? t.gameNintendo : s.gameOrigin === 'playstation' ? t.gamePlayStation : s.gameOrigin === 'japan' ? t.gameJapan : t.gamePcMulti;
      case 'eurovision_country':
        return s.eurovisionCountry ?? '';
      case 'eurovision_winner':
        return s.eurovisionWinner ? t.euroWon : t.euroNotWon;
      case 'classical_century':
        return `${t.centuryPrefix} ${s.classicalCentury === '17' ? 'XVII' : s.classicalCentury === '18' ? 'XVIII' : s.classicalCentury === '20' ? 'XX' : 'XIX'}`;
      case 'composer_country':
        return s.composerCountry === 'it' ? t.composerIt : s.composerCountry === 'fr' ? t.composerFr : s.composerCountry === 'other' ? t.composerOther : t.composerDeAt;
      case 'tv_kind':
        return s.tvKind === 'show' ? t.tvShow : t.tvSeries;
      case 'christmas_kind':
        return s.christmasKind === 'carol' ? t.christmasCarol : t.christmasPop;
      case 'christmas_lang':
        return s.christmasLang === 'es' ? t.langSpanish : t.langEnglish;
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 py-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90dvh] w-full max-w-sm flex-col rounded-3xl bg-[#131522] p-5 ring-1 ring-white/10 shadow-2xl"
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

        <div className="mb-3 flex items-center gap-2">
          <WifiOff className="h-4 w-4 text-amber-400" />
          <h3 className="text-base font-extrabold text-white">Modo offline</h3>
          <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-bold text-white/70">
            {savedIds.size} audios
          </span>
        </div>

        <div className="mb-3 grid grid-cols-2 rounded-xl bg-white/[0.05] p-1">
          <button
            type="button"
            onClick={() => {
              audioController.stop();
              setPhase('setup');
              setTab('packs');
            }}
            className={`rounded-lg py-1.5 text-xs font-bold transition ${
              tab === 'packs' ? 'bg-white text-slate-950' : 'text-white/60'
            }`}
          >
            Descargar packs
          </button>
          <button
            type="button"
            onClick={() => setTab('play')}
            className={`rounded-lg py-1.5 text-xs font-bold transition ${
              tab === 'play' ? 'bg-white text-slate-950' : 'text-white/60'
            }`}
          >
            Jugar ({downloadedPacks.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto pr-0.5 space-y-2.5">
          {tab === 'packs' && (
            <>
              <p className="text-[11px] leading-snug text-white/50">
                Descarga los packs en este móvil con Wi-Fi (~0,5 MB/tema). Después podrás jugar en <b>Airplane mode</b>.
              </p>
              {errorMsg && (
                <p className="rounded-xl bg-rose-500/15 px-3 py-2 text-[11px] text-rose-300">
                  {errorMsg}
                </p>
              )}
              {busyPack && progress && (
                <div className="space-y-1.5 rounded-xl bg-cyan-500/15 p-3 ring-1 ring-cyan-400/35">
                  <div className="flex items-center justify-between text-xs font-bold text-cyan-200">
                    <span>{t.packs[busyPack]} ({progress.done}/{progress.total})</span>
                    <button
                      type="button"
                      onClick={() => abortRef.current?.abort()}
                      className="text-[11px] text-rose-300 underline"
                    >
                      Parar
                    </button>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-cyan-400 transition-all"
                      style={{ width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              {MUSIC_PACKS.map((pack) => {
                const list = packSongsMap.get(pack.id) ?? [];
                const savedCount = list.filter((s) => savedIds.has(s.id)).length;
                const estMb = Math.round(list.length * 0.52);
                const full = list.length > 0 && savedCount >= list.length * 0.95;
                return (
                  <div
                    key={pack.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3 py-2 ring-1 ring-white/[0.06]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-white">
                        {pack.emoji} {t.packs[pack.id]}
                      </div>
                      <div className="text-[10px] text-white/45">
                        {savedCount}/{list.length || '?'} · ~{estMb || '?'} MB
                        {isSpecialPack(pack.id) ? ' · Especial' : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {savedCount > 0 && (
                        <button
                          type="button"
                          disabled={Boolean(busyPack)}
                          onClick={() => handleDelete(pack.id)}
                          aria-label="Borrar"
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] text-white/50 hover:text-rose-400 disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={Boolean(busyPack) || full}
                        onClick={() => handleDownload(pack.id)}
                        className={`flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold disabled:opacity-50 ${
                          full
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'on-color bg-pink-500 text-white'
                        }`}
                      >
                        {full ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <>
                            <Download className="h-3.5 w-3.5" />
                            <span>{savedCount > 0 ? 'Seguir' : 'Bajar'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {tab === 'play' && downloadedPacks.length === 0 && (
            <div className="py-8 text-center text-xs text-white/50">
              Primero descarga al menos un pack en la pestaña <b>Descargar packs</b>.
            </div>
          )}

          {tab === 'play' && downloadedPacks.length > 0 && phase === 'setup' && (
            <div className="space-y-3">
              <div>
                <div className="mb-1 text-[11px] font-semibold text-white/50">Pack descargado</div>
                <select
                  value={selectedPack}
                  onChange={(e) => {
                    setSelectedPack(e.target.value as PackId);
                    setDeckIds([]);
                  }}
                  className="w-full rounded-xl bg-white/[0.07] px-3 py-2.5 text-base sm:text-xs font-bold text-white ring-1 ring-white/10"
                >
                  {downloadedPacks.map((p) => (
                    <option key={p.id} value={p.id} className="bg-slate-900">
                      {p.emoji} {t.packs[p.id]} (
                      {(packSongsMap.get(p.id) ?? []).filter((s) => savedIds.has(s.id)).length})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(['expert', 'easy'] as DifficultyMode[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    className={`rounded-xl py-2 text-xs font-bold ${
                      difficulty === d ? 'bg-white text-slate-950' : 'bg-white/[0.05] text-white/60'
                    }`}
                  >
                    {d === 'expert' ? t.expert : t.easy}
                  </button>
                ))}
              </div>
              <div>
                <div className="mb-1 text-[11px] font-semibold text-white/50">
                  Marcador opcional (nombres separados por coma)
                </div>
                <input
                  type="text"
                  value={playersInput}
                  onChange={(e) => setPlayersInput(e.target.value)}
                  placeholder="Ana, Luis, Paco..."
                  className="w-full rounded-xl bg-white/[0.06] px-3 py-2 text-base sm:text-xs text-white ring-1 ring-white/10 placeholder:text-white/30"
                />
              </div>
              <button
                type="button"
                onClick={startRound}
                className="on-color flex w-full items-center justify-center gap-2 rounded-2xl bg-pink-500 py-3 text-sm font-bold text-white active:scale-95 transition"
              >
                <Play className="h-4 w-4 fill-white" />
                <span>Empezar partida offline</span>
              </button>
            </div>
          )}

          {tab === 'play' && phase === 'spin' && (
            <CategoryRoulette
              difficulty={difficulty}
              categories={activeCategories}
              targetCategory={category}
              roundNumber={roundNum}
            />
          )}

          {tab === 'play' && phase === 'play' && song && (
            <div className="space-y-4 py-2 text-center">
              <span
                className="on-color inline-block rounded-full px-3.5 py-1 text-xs font-bold text-white"
                style={{ backgroundColor: CATEGORIES[category].colorHex }}
              >
                {t.categories[category].label}
              </span>
              <h4 className="text-lg font-extrabold text-white">
                {t.categories[category].prompt}
              </h4>
              <div className="font-mono text-5xl font-black text-amber-300 tabular-nums">
                {timeLeft}s
              </div>
              <button
                type="button"
                onClick={() => {
                  audioController.pause();
                  setPhase('reveal');
                }}
                className="w-full rounded-2xl bg-white py-3 text-sm font-bold text-slate-950 active:scale-95 transition"
              >
                Revelar respuesta
              </button>
            </div>
          )}

          {tab === 'play' && phase === 'reveal' && song && (
            <div className="space-y-3 py-1 text-center">
              <div
                className="on-color rounded-2xl p-4 text-white"
                style={{ backgroundColor: CATEGORIES[category].colorHex }}
              >
                <div className="text-[11px] font-bold uppercase opacity-80">
                  {t.categories[category].label}
                </div>
                <div className="mt-1 text-2xl font-black leading-tight">
                  {answerTextFor(song, category)}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.05] p-3 text-xs text-white/80">
                <div className="text-sm font-extrabold text-white">{song.title}</div>
                <div className="text-white/60">{song.artist} · {song.year}</div>
              </div>
              {playerNames.length > 0 && (
                <div className="space-y-1.5 text-left">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-white/45">
                    Sumar punto (+1 acierto)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {playerNames.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() =>
                          setScores((prev) => ({ ...prev, [n]: (prev[n] ?? 0) + 1 }))
                        }
                        className="rounded-full bg-white/[0.07] px-3 py-1 text-xs font-bold text-white active:scale-95"
                      >
                        {n}: {scores[n] ?? 0} +
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    audioController.stop();
                    setPhase('setup');
                  }}
                  className="flex items-center justify-center gap-1 rounded-xl bg-white/[0.07] py-2.5 text-xs font-bold text-white/80"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Ajustes</span>
                </button>
                <button
                  type="button"
                  onClick={startRound}
                  className="on-color rounded-xl bg-pink-500 py-2.5 text-xs font-bold text-white"
                >
                  Siguiente ronda
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
