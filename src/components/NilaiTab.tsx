import React, { useState } from 'react';
import type { CompletedQuizResult, SemesterGrade, SubjectComponent, SubjectGrade } from '../types';
import { Icon } from './Icon';
import { apiFetch } from '../utils/apiFetch';
import { getSubjectComponentAverage, MAX_GRADE_COMPONENTS, readGradeSpreadsheet } from '../utils/gradeSpreadsheet';

interface SpreadsheetImportGroup {
  subjectName: string;
  components: SubjectComponent[];
}

interface NilaiTabProps {
  subjects: SubjectGrade[];
  extraSubjects: SubjectGrade[];
  cumulativeScore: number;
  semesterGrades: SemesterGrade[];
  onSemesterScoreChange: (id: string, score: number) => void;
  gpaEquivalent: number;
  showGpa: boolean;
  formatifAvg: number;
  sasValue: number;
  lastSavedQuiz: CompletedQuizResult | null;
  onSasValueChange: (value: number) => void;
  onApplyOcrGrades: (updates: Array<{ subjectName: string; score: number; componentName: string }>) => number;
  onApplySpreadsheetGrades: (updates: Array<{ subjectName: string; components: SubjectComponent[] }>) => void;
  onPracticeSubject: (subjectId: string) => void;
  onShowToast: (msg: string) => void;
}

