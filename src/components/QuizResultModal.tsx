import React from 'react';
import type { CompletedQuizResult } from '../types';
import { Icon } from './Icon';

interface QuizResultModalProps {
  result: CompletedQuizResult;
  onReviewAnswers: () => void;
  onSaveToPortfolio: () => void;
  onBackToDashboard: () => void;
  onClose: () => void;
}

function formatDuration(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export const QuizResultModal: React.FC<QuizResultModalProps> = ({
  result,
  onReviewAnswers,
  onSaveToPortfolio,
  onBackToDashboard,
  onClose,
}) => {
  const circumference = 2 * Math.PI * 42; // ~263.89
  const dashOffset = circumference * (1 - Math.max(0, Math.min(100, result.score)) / 100);
  const accuracyPct = ((result.correctCount / result.totalCount) * 100).toFixed(1);

  const gradeLabel =
    result.score >= 90
      ? 'A · Sangat Memuaskan'
      : result.score >= 82
        ? 'A- · Memuaskan'
        : result.score >= 75
          ? 'B+ · Tuntas KKM'
          : 'B · Perlu Review';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-inverse-surface/45 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative z-50 flex flex-col w-full max-w-lg bg-surface-container-lowest rounded-t-[28px] sm:rounded-3xl shadow-2xl max-h-[92dvh] overflow-y-auto">
        {/* Grab Handle */}
        <div className="w-full flex justify-center pt-3 pb-1 sm:hidden">
          <div className="w-10 h-1 rounded-full bg-surface-variant" />
        </div>

        {/* Header Section */}
        <div className="flex items-start justify-between px-5 pt-3 pb-3">
          <div className="flex flex-col gap-1 min-w-0 pr-3">
            <div className="inline-flex items-center gap-1.5 text-primary text-[11px] font-semibold">
              <Icon name="verified" filled className="text-[15px] text-primary" />
              <span>              Ujian Selesai · Hasil Tersimpan</span>
            </div>
            <h2 className="text-[20px] font-bold text-on-surface tracking-tight">Hasil Skor &amp; Analisis Kuis</h2>
            <p className="text-[13px] text-on-surface-variant">
              {result.deckTitle} · {result.totalCount} Soal
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup modal"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center hover:bg-surface-container active:scale-95 transition-all shrink-0"
          >
            <Icon name="close" className="text-[18px]" />
          </button>
        </div>

        {/* Content Core */}
        <div className="flex flex-col gap-4 px-5 pb-6">
          {/* Score Showcase Hero Card */}
          <div className="relative overflow-hidden rounded-2xl bg-surface-container-low p-5 flex flex-col items-center text-center shadow-xs">
            <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-48 h-48 bg-primary/10 rounded-full blur-2xl pointer-events-none" />

            <div className="relative flex items-center justify-center mb-2">
              <svg className="w-28 h-28 transform -rotate-90" viewBox="0 0 100 100">
                <circle
                  className="text-surface-container"
                  cx="50"
                  cy="50"
                  fill="transparent"
                  r="42"
                  stroke="currentColor"
                  strokeWidth="7"
                />
                <circle
                  className="text-primary-container transition-all duration-700"
                  cx="50"
                  cy="50"
                  fill="transparent"
                  r="42"
                  stroke="currentColor"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="round"
                  strokeWidth="7"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center tabular-nums">
                <span className="text-[32px] leading-none font-bold text-on-surface tracking-tight">
                  {result.score}
                </span>
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider mt-1">
                  dari 100
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
              <span className="px-2.5 py-1 rounded-lg bg-tertiary-fixed text-on-tertiary-fixed text-[11px] font-semibold">
                {gradeLabel}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-surface-container-highest text-primary text-[11px] font-semibold">
                {result.score >= 75 ? 'Lulus Target' : 'Perlu Latihan'}
              </span>
            </div>

            <p className="text-[13px] text-on-surface-variant text-center mt-2">
              Skor dihitung dari jawaban benar; soal yang belum dijawab dihitung salah.
            </p>

            {/* 3-Card Matrix Quick Stats */}
            <div className="grid grid-cols-3 gap-2 w-full mt-4 tabular-nums">
              <div className="flex flex-col items-center p-2.5 rounded-xl bg-surface-container-lowest shadow-xs text-center">
                <Icon name="timer" className="text-[18px] text-primary mb-1" />
                <span className="text-[13px] font-semibold text-on-surface">
                  {formatDuration(result.durationSeconds)}
                </span>
                <span className="text-[10px] text-on-surface-variant mt-0.5">Durasi Sesi</span>
              </div>
              <div className="flex flex-col items-center p-2.5 rounded-xl bg-surface-container-lowest shadow-xs text-center">
                <Icon name="check_circle" className="text-[18px] text-tertiary-container mb-1" />
                <span className="text-[13px] font-semibold text-on-surface">
                  {result.correctCount} / {result.totalCount}
                </span>
                <span className="text-[10px] text-on-surface-variant mt-0.5">Akurasi {accuracyPct}%</span>
              </div>
              <div className="flex flex-col items-center p-2.5 rounded-xl bg-surface-container-lowest shadow-xs text-center">
                <Icon name="query_stats" className="text-[18px] text-secondary mb-1" />
                <span className="text-[13px] font-semibold text-on-surface">
                  {result.savedToPortfolio ? `${result.raporImpactDelta > 0 ? '+' : ''}${result.raporImpactDelta.toFixed(1)}` : '—'}
                </span>
                <span className="text-[10px] text-on-surface-variant mt-0.5">
                  {result.savedToPortfolio ? 'Perubahan Rapor' : 'Setelah disimpan'}
                </span>
              </div>
            </div>
          </div>

          {/* AI Cognitive Breakdown Section */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-primary-fixed flex items-center justify-center text-primary">
                  <Icon name="auto_awesome" filled className="text-[15px]" />
                </div>
                <h3 className="text-[15px] font-semibold text-on-surface">Analisis Kekuatan &amp; Evaluasi AI</h3>
              </div>
              <span className="font-mono text-[11px] text-primary font-semibold">Analisis Jawaban</span>
            </div>

            <div className="flex flex-col gap-2">
              {result.topicBreakdown.map((item) => (
                <div key={item.topic} className="flex flex-col gap-1.5 p-3 rounded-xl bg-surface-container-low">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-on-surface truncate">{item.topic}</span>
                    <span
                      className={`font-mono text-[12px] font-semibold tabular-nums ${
                        item.accuracy >= 90 ? 'text-tertiary-container' : 'text-primary'
                      }`}
                    >
                      {item.accuracy}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        item.accuracy >= 90 ? 'bg-tertiary-container' : 'bg-primary-container'
                      }`}
                      style={{ width: `${item.accuracy}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-on-surface-variant flex items-center gap-1 mt-0.5">
                    <Icon
                      name={item.accuracy >= 90 ? 'check' : 'info'}
                      className={`text-[13px] ${item.accuracy >= 90 ? 'text-tertiary' : 'text-secondary'}`}
                    />
                    <span>{item.note}</span>
                  </p>
                </div>
              ))}
            </div>

            {/* AI Executive Note Card */}
            <div className="p-3.5 rounded-xl bg-surface-container-high flex gap-3 items-start mt-0.5">
              <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center text-on-primary shrink-0 mt-0.5">
                <Icon name="psychology" className="text-[16px]" />
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-[11px] text-primary font-semibold tracking-wide uppercase">
                  AI Mentor Insights
                </span>
                <p className="text-[12px] text-on-surface leading-snug">
                  {result.correctCount === result.totalCount
                    ? 'Semua jawaban benar. Pertahankan penguasaan konsep dan kebiasaan belajar ini.'
                    : `Tinjau ${result.totalCount - result.correctCount} soal yang belum tepat dan bandingkan langkah penyelesaian dengan kunci.`}{' '}
                  {result.flaggedDoubt && Object.values(result.flaggedDoubt).some(Boolean)
                    ? ' Prioritaskan soal yang ditandai ragu sebelum ujian resmi.'
                    : ''}
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              onClick={onReviewAnswers}
              className="w-full h-12 px-4 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[13px] font-semibold flex items-center justify-between shadow-md active:scale-[0.98] transition-all"
            >
              <span className="flex items-center gap-2">
                <Icon name="assignment_turned_in" className="text-[20px]" />
                <span>Review Lembar Jawaban &amp; Pembahasan</span>
              </span>
              <Icon name="chevron_right" className="text-[20px]" />
            </button>

            <button
              type="button"
              onClick={onSaveToPortfolio}
              className="w-full h-11 px-4 rounded-xl bg-surface-container text-on-surface text-[13px] font-semibold flex items-center justify-center gap-2 hover:bg-surface-container-high active:scale-[0.98] transition-all"
            >
              <Icon name="folder_shared" className="text-[18px] text-primary" />
              <span>
                {result.savedToPortfolio ? 'Lihat Pembaruan di Rapor Nilai' : 'Simpan ke Portofolio Akademik'}
              </span>
            </button>

            <button
              type="button"
              onClick={onBackToDashboard}
              className="w-full py-2.5 text-center text-[12px] font-semibold text-on-surface-variant hover:text-on-surface transition-colors"
            >
              Kembali ke Dashboard Utama
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
