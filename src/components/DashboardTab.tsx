import React, { useState } from 'react';
import type { ExamItem, ReflectionQuote, StudyTask, TabId } from '../types';
import { Icon } from './Icon';
import { usePersistentState } from '../utils/persistentState';
import { useAuth } from '../contexts/AuthContext';

interface DashboardTabProps {
  quotes: ReflectionQuote[];
  cumulativeScore: number;
  scoreDelta: number | null;
  gpaEquivalent: number;
  showGpa: boolean;
  regularAvg: number;
  estimatedSas: number;
  nearestExam: ExamItem | null;
  todayTask: StudyTask | null;
  onToggleExamAlarm: (examId: string) => void;
  onNavigateTab: (tab: TabId) => void;
  onShowToast: (msg: string) => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  quotes,
  cumulativeScore,
  scoreDelta,
  gpaEquivalent,
  showGpa,
  regularAvg,
  estimatedSas,
  nearestExam,
  todayTask,
  onToggleExamAlarm,
  onNavigateTab,
  onShowToast,
}) => {
  const { user } = useAuth();
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [bookmarkedQuoteIds, setBookmarkedQuoteIds] = usePersistentState<string[]>(
    'focus-study-bookmarked-quotes-v1',
    [],
    user?.id,
  );

  const activeQuote = quotes[quoteIdx % quotes.length];
  const bookmarked = bookmarkedQuoteIds.includes(activeQuote.id);
  const targetProgressPct = Math.min(100, (cumulativeScore / 90) * 100);
  const scoreDeltaLabel = scoreDelta === null ? null : `${scoreDelta > 0 ? '+' : ''}${scoreDelta.toFixed(1)}`;
  const cumulativePredicate =
    cumulativeScore >= 93
      ? 'A'
      : cumulativeScore >= 90
        ? 'A-'
        : cumulativeScore >= 85
          ? 'B+'
          : cumulativeScore >= 80
            ? 'B'
            : 'Perlu Perhatian';

  const handleShareQuote = async () => {
    const shareText = `${activeQuote.quote} — ${activeQuote.author}`;
    try {
      if (navigator.share) {
        await navigator.share({ text: shareText });
        return;
      }
      if (!navigator.clipboard?.writeText) {
        onShowToast('Browser ini tidak mendukung berbagi atau menyalin kutipan.');
        return;
      }
      await navigator.clipboard.writeText(shareText);
      onShowToast('Kutipan refleksi disalin ke clipboard.');
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      onShowToast('Kutipan tidak berhasil dibagikan.');
    }
  };

  return (
    <div className="flex flex-col w-full gap-6">
      {/* Refleksi Pagi / Verse of the Day */}
      <section className="relative overflow-hidden rounded-2xl bg-surface-container-lowest p-6 shadow-sm border border-outline-variant/30">
        <div className="absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-primary/5 blur-2xl pointer-events-none" />
        <div className="absolute -left-8 -top-8 w-32 h-32 rounded-full bg-secondary-container/10 blur-xl pointer-events-none" />

        <div className="relative z-10 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setQuoteIdx((prev) => (prev + 1) % quotes.length)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container text-primary text-[11px] font-semibold tracking-wide hover:bg-surface-container-high transition-colors whitespace-nowrap shrink-0"
              title="Ganti kutipan refleksi"
            >
              <Icon name="auto_awesome" filled className="text-[15px]" />
              <span>Refleksi Pagi</span>
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Simpan Kutipan"
                onClick={() => {
                  const next = !bookmarked;
                  setBookmarkedQuoteIds((prev) =>
                    next ? [...prev, activeQuote.id] : prev.filter((id) => id !== activeQuote.id)
                  );
                  onShowToast(next ? 'Kutipan disimpan ke favorit' : 'Kutipan dihapus dari favorit');
                }}
                className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-surface-container transition-all"
              >
                <Icon name={bookmarked ? 'bookmark' : 'bookmark_border'} filled={bookmarked} className="text-[20px]" />
              </button>
              <button
                type="button"
                aria-label="Bagikan Kutipan"
                onClick={handleShareQuote}
                className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-surface-container transition-all"
              >
                <Icon name="ios_share" className="text-[20px]" />
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <blockquote className="text-[20px] leading-snug tracking-tight italic font-serif text-on-surface">
              {activeQuote.quote}
            </blockquote>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-semibold">
              <span className="text-on-surface-variant tracking-wider uppercase">{activeQuote.author}</span>
              <span className="text-tertiary-container">{activeQuote.tag}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Responsive 2-column split on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Status Akademik & Nilai Terkini */}
        <section className="lg:col-span-7 rounded-2xl bg-surface-container-lowest p-6 shadow-sm border border-outline-variant/30 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-primary-fixed flex items-center justify-center text-primary shrink-0">
                  <Icon name="analytics" className="text-[20px]" />
                </div>
                <div className="flex flex-col min-w-0">
                  <h2 className="text-[16px] font-semibold text-on-surface truncate">Status Akademik</h2>
                  <span className="text-[11px] font-semibold text-on-surface-variant truncate">
                    Semester Gasal · Tahun Ajaran {new Date().getFullYear()}/{String(new Date().getFullYear() + 1).slice(-2)}
                  </span>
                </div>
              </div>
              <span className="text-[12px] font-mono font-semibold text-primary shrink-0">Aktif</span>
            </div>

            {/* Ringkasan IPK / Rata-rata Berjalan */}
            <div className={`grid ${showGpa ? 'grid-cols-2' : 'grid-cols-1'} gap-3 pt-1`}>
              <div className="p-4 rounded-xl bg-surface-container-low flex flex-col justify-between">
                <span className="text-[11px] font-semibold text-on-surface-variant">Rata-rata Berjalan</span>
                <div className="flex items-baseline gap-1 mt-1 tabular-nums">
                  <span className="text-[32px] leading-10 font-bold text-on-surface">{cumulativeScore.toFixed(1)}</span>
                  <span className="text-[13px] font-medium text-on-surface-variant">/ 100</span>
                </div>
                <span className="text-[11px] font-semibold text-tertiary-container mt-1 inline-flex items-center gap-0.5 tabular-nums">
                  {scoreDelta === null ? (
                    'Belum ada perubahan nilai'
                  ) : (
                    <>
                      <Icon name={scoreDelta < 0 ? 'arrow_downward' : 'arrow_upward'} className="text-[14px]" />{' '}
                      {scoreDeltaLabel} poin perubahan terakhir
                    </>
                  )}
                </span>
              </div>

              {showGpa && (
                <div className="p-4 rounded-xl bg-surface-container-low flex flex-col justify-between">
                  <span className="text-[11px] font-semibold text-on-surface-variant">IPK (Ekuivalen)</span>
                  <div className="flex items-baseline gap-1 mt-1 tabular-nums">
                    <span className="text-[32px] leading-10 font-bold text-primary">{gpaEquivalent.toFixed(2)}</span>
                    <span className="text-[13px] font-medium text-on-surface-variant">/ 4.00</span>
                  </div>
                  <span className="text-[11px] font-semibold text-on-surface-variant mt-1">
                    Predikat: {cumulativePredicate}
                  </span>
                </div>
              )}
            </div>

            {/* Progress Target & Bobot Penilaian */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-on-surface font-medium">Progres Target Semester (Target: 90.0)</span>
                <span className="text-primary font-mono font-bold tabular-nums">{targetProgressPct.toFixed(1)}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-500"
                  style={{ width: `${targetProgressPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between pt-2 text-[13px]">
                <span className="text-on-surface-variant">Nilai Reguler (60%)</span>
                <span className="font-mono text-on-surface font-semibold tabular-nums">{regularAvg.toFixed(1)}</span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-on-surface-variant">Estimasi SAT/SAS (40%)</span>
                <span className="font-mono text-on-surface font-semibold tabular-nums">{estimatedSas.toFixed(1)}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('nilai')}
            className="w-full mt-1 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-surface-container-low hover:bg-surface-container text-primary text-[14px] font-semibold transition-colors whitespace-nowrap"
          >
            <span>Lihat Detail Rapor</span>
            <Icon name="arrow_forward" className="text-[18px]" />
          </button>
        </section>

        {/* Countdown & Agenda Ujian Prioritas */}
        <section className="lg:col-span-5 rounded-2xl bg-surface-container-lowest p-6 shadow-sm border border-outline-variant/30 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-error-container/40 flex items-center justify-center text-error shrink-0">
                  <Icon name="schedule" className="text-[20px]" />
                </div>
                <div className="flex flex-col min-w-0">
                  <h2 className="text-[16px] font-semibold text-on-surface truncate">Ujian Prioritas Terdekat</h2>
                  <span className="text-[11px] font-semibold text-on-surface-variant truncate">Jadwal ujian berikutnya</span>
                </div>
              </div>
              {nearestExam && (
                <span className="text-[11px] font-bold tracking-wide text-on-error-container bg-error-container/60 px-2.5 py-1 rounded-md shrink-0 whitespace-nowrap">
                  {nearestExam.countdownLabel}
                </span>
              )}
            </div>

            {/* Highlight Jadwal Ujian */}
            {nearestExam ? (
            <div className="rounded-xl p-4 bg-surface-container-low flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col min-w-0">
                  <span className="text-[11px] text-primary font-bold uppercase tracking-wider">{nearestExam.subject}</span>
                  <h3 className="text-[16px] font-semibold text-on-surface mt-0.5 leading-snug">{nearestExam.title}</h3>
                </div>
                <button
                  type="button"
                  aria-label="Toggle Alarm Ujian"
                  onClick={() => onToggleExamAlarm(nearestExam.id)}
                  className={`w-10 h-10 rounded-full bg-surface-container-lowest flex items-center justify-center text-primary shadow-xs hover:scale-105 active:scale-95 transition-all shrink-0 ${
                    nearestExam.alarmEnabled ? 'opacity-100' : 'opacity-50'
                  }`}
                >
                  <Icon
                    name={nearestExam.alarmEnabled ? 'notifications_active' : 'notifications_off'}
                    filled={nearestExam.alarmEnabled}
                    className="text-[19px]"
                  />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-outline-variant/20 text-[13px]">
                <div className="flex items-center gap-2 text-on-surface-variant">
                  <Icon name="alarm" className="text-[16px]" />
                  <span className="text-on-surface font-medium tabular-nums">{nearestExam.timeRange}</span>
                </div>
                <div className="flex items-center gap-2 text-on-surface-variant">
                  <Icon name="room" className="text-[16px]" />
                  <span className="text-on-surface font-medium truncate">{nearestExam.room}</span>
                </div>
              </div>
            </div>
              ) : (
                <p className="rounded-xl bg-surface-container-low p-4 text-[13px] text-on-surface-variant">
                  Belum ada ujian mendatang. Tambahkan jadwal baru di tab Jadwal.
                </p>
              )}

            {/* Sub-jadwal Hari Ini */}
            <div className="space-y-2">
              <span className="text-[11px] text-on-surface-variant font-semibold tracking-wide uppercase block">
                Sesi Belajar Hari Ini
              </span>
              {todayTask ? (
                <button
                  type="button"
                  onClick={() => onNavigateTab('jadwal')}
                  className="w-full text-left flex items-center justify-between p-3 rounded-xl bg-surface-container-low/70 hover:bg-surface-container transition-colors gap-3"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-[13px] font-medium text-on-surface truncate">{todayTask.title}</span>
                    <span className="text-[11px] text-on-surface-variant truncate">{todayTask.subtitle}</span>
                  </div>
                  <Icon name="arrow_forward_ios" className="text-[16px] text-primary shrink-0" />
                </button>
              ) : (
                <p className="rounded-xl bg-surface-container-low p-3 text-[12px] text-on-surface-variant">
                  Tidak ada sesi belajar tersisa hari ini.
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('quiz')}
            className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[14px] font-semibold transition-colors whitespace-nowrap"
          >
            <Icon name="neurology" className="text-[18px]" />
            <span>Mulai Latihan Soal SAT</span>
          </button>
        </section>
      </div>

    </div>
  );
};