export const NilaiTab: React.FC<NilaiTabProps> = ({
  subjects,
  extraSubjects,
  cumulativeScore,
  semesterGrades,
  onSemesterScoreChange,
  gpaEquivalent,
  showGpa,
  formatifAvg,
  sasValue,
  lastSavedQuiz,
  onSasValueChange,
  onApplyOcrGrades,
  onApplySpreadsheetGrades,
  onPracticeSubject,
  onShowToast,
}) => {
  const [showAllSubjects, setShowAllSubjects] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [spreadsheetModalOpen, setSpreadsheetModalOpen] = useState(false);
  const [spreadsheetLoading, setSpreadsheetLoading] = useState(false);
  const [spreadsheetError, setSpreadsheetError] = useState<string | null>(null);
  const [spreadsheetFileName, setSpreadsheetFileName] = useState('');
  const [spreadsheetPreview, setSpreadsheetPreview] = useState<SpreadsheetImportGroup[] | null>(null);

  // OCR Modal State
  const [ocrModalOpen, setOcrModalOpen] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrImage, setOcrImage] = useState<{ base64: string; mimeType: string; name: string } | null>(null);
  const [ocrSampleText, setOcrSampleText] = useState('');

  const isPostQuiz = Boolean(lastSavedQuiz);
  const impact = lastSavedQuiz?.raporImpactDelta ?? 0;
  const impactLabel = `${impact > 0 ? '+' : ''}${impact.toFixed(1)}`;
  const projectedFinal = formatifAvg * 0.6 + sasValue * 0.4;
  const totalAssessmentCount = [...subjects, ...extraSubjects].reduce(
    (total, subject) => total + subject.components.length,
    0
  );
  const totalAssessmentScores = [...subjects, ...extraSubjects].flatMap((subject) =>
    subject.components.map((component) => component.score)
  );
  const overallAssessmentAverage =
    totalAssessmentScores.length > 0
      ? totalAssessmentScores.reduce((total, score) => total + score, 0) / totalAssessmentScores.length
      : null;
  const spreadsheetPreviewRows = (spreadsheetPreview ?? []).flatMap((group) =>
    group.components.map((component) => ({
      subjectName: group.subjectName,
      componentName: component.label,
      score: component.score,
    }))
  );
  const spreadsheetPreviewAverage =
    spreadsheetPreviewRows.length > 0
      ? getSubjectComponentAverage(spreadsheetPreviewRows)
      : null;

  // The report rubric assigns grade A from 93 points.
  const rawRequiredSasForA = (93 - formatifAvg * 0.6) / 0.4;
  const requiredSasForA = Math.max(0, Math.min(100, rawRequiredSasForA));
  const canReachA = rawRequiredSasForA <= 100;
  const alreadyReachedA = rawRequiredSasForA <= 0;

  const getProjectionMeta = (score: number) => {
    if (score >= 93) {
      return {
        predikat: 'A (Cum Laude)',
        badge: 'Sempurna',
        badgeStyle: 'bg-tertiary-container text-on-tertiary',
        statusText: 'Melampaui target optimal',
        statusColor: 'text-tertiary-container',
        icon: 'workspace_premium',
      };
    }
    if (score >= 90) {
      return {
        predikat: 'A- (Sangat Baik)',
        badge: 'Aman Lulus',
        badgeStyle: 'bg-tertiary-container text-on-tertiary',
        statusText: 'Sangat Aman Lulus Target',
        statusColor: 'text-tertiary-container',
        icon: 'verified',
      };
    }
    if (score >= 85) {
      return {
        predikat: 'B+ (Baik)',
        badge: 'Lulus Standar',
        badgeStyle: 'bg-secondary-fixed text-on-secondary-fixed',
        statusText: 'Memenuhi KKM Kelulusan',
        statusColor: 'text-secondary',
        icon: 'check_circle',
      };
    }
    if (score >= 80) {
      return {
        predikat: 'B (Perlu Perhatian)',
        badge: 'Lulus Standar',
        badgeStyle: 'bg-secondary-fixed text-on-secondary-fixed',
        statusText: 'Memenuhi KKM Kelulusan',
        statusColor: 'text-secondary',
        icon: 'check_circle',
      };
    }
    return {
      predikat: 'Di Bawah Target',
      badge: 'Di Bawah Target',
      badgeStyle: 'bg-error-container text-on-error-container',
      statusText: 'Perlu Remediasi SAS',
      statusColor: 'text-error',
      icon: 'warning',
    };
  };

  const projMeta = getProjectionMeta(projectedFinal);
  const currentReportMeta = getProjectionMeta(cumulativeScore);
  const visibleSubjects = showAllSubjects ? [...subjects, ...extraSubjects] : subjects;

  // Keep historical semester scores editable; the current semester follows the live report average.
  const semScores = [...semesterGrades.map((semester) => semester.score), cumulativeScore];
  const semesterLabels = [...semesterGrades.map((semester) => semester.label), 'Kini'];
  const mapY = (val: number) => {
    const clamped = Math.max(78, Math.min(93, val));
    return 66 - ((clamped - 78) / 15) * 52;
  };
  const coords = semScores.map((score, idx) => ({
    x: 30 + idx * (260 / Math.max(1, semScores.length - 1)),
    y: mapY(score),
    label: `${semesterLabels[idx]}: ${score.toFixed(1)}`,
  }));
  const linePath = coords.map((point, idx) => `${idx === 0 ? 'M' : 'L'} ${point.x},${point.y}`).join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x},72 L ${coords[0].x},72 Z`;
  const firstSemesterScore = semScores[0];
  const yearOverYearDelta = cumulativeScore - firstSemesterScore;

  const handleSyncSheets = () => {
    setSyncStatus('Menyiapkan ekspor transkrip CSV...');
    const escapeCsv = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
    const csvRows = [
      ['Kode', 'Mata Pelajaran', 'SKS', 'KKM', 'Nilai Akhir', 'Predikat'].map(escapeCsv).join(','),
      ...visibleSubjects.map((s) =>
        [s.code, s.name, s.credits, s.kkm, s.score, s.predicate].map(escapeCsv).join(',')
      ),
    ].join('\n');

    try {
      const blob = new Blob(['\uFEFF', csvRows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Transkrip_Rapor_Semester_4.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setSyncStatus(`${visibleSubjects.length} mata pelajaran berhasil diekspor ke CSV.`);
      onShowToast('Transkrip berhasil diekspor sebagai CSV.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Terjadi kesalahan saat mengekspor transkrip.';
      setSyncStatus(`Ekspor gagal: ${message}`);
      onShowToast('Ekspor CSV gagal. Periksa izin unduhan browser.');
    }
  };

  const handleOcrFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const base64 = res.split(',')[1] || '';
      setOcrImage({ base64, mimeType: file.type || 'image/jpeg', name: file.name });
    };
    reader.readAsDataURL(file);
  };

  const handleSpreadsheetFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setSpreadsheetFileName(file.name);
    setSpreadsheetPreview(null);
    setSpreadsheetError(null);
    if (!file.name.toLocaleLowerCase().endsWith('.xlsx')) {
      setSpreadsheetError('Pilih file Excel .xlsx. File .xls lama belum didukung.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setSpreadsheetError('Ukuran file maksimal 5 MB.');
      return;
    }

    setSpreadsheetLoading(true);
    try {
      const rows = await readGradeSpreadsheet(file);
      const groups = new Map<string, SpreadsheetImportGroup>();

      for (const row of rows) {
        const normalizedName = row.subjectName.trim().toLocaleLowerCase('id-ID').replace(/\s+/g, ' ');
        const group = groups.get(normalizedName) ?? {
          subjectName: row.subjectName,
          components: [],
        };
        group.components.push({ label: row.componentName, score: row.score });
        groups.set(normalizedName, group);
      }

      setSpreadsheetPreview([...groups.values()]);
    } catch (error: unknown) {
      setSpreadsheetError(error instanceof Error ? error.message : 'File Excel tidak dapat dibaca.');
    } finally {
      setSpreadsheetLoading(false);
    }
  };

  const handleApplySpreadsheetImport = () => {
    if (!spreadsheetPreview) return;
    onApplySpreadsheetGrades(
      spreadsheetPreview.map(({ subjectName, components }) => ({ subjectName, components }))
    );
    setShowAllSubjects(true);
    setSpreadsheetModalOpen(false);
    setSpreadsheetPreview(null);
    setSpreadsheetError(null);
    onShowToast(`Nilai ${spreadsheetPreview.reduce((total, group) => total + group.components.length, 0)} komponen berhasil diimpor.`);
  };

  const handleExtractRaporOcr = async () => {
    if (!ocrImage && !ocrSampleText.trim()) {
      setOcrError('Pilih gambar rapor atau masukkan teks nilai terlebih dahulu.');
      return;
    }

    setOcrLoading(true);
    setOcrError(null);
    try {
      const resp = await apiFetch('/api/ocr/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'rapor',
          imageBase64: ocrImage?.base64,
          mimeType: ocrImage?.mimeType,
          sampleText: ocrImage ? undefined : ocrSampleText,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Gagal mengekstrak nilai OCR');
      }
      const grades = Array.isArray(data.grades) ? data.grades : [];
      if (grades.length === 0) {
        setOcrError('Tidak ada nilai rapor yang terdeteksi.');
        return;
      }
      const appliedCount = onApplyOcrGrades(grades);
      if (appliedCount === 0) {
        setOcrError('Mata pelajaran pada dokumen tidak cocok dengan daftar rapor.');
        return;
      }
      setOcrModalOpen(false);
      onShowToast(`OCR berhasil menerapkan nilai pada ${appliedCount} mata pelajaran.`);
    } catch (err: unknown) {
      setOcrError(err instanceof Error ? err.message : 'Gagal menjalankan OCR');
    } finally {
      setOcrLoading(false);
    }
  };

  return (
    <div className="flex flex-col w-full gap-5">
      {/* Overview Header Context */}
      <div className="flex items-center justify-between px-1">
        <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
          Semester Ganjil · Tahun Ajaran {new Date().getFullYear()}/{String(new Date().getFullYear() + 1).slice(-2)}
        </span>
        <span className="text-[12px] font-semibold text-primary">Tersimpan Lokal</span>
      </div>

      {/* Post-Quiz Sync Notification Card (matches Nilai___Rapor__Pembaruan_Pasca_Kuis_.html) */}
      {isPostQuiz && lastSavedQuiz && (
        <div className="relative overflow-hidden rounded-2xl bg-surface-container-lowest p-4 shadow-sm border border-tertiary-container/30">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-tertiary-container/15 flex items-center justify-center shrink-0 mt-0.5">
              <Icon name="verified" filled className="text-tertiary-container text-[20px]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <span className="text-[12px] font-semibold text-tertiary-container">Sinkronisasi Kuis Berhasil</span>
                <span className="font-mono text-[11px] text-on-surface-variant">
                  {new Date(lastSavedQuiz.completedAt).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })}
                </span>
              </div>
              <p className="text-[13px] text-on-surface leading-snug">
                Hasil {lastSavedQuiz.deckTitle} (<strong className="text-primary-container">Skor {lastSavedQuiz.score}</strong>) berhasil masuk rapor. Rerata kumulatif {impact > 0 ? 'naik' : impact < 0 ? 'turun' : 'tidak berubah'}{' '}
                <strong className="text-tertiary-container">{impactLabel} poin</strong>.
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] text-on-surface-variant">
                <span>Hasil kuis tersimpan</span>
                <span aria-hidden="true">·</span>
                <span className="text-tertiary-container font-medium">Sinkronisasi Lokal</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top Grid on Desktop: Summary + Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Hero Academic Summary Card */}
        <section className="lg:col-span-6 rounded-2xl bg-surface-container-lowest p-6 shadow-sm border border-outline-variant/25 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-[13px] font-medium text-on-surface-variant">Rerata Prestasi Kumulatif</span>
              <div className="flex items-baseline gap-1.5 tabular-nums">
                <span className="text-[34px] leading-10 font-bold text-on-surface tracking-tight">
                  {cumulativeScore.toFixed(1)}
                </span>
                <span className="text-[13px] font-medium text-outline">/ 100</span>
              </div>
            </div>

            <div className="flex flex-col items-end gap-1">
              <span
                className={`px-3 py-1 rounded-lg text-[14px] font-bold ${
                  isPostQuiz ? 'bg-primary-container text-on-primary shadow-sm' : 'bg-tertiary-container/15 text-tertiary'
                }`}
              >
                {currentReportMeta.predikat}
              </span>
              {showGpa && (
                <span className="text-[11px] text-outline tabular-nums">IPK: {gpaEquivalent.toFixed(2)} / 4.00</span>
              )}
            </div>
          </div>

          {/* Progress indicator Bar */}
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between items-center text-on-surface-variant text-[12px]">
              <span>Ketercapaian Ambang KKM (75.0)</span>
              <span className="text-primary font-semibold tabular-nums">
                +{(cumulativeScore - 75).toFixed(1)} pts di atas KKM
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-surface-container-high overflow-hidden">
              <div
                className="h-full rounded-full bg-primary-container transition-all duration-700"
                style={{ width: `${Math.min(100, cumulativeScore)}%` }}
              />
            </div>
          </div>

          {/* 4-Semester Trend Chart */}
          <div className="pt-2 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-outline font-semibold uppercase tracking-wider">
                Tren Performa 4 Semester
              </span>
              <span className="font-mono text-[12px] text-tertiary font-semibold flex items-center gap-0.5 tabular-nums">
                <Icon name={yearOverYearDelta < 0 ? 'trending_down' : 'trending_up'} className="text-[15px]" />{' '}
                {yearOverYearDelta > 0 ? '+' : ''}{yearOverYearDelta.toFixed(1)} pts dari semester awal
              </span>
            </div>

            <div className="w-full bg-surface-container-low rounded-xl p-3">
              <svg className="w-full h-20 overflow-visible" viewBox="0 0 320 82" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="academicGradient" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#4f46e5" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <line stroke="#dae2fd" strokeDasharray="3,3" strokeWidth="1" x1="20" x2="300" y1="22" y2="22" />
                <line stroke="#dae2fd" strokeDasharray="3,3" strokeWidth="1" x1="20" x2="300" y1="50" y2="50" />
                <path d={areaPath} fill="url(#academicGradient)" />
                <path
                  d={linePath}
                  fill="none"
                  stroke="#4f46e5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.5"
                />
                {coords.map((pt, idx) => (
                  <circle
                    key={pt.label}
                    cx={pt.x}
                    cy={pt.y}
                    r={idx === coords.length - 1 ? 4.5 : 3.5}
                    fill={idx === coords.length - 1 ? '#4f46e5' : '#faf8ff'}
                    stroke={idx === 3 ? '#ffffff' : '#3525cd'}
                    strokeWidth="2.5"
                  />
                ))}
              </svg>
              <div className="flex justify-between items-center text-outline text-[11px] pt-1 px-1 tabular-nums">
                {coords.map((pt, idx) => (
                  <span key={pt.label} className={idx === coords.length - 1 ? 'text-primary font-bold' : ''}>
                    {pt.label}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-4 gap-2 pt-2 border-t border-outline-variant/20 mt-2">
                {semesterGrades.map((semester) => (
                  <label key={semester.id} className="flex flex-col gap-1 text-[10px] text-outline">
                    <span>Nilai {semester.label}</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.1}
                      value={semester.score}
                      aria-label={`Nilai semester ${semester.label}`}
                      onChange={(event) => {
                        const score = Number(event.target.value);
                        if (Number.isFinite(score)) onSemesterScoreChange(semester.id, Math.max(0, Math.min(100, score)));
                      }}
                      className="w-full min-w-0 rounded-lg bg-surface-container-low px-2 py-1.5 font-mono text-[12px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Weight Simulator / Grade Safe Projection */}
        <section className="lg:col-span-6 rounded-2xl bg-surface-container-lowest p-6 shadow-sm border border-outline-variant/25 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-surface-container-high flex items-center justify-center text-primary shrink-0">
                <Icon name="calculate" className="text-[20px]" />
              </div>
              <div>
                <h2 className="text-[16px] font-semibold text-on-surface">
                  {isPostQuiz ? 'Kalkulator Kelulusan Rapor' : 'Simulasi Nilai Aman SAS/SAT'}
                </h2>
                <p className="text-[12px] text-on-surface-variant">Prediksi kebutuhan skor ujian akhir semester</p>
              </div>
            </div>
            <span className="font-mono text-[11px] font-semibold text-on-secondary-fixed bg-secondary-fixed px-2.5 py-1 rounded-md shrink-0">
              60% : 40%
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-surface-container-low rounded-xl p-3 flex flex-col gap-0.5">
              <span className="text-[11px] font-semibold text-outline">Bobot Formatif</span>
              <span className="text-[18px] font-bold text-on-surface">60%</span>
              <span className="font-mono text-[12px] text-primary tabular-nums">
                Rata-rata: {formatifAvg.toFixed(1)}
              </span>
            </div>
            <div className="bg-surface-container-low rounded-xl p-3 flex flex-col gap-0.5">
              <span className="text-[11px] font-semibold text-outline">Bobot SAS / Sumatif</span>
              <span className="text-[18px] font-bold text-on-surface">40%</span>
              <span className="font-mono text-[12px] text-tertiary tabular-nums">
                  {alreadyReachedA
                    ? 'Predikat A sudah tercapai'
                    : canReachA
                      ? `Batas Aman A: ≥ ${requiredSasForA.toFixed(1)}`
                      : 'Predikat A tidak dapat dicapai pada SAS'}
              </span>
            </div>
          </div>

          {/* Interactive Slider */}
          <div className="flex flex-col gap-2">
            <div className="flex justify-between items-center">
              <label htmlFor="sasSlider" className="text-[13px] font-medium text-on-surface">
                Ekspektasi Nilai Ujian (SAT/SAS):
              </label>
              <span className="font-mono text-[16px] font-bold text-primary tabular-nums">{sasValue.toFixed(1)}</span>
            </div>
            <input
              id="sasSlider"
              type="range"
              min={0}
              max={100}
              step={0.5}
              value={sasValue}
              onChange={(e) => {
                const value = Number(e.target.value);
                if (Number.isFinite(value)) onSasValueChange(Math.max(0, Math.min(100, value)));
              }}
              className="w-full h-2 bg-surface-container-high rounded-lg appearance-none cursor-pointer accent-primary-container"
            />
            <div className="flex justify-between text-outline text-[11px] tabular-nums">
              <span>60 (Kritis)</span>
              <span>75 (KKM)</span>
              <span>90 (Optimal)</span>
              <span>100</span>
            </div>
          </div>

          {/* Dynamic Simulation Result Callout */}
          <div className="p-3.5 rounded-xl bg-surface-container-low flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon name={projMeta.icon} className="text-tertiary text-[22px] shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] text-outline">Estimasi Nilai Rapor Akhir</span>
                <span className="text-[15px] font-bold text-on-surface tabular-nums truncate">
                  {projectedFinal.toFixed(2)} · Predikat {projMeta.predikat}
                </span>
              </div>
            </div>
            <span className={`text-[11px] px-2.5 py-1 rounded-lg font-semibold shrink-0 whitespace-nowrap ${projMeta.badgeStyle}`}>
              {projMeta.badge}
            </span>
          </div>
        </section>
      </div>

      {/* Subject Breakdown Header & List */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="text-[16px] font-semibold text-on-surface">Rincian Mata Pelajaran</h3>
            <p className="text-[12px] text-on-surface-variant">
              {subjects.length + extraSubjects.length} mapel terdaftar · {totalAssessmentCount} dari{' '}
              {(subjects.length + extraSubjects.length) * MAX_GRADE_COMPONENTS} nilai terisi
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl bg-tertiary-container/10 px-3 py-2">
              <span className="text-[11px] text-on-surface-variant">Rata-rata semua nilai</span>
              <strong className="font-mono text-[15px] text-tertiary-container">
                {overallAssessmentAverage === null ? '—' : overallAssessmentAverage.toFixed(2)}
              </strong>
            </div>
            <button
              type="button"
              onClick={() => {
                setSpreadsheetModalOpen(true);
                setSpreadsheetPreview(null);
                setSpreadsheetError(null);
                setSpreadsheetFileName('');
              }}
              className="flex items-center gap-2 rounded-xl bg-primary-container px-3 py-2 text-[12px] font-semibold text-on-primary hover:bg-primary"
            >
              <Icon name="upload_file" className="text-[17px]" />
              Impor Excel
            </button>
            <button
              type="button"
              onClick={() => setShowAllSubjects((v) => !v)}
              className="flex items-center gap-1 rounded-xl bg-surface-container-low px-3 py-2 text-[12px] font-semibold text-primary hover:bg-surface-container"
            >
              <span>{showAllSubjects ? '4 Utama' : `Semua (${subjects.length + extraSubjects.length})`}</span>
              <Icon name={showAllSubjects ? 'expand_less' : 'chevron_right'} className="text-[16px]" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {visibleSubjects.map((subj) => (
            <article
              key={subj.id}
              className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm border border-outline-variant/25 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${subj.tintClass}`}>
                    <Icon name={subj.icon} className="text-[21px]" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-[15px] font-semibold text-on-surface truncate">{subj.name}</h4>
                    <span className="text-[11px] text-outline block truncate">
                      {subj.teacher} · KKM {subj.kkm} · {subj.components.length}/{MAX_GRADE_COMPONENTS} nilai
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-end shrink-0 tabular-nums">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[24px] leading-7 font-bold text-primary">{subj.score.toFixed(2)}</span>
                    {subj.previousScore !== undefined && subj.score > subj.previousScore && (
                      <span className="text-[11px] text-tertiary-container font-semibold">
                        (↑ dari {subj.previousScore})
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-outline">Rata-rata mapel</span>
                  <span className="text-[11px] text-tertiary font-semibold uppercase">{subj.predicate}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                {subj.components.map((comp) => (
                  <div
                    key={comp.label}
                    className={`rounded-xl p-2 text-center flex flex-col ${
                      comp.isNew ? 'bg-tertiary-container/10 ring-1 ring-tertiary-container/30' : 'bg-surface-container-low'
                    }`}
                  >
                    <span className={`text-[10px] truncate ${comp.isNew ? 'text-tertiary-container font-bold' : 'text-outline'}`}>
                      {comp.label}
                    </span>
                    <span
                      className={`font-mono text-[13px] font-bold tabular-nums mt-0.5 ${
                        comp.isNew ? 'text-tertiary-container' : 'text-on-surface'
                      }`}
                    >
                      {comp.score.toFixed(1)}
                    </span>
                  </div>
                ))}
              </div>

              {(subj.id === 'subj-fis' || subj.id === 'subj-mat' || subj.id === 'subj-kim') && (
                <button
                  type="button"
                  onClick={() => onPracticeSubject(subj.id)}
                  className="text-[12px] font-semibold text-primary hover:underline self-start flex items-center gap-1 pt-0.5"
                >
                  <Icon name="play_circle" className="text-[16px]" />
                  <span>Latihan Kuis {subj.name.split(' ')[0]}</span>
                </button>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* Academic Synchronization Hub */}
      <section className="rounded-2xl bg-surface-container-lowest p-6 shadow-sm border border-outline-variant/25 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-primary-fixed flex items-center justify-center text-primary shrink-0">
            <Icon name="sync_saved_locally" className="text-[19px]" />
          </div>
          <div>
            <h3 className="text-[15px] font-semibold text-on-surface">Sinkronisasi &amp; Pembaruan Data</h3>
            <p className="text-[12px] text-on-surface-variant">
              Ekspor transkrip CSV atau pindai rapor fisik dengan AI OCR
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={handleSyncSheets}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-surface-container-low hover:bg-surface-container text-on-surface text-[13px] font-semibold transition-all active:scale-[0.98]"
          >
            <Icon name="table_chart" className="text-tertiary text-[20px]" />
            <span>Sinkronkan &amp; Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setOcrModalOpen(true)}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[13px] font-semibold transition-all active:scale-[0.98] shadow-sm"
          >
            <Icon name="document_scanner" className="text-[20px]" />
            <span>Scan Rapor Fisik OCR</span>
          </button>
        </div>

        {syncStatus && (
          <div className="p-3 rounded-xl bg-surface-container text-on-surface text-[13px] flex items-center gap-2">
            <Icon name="check_circle" className="text-tertiary-container text-[18px]" />
            <span>{syncStatus}</span>
          </div>
        )}
      </section>

      {/* Verified Academic Footer */}
      <div className="flex flex-col items-center justify-center gap-1 py-2 text-center">
        <div className="flex items-center gap-1.5 text-outline text-[11px] font-semibold">
          <Icon name="verified_user" className="text-[16px]" />
          <span>Data akademik tersimpan di perangkat ini</span>
        </div>
        <span className="text-[11px] text-outline-variant">
          Data hanya tersedia pada browser dan perangkat ini.
        </span>
      </div>

      {spreadsheetModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-inverse-surface/40 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="spreadsheet-import-title"
        >
          <div className="my-auto flex max-h-[92vh] w-full max-w-3xl flex-col gap-4 overflow-y-auto rounded-2xl bg-surface-container-lowest p-5 shadow-xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tertiary-container/10 text-tertiary-container">
                  <Icon name="table_view" className="text-[22px]" />
                </div>
                <div>
                  <h2 id="spreadsheet-import-title" className="text-[17px] font-bold text-on-surface">
                    Impor Nilai dari Excel
                  </h2>
                  <p className="text-[12px] text-on-surface-variant">
                    Maksimal {MAX_GRADE_COMPONENTS} nilai untuk setiap mata pelajaran.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup impor Excel"
                onClick={() => {
                  setSpreadsheetModalOpen(false);
                  setSpreadsheetPreview(null);
                  setSpreadsheetError(null);
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-low"
              >
                <Icon name="close" />
              </button>
            </div>

            <div className="rounded-xl bg-surface-container-low p-3 text-[12px] leading-relaxed text-on-surface-variant">
              File Excel boleh berformat satu mapel per baris dengan kolom <strong>Nilai 1</strong>, <strong>Nilai 2</strong>,
              dan seterusnya (kolom <strong>index</strong> boleh ada), atau satu nilai per baris dengan kolom{' '}
              <strong>Nama Penilaian</strong> dan <strong>Nilai</strong>. Sheet pertama dibaca; skor harus 0–100 dan
              maksimal {MAX_GRADE_COMPONENTS} nilai per mapel. Saat diterapkan, daftar nilai lama diganti seluruhnya
              dengan isi file. Karena file tidak memuat SKS/KKM, mapel impor menggunakan SKS 1 dan KKM 75.
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[420px] border-collapse text-left text-[11px]">
                  <thead>
                    <tr className="text-outline">
                      <th className="px-2 py-1 font-semibold">Mata Pelajaran</th>
                      <th className="px-2 py-1 font-semibold">Nama Penilaian</th>
                      <th className="px-2 py-1 font-semibold">Nilai</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="text-on-surface">
                      <td className="px-2 py-1">{subjects[0]?.name ?? 'Nama mapel'}</td>
                      <td className="px-2 py-1">Tugas 1</td>
                      <td className="px-2 py-1">90</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <label className="flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-outline-variant bg-surface-container-low px-4 py-3 text-[13px] font-semibold text-primary hover:bg-surface-container">
              <Icon name={spreadsheetLoading ? 'progress_activity' : 'upload_file'} className={`text-[20px] ${spreadsheetLoading ? 'animate-spin' : ''}`} />
              <span>
                {spreadsheetLoading
                  ? 'Membaca file Excel...'
                  : spreadsheetFileName || 'Pilih file Excel (.xlsx, maksimal 5 MB)'}
              </span>
              <input
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={handleSpreadsheetFileChange}
                disabled={spreadsheetLoading}
                className="hidden"
              />
            </label>

            {spreadsheetError && (
              <p role="alert" className="rounded-lg bg-error-container/40 px-3 py-2 text-[12px] text-on-error-container">
                {spreadsheetError}
              </p>
            )}

            {spreadsheetPreview && (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-surface-container-low p-3">
                    <span className="block text-[10px] text-on-surface-variant">Mata pelajaran</span>
                    <strong className="text-[16px] text-on-surface">{spreadsheetPreview.length}</strong>
                  </div>
                  <div className="rounded-xl bg-surface-container-low p-3">
                    <span className="block text-[10px] text-on-surface-variant">Nilai di file</span>
                    <strong className="text-[16px] text-on-surface">{spreadsheetPreviewRows.length}</strong>
                  </div>
                  <div className="rounded-xl bg-tertiary-container/10 p-3">
                    <span className="block text-[10px] text-on-surface-variant">Rata-rata semua</span>
                    <strong className="font-mono text-[16px] text-tertiary-container">
                      {spreadsheetPreviewAverage?.toFixed(2)}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-col gap-1 rounded-xl border border-outline-variant/25 p-3">
                  {spreadsheetPreview.map((group) => (
                    <div key={group.subjectName} className="flex items-center justify-between gap-3 text-[12px]">
                      <span className="min-w-0 truncate text-on-surface">{group.subjectName}</span>
                      <span className="shrink-0 font-mono font-semibold text-primary">
                        {getSubjectComponentAverage(group.components).toFixed(2)} · {group.components.length}/{MAX_GRADE_COMPONENTS}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="max-h-52 overflow-auto rounded-xl border border-outline-variant/25">
                  <table className="w-full border-collapse text-left text-[11px]">
                    <thead className="sticky top-0 bg-surface-container-low text-on-surface-variant">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Mata Pelajaran</th>
                        <th className="px-3 py-2 font-semibold">Penilaian</th>
                        <th className="px-3 py-2 text-right font-semibold">Nilai</th>
                      </tr>
                    </thead>
                    <tbody>
                      {spreadsheetPreviewRows.map((row, index) => (
                        <tr key={`${row.subjectName}-${row.componentName}`} className="border-t border-outline-variant/15">
                          <td className="px-3 py-2">{row.subjectName}</td>
                          <td className="px-3 py-2">{row.componentName}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">{row.score.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-outline-variant/20 pt-3">
              <button
                type="button"
                onClick={() => {
                  setSpreadsheetModalOpen(false);
                  setSpreadsheetPreview(null);
                  setSpreadsheetError(null);
                }}
                className="rounded-xl px-4 py-2.5 text-[12px] font-semibold text-on-surface-variant hover:bg-surface-container-low"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleApplySpreadsheetImport}
                disabled={!spreadsheetPreview || spreadsheetLoading}
                className="rounded-xl bg-primary-container px-4 py-2.5 text-[12px] font-semibold text-on-primary hover:bg-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                Terapkan Nilai
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OCR Scanner Modal */}
      {ocrModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/40 backdrop-blur-sm p-4 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container-lowest rounded-2xl max-w-md w-full p-6 flex flex-col gap-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-primary">
                <Icon name="camera" className="text-[22px]" />
                <span className="text-[16px] font-bold text-on-surface">Smart OCR Scanner</span>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setOcrModalOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
              >
                <Icon name="close" />
              </button>
            </div>

            <p className="text-[13px] text-on-surface-variant">
              Unggah foto lembar nilai rapor atau masukkan teks nilai untuk ekstraksi otomatis dengan AI OCR.
            </p>

            <label className="w-full h-36 rounded-xl bg-surface-container-high hover:bg-surface-container flex flex-col items-center justify-center gap-2 p-4 text-center cursor-pointer transition-colors">
              <Icon name="crop_free" className="text-primary text-[32px]" />
              <span className="text-[12px] font-semibold text-on-surface">
                {ocrImage ? ocrImage.name : 'Pilih Foto Lembar Rapor (JPG / PNG)'}
              </span>
              <input type="file" accept="image/*" onChange={handleOcrFileChange} className="hidden" />
            </label>

            <textarea
              rows={2}
              value={ocrSampleText}
              onChange={(e) => setOcrSampleText(e.target.value)}
              className="w-full rounded-xl bg-surface-container-low p-3 text-[12px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
            />

            {ocrError && (
              <p className="text-[12px] text-error bg-error-container/30 px-3 py-2 rounded-lg">{ocrError}</p>
            )}

            <button
              type="button"
              disabled={ocrLoading}
              onClick={handleExtractRaporOcr}
              className="w-full py-3 rounded-xl bg-primary text-on-primary text-[13px] font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Icon name={ocrLoading ? 'progress_activity' : 'auto_awesome'} className={`text-[18px] ${ocrLoading ? 'animate-spin' : ''}`} />
              <span>{ocrLoading ? 'Mengekstrak Angka...' : 'Ambil & Ekstrak Nilai'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
