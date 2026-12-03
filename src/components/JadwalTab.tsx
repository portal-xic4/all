import React, { useState } from 'react';
import { WEEKLY_DAYS } from '../data/initialData';
import type { ExamItem, SchoolDayKey, StudyTask, WeeklyScheduleRow } from '../types';
import { Icon } from './Icon';
import { addDays, dateFromInputValue, formatDateLabel, getCountdownLabel, getDayKey, toDateInputValue } from '../utils/date';
import { apiFetch } from '../utils/apiFetch';
import { parseWeeklySchedule } from '../utils/weeklySchedule';

const SCHOOL_DAY_COLUMNS: Array<{ key: SchoolDayKey; label: string }> = [
  { key: 'sen', label: 'Senin' },
  { key: 'sel', label: 'Selasa' },
  { key: 'rab', label: 'Rabu' },
  { key: 'kam', label: 'Kamis' },
  { key: 'jum', label: 'Jumat' },
];

interface JadwalTabProps {
  exams: ExamItem[];
  studyTasks: StudyTask[];
  weeklySchedule: WeeklyScheduleRow[];
  onReplaceWeeklySchedule: (rows: WeeklyScheduleRow[]) => void;
  onToggleExamAlarm: (id: string) => void;
  onAddExam: (exam: ExamItem) => Promise<{ alarmEnabled: boolean; error?: string }>;
  onAddStudyTask: (task: StudyTask) => void;
  onToggleStudyTask: (id: string) => void;
  onShowToast: (msg: string) => void;
}

export const JadwalTab: React.FC<JadwalTabProps> = ({
  exams,
  studyTasks,
  weeklySchedule,
  onReplaceWeeklySchedule,
  onToggleExamAlarm,
  onAddExam,
  onAddStudyTask,
  onToggleStudyTask,
  onShowToast,
}) => {
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState<string>(getDayKey(new Date()));
  const [showAllExams, setShowAllExams] = useState(false);

  // Add Schedule Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [agendaType, setAgendaType] = useState<'exam' | 'study'>('exam');
  const [topicInput, setTopicInput] = useState('');
  const [roomInput, setRoomInput] = useState('Ruang Belajar 201');
  const [dateInput, setDateInput] = useState(toDateInputValue(new Date()));
  const [timeInput, setTimeInput] = useState('08:00');
  const [syncAlarm, setSyncAlarm] = useState(false);

  // OCR Modal State
  const [isOcrOpen, setIsOcrOpen] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrSampleText, setOcrSampleText] = useState('');
  const [ocrImageData, setOcrImageData] = useState<{ base64: string; mimeType: string; name: string } | null>(null);
  const [weeklyImportOpen, setWeeklyImportOpen] = useState(false);
  const [weeklyOcrLoading, setWeeklyOcrLoading] = useState(false);
  const [weeklyOcrError, setWeeklyOcrError] = useState<string | null>(null);
  const [weeklySampleText, setWeeklySampleText] = useState('');
  const [weeklyImageData, setWeeklyImageData] = useState<{ base64: string; mimeType: string; name: string } | null>(null);

  const today = new Date();
  const monday = addDays(today, -((today.getDay() + 6) % 7) + weekOffset * 7);
  const weekDays = WEEKLY_DAYS.map((day, index) => ({ ...day, date: addDays(monday, index) }));
  const selectedDate = weekDays.find((day) => day.key === selectedDay)?.date || today;
  const selectedDateValue = toDateInputValue(selectedDate);
  const selectedExams = exams
    .filter((exam) => exam.isoDate === selectedDateValue)
    .sort((a, b) => a.isoDate.localeCompare(b.isoDate));
  const displayedExams = (showAllExams ? selectedExams : selectedExams.slice(0, 4));
  const selectedTasks = studyTasks.filter((task) =>
    task.date ? task.date === selectedDateValue : task.dayKey === selectedDay
  );
  const completedTasksCount = selectedTasks.filter((task) => task.completed).length;
  const progressPct = selectedTasks.length > 0 ? Math.round((completedTasksCount / selectedTasks.length) * 100) : 0;
  const weekLabel = `${monday.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} – ${addDays(monday, 6).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}`;

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = topicInput.trim();
    const selectedDateValue = dateFromInputValue(dateInput);
    if (!title || !selectedDateValue || !timeInput) {
      onShowToast('Isi topik, tanggal, dan waktu dengan benar.');
      return;
    }

    const date = toDateInputValue(selectedDateValue);
    const dayKey = getDayKey(selectedDateValue);

    if (agendaType === 'exam') {
      const newExam: ExamItem = {
        id: `ex-${Date.now()}`,
        subject: 'AGENDA BARU · EVALUASI',
        title,
        dateLabel: formatDateLabel(date),
        isoDate: date,
        countdownLabel: getCountdownLabel(date),
        timeRange: `${timeInput} WIB`,
        room: roomInput.trim() || 'Ruang Ujian Utama',
        supervisor: 'Dosen Pengampu',
        icon: 'event_available',
        accentColor: 'primary',
        alarmEnabled: syncAlarm,
        alarmTimeLabel: syncAlarm ? 'Alarm 10 menit sebelum' : 'Setel Alarm',
        dayKey,
      };
      const result = await onAddExam(newExam);
      onShowToast(
        syncAlarm && !result.alarmEnabled
          ? `Jadwal tersimpan, tetapi alarm belum aktif: ${result.error || 'layanan push belum siap.'}`
          : 'Jadwal ujian baru berhasil disimpan!',
      );
    } else {
      const newTask: StudyTask = {
        id: `st-${Date.now()}`,
        title,
        subtitle: `${timeInput} WIB · Sesi Fokus Terjadwal`,
        durationMinutes: 40,
        completed: false,
        dayKey,
        date,
      };
      onAddStudyTask(newTask);
      onShowToast('Sesi belajar ditambahkan ke rencana hari ini!');
    }

    setTopicInput('');
    setSyncAlarm(false);
    setDateInput(date);
    setWeekOffset(Math.floor((selectedDateValue.getTime() - monday.getTime()) / (7 * 86_400_000)));
    setSelectedDay(dayKey);
    setIsAddModalOpen(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const base64 = res.split(',')[1] || '';
      setOcrImageData({ base64, mimeType: file.type || 'image/jpeg', name: file.name });
    };
    reader.readAsDataURL(file);
  };

  const handleWeeklyFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setWeeklyImageData(null);
    setWeeklyOcrError(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setWeeklyOcrError('Pilih gambar JPG, PNG, atau WebP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setWeeklyOcrError('Ukuran gambar maksimal 5 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => setWeeklyOcrError('Gambar tidak dapat dibaca. Coba pilih file lain.');
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.split(',')[1] || '';
      if (!base64) {
        setWeeklyOcrError('Data gambar kosong atau tidak valid.');
        return;
      }
      setWeeklyImageData({ base64, mimeType: file.type, name: file.name });
    };
    reader.readAsDataURL(file);
  };

  const handleImportWeeklySchedule = async () => {
    if (!weeklyImageData && !weeklySampleText.trim()) {
      setWeeklyOcrError('Pilih foto jadwal atau tempelkan teks jadwal terlebih dahulu.');
      return;
    }

    setWeeklyOcrLoading(true);
    setWeeklyOcrError(null);
    try {
      const response = await apiFetch('/api/ocr/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'timetable',
          imageBase64: weeklyImageData?.base64,
          mimeType: weeklyImageData?.mimeType,
          sampleText: weeklyImageData ? undefined : weeklySampleText,
        }),
      });
      const data: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof data === 'object' && data !== null && 'error' in data && typeof data.error === 'string'
            ? data.error
            : 'Gagal membaca jadwal pelajaran.';
        throw new Error(message);
      }

      const rows = parseWeeklySchedule(data);
      onReplaceWeeklySchedule(rows);
      setWeeklyImportOpen(false);
      setWeeklySampleText('');
      setWeeklyImageData(null);
      onShowToast(`Jadwal mingguan diperbarui: ${rows.length} baris berhasil dibaca.`);
    } catch (error: unknown) {
      setWeeklyOcrError(error instanceof Error ? error.message : 'Terjadi kesalahan saat membaca jadwal.');
    } finally {
      setWeeklyOcrLoading(false);
    }
  };

  const handleRunSyllabusOcr = async () => {
    if (!ocrImageData && !ocrSampleText.trim()) {
      setOcrError('Pilih gambar silabus atau masukkan teks untuk diproses.');
      return;
    }

    setOcrLoading(true);
    setOcrError(null);
    try {
      const resp = await apiFetch('/api/ocr/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'syllabus',
          imageBase64: ocrImageData?.base64,
          mimeType: ocrImageData?.mimeType,
          sampleText: ocrImageData ? undefined : ocrSampleText,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Gagal memproses OCR silabus');
      }

      const items = Array.isArray(data.items) ? data.items : [];
      if (items.length === 0) {
        setOcrError('Tidak ada jadwal yang terdeteksi dari dokumen.');
        return;
      }

      let addedCount = 0;
      items.forEach((item: { subject?: string; title?: string; date?: string; time?: string; room?: string; supervisor?: string; type?: string }, idx: number) => {
        const parsedDate = dateFromInputValue(item.date || '');
        if (!parsedDate) return;
        const date = toDateInputValue(parsedDate);
        const dayKey = getDayKey(parsedDate);
        if (item.type?.toLowerCase().includes('belajar') || item.type?.toLowerCase().includes('review')) {
          onAddStudyTask({
            id: `ocr-st-${Date.now()}-${idx}`,
            title: item.title || item.subject || 'Sesi Belajar Silabus',
            subtitle: `${item.time || '15:00 WIB'} · Hasil Scan OCR`,
            durationMinutes: 45,
            completed: false,
            dayKey,
            date,
          });
        } else {
          onAddExam({
            id: `ocr-ex-${Date.now()}-${idx}`,
            subject: item.subject || 'SILABUS OCR',
            title: item.title || 'Ujian Terjadwal',
            dateLabel: formatDateLabel(date),
            isoDate: date,
            countdownLabel: getCountdownLabel(date),
            timeRange: item.time || '08:00 – 09:30 WIB',
            room: item.room || 'Ruang Akademik',
            supervisor: item.supervisor || 'Tim Pengawas',
            icon: 'auto_stories',
            accentColor: 'tertiary',
            alarmEnabled: false,
            alarmTimeLabel: 'Setel Alarm',
            dayKey,
          });
        }
        addedCount++;
      });

      if (addedCount === 0) {
        setOcrError('Tanggal jadwal OCR tidak valid. Pastikan tanggal menggunakan format YYYY-MM-DD.');
        return;
      }

      setIsOcrOpen(false);
      onShowToast(`AI OCR berhasil mengekstrak ${addedCount} agenda silabus!`);
    } catch (err: unknown) {
      setOcrError(err instanceof Error ? err.message : 'Terjadi kesalahan saat Scan OCR');
    } finally {
      setOcrLoading(false);
    }
  };

  return (
    <div className="flex flex-col w-full gap-6">
      {/* Month & Dynamic Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-surface-container-low flex items-center justify-center text-primary shrink-0">
            <Icon name="event_note" className="text-[22px]" />
          </div>
          <div className="min-w-0">
            <h2 className="text-[20px] font-semibold text-on-surface tracking-tight truncate">
              {monday.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
            </h2>
            <p className="text-[12px] font-semibold text-on-surface-variant truncate">
              Minggu {weekLabel}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-surface-container-low p-1 rounded-xl shrink-0">
          <button
            type="button"
            aria-label="Minggu Lalu"
            onClick={() => setWeekOffset((offset) => offset - 1)}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
          >
            <Icon name="chevron_left" className="text-[18px]" />
          </button>
          <span className="font-mono text-[12px] font-semibold text-on-surface px-1.5 tabular-nums">
          {weekOffset === 0 ? 'Minggu ini' : `Minggu ${weekOffset > 0 ? '+' : ''}${weekOffset}`}
          </span>
          <button
            type="button"
            aria-label="Minggu Depan"
            onClick={() => setWeekOffset((offset) => offset + 1)}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
          >
            <Icon name="chevron_right" className="text-[18px]" />
          </button>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-outline-variant/25 bg-surface-container-lowest shadow-sm">
        <div className="flex flex-col gap-3 border-b border-outline-variant/20 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-primary">
              <Icon name="calendar_view_week" className="text-[21px]" />
            </div>
            <div>
              <h3 className="text-[16px] font-semibold text-on-surface">Jadwal Pelajaran Mingguan</h3>
              <p className="text-[12px] text-on-surface-variant">
                {weeklySchedule.length > 0
                  ? `${weeklySchedule.length} sesi tersimpan · berulang setiap minggu`
                  : 'Unggah foto jadwal kelas agar terisi otomatis'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setWeeklyImportOpen(true);
              setWeeklyOcrError(null);
            }}
            className="flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary-container px-4 py-2 text-[12px] font-semibold text-on-primary hover:bg-primary"
          >
            <Icon name="document_scanner" className="text-[18px]" />
            {weeklySchedule.length > 0 ? 'Ganti dari Foto' : 'Impor dari Foto'}
          </button>
        </div>

        {weeklySchedule.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] table-fixed border-collapse text-left">
              <colgroup>
                <col className="w-[9%]" />
                <col className="w-[16%]" />
                {SCHOOL_DAY_COLUMNS.map((day) => (
                  <col key={day.key} className="w-[15%]" />
                ))}
              </colgroup>
              <thead>
                <tr className="bg-primary-container text-on-primary">
                  <th className="border-r border-white/10 px-3 py-3 text-center text-[11px] font-bold uppercase tracking-wide">Jam ke-</th>
                  <th className="border-r border-white/10 px-3 py-3 text-center text-[11px] font-bold uppercase tracking-wide">Waktu</th>
                  {SCHOOL_DAY_COLUMNS.map((day) => (
                    <th key={day.key} className="border-r border-white/10 px-3 py-3 text-center text-[11px] font-bold uppercase tracking-wide last:border-0">
                      {day.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {weeklySchedule.map((row) =>
                  row.isBreak ? (
                    <tr key={row.id} className="border-b border-amber-200 bg-amber-50">
                      <td colSpan={2} className="px-4 py-2.5 text-left text-[11px] font-bold uppercase tracking-wide text-amber-900">
                        {row.periodLabel}
                      </td>
                      <td colSpan={5} className="px-4 py-2.5 text-center font-mono text-[11px] font-semibold tracking-wide text-amber-900">
                        {row.timeRange}
                      </td>
                    </tr>
                  ) : (
                    <tr key={row.id} className="border-b border-outline-variant/20 odd:bg-surface-container-lowest even:bg-surface-container-low/35 last:border-0 hover:bg-primary-fixed/20">
                      <td className="border-r border-outline-variant/15 bg-surface-container-low px-3 py-3 text-center text-[12px] font-semibold text-on-surface-variant">
                        {row.periodLabel}
                      </td>
                      <td className="whitespace-nowrap border-r border-outline-variant/15 px-3 py-3 text-center font-mono text-[11px] text-on-surface-variant">
                        {row.timeRange}
                      </td>
                      {SCHOOL_DAY_COLUMNS.map((day) => (
                        <td key={day.key} className="border-r border-outline-variant/10 px-3 py-3 text-center text-[12px] font-medium text-on-surface last:border-0">
                          {row.subjects[day.key] || '—'}
                        </td>
                      ))}
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 px-5 py-8 text-center">
            <Icon name="event_note" className="text-[30px] text-outline-variant" />
            <p className="max-w-sm text-[12px] leading-relaxed text-on-surface-variant">
              Jadwal mingguan belum diimpor. Pilih foto yang menampilkan tabel hari, jam pelajaran, dan nama mata pelajaran.
            </p>
          </div>
        )}
      </section>

      {/* Horizontal Weekly Strip */}
      <div className="bg-surface-container-lowest rounded-2xl p-2 shadow-sm border border-outline-variant/25 grid grid-cols-7 gap-1">
        {weekDays.map((d) => {
          const isActive = selectedDay === d.key;
          const dateNum = d.date.getDate();
          const date = toDateInputValue(d.date);
          const hasExam = exams.some((exam) => exam.isoDate === date);
          const hasTask = studyTasks.some((task) => (task.date ? task.date === date : task.dayKey === d.key));
          const dotColor = hasExam ? 'bg-error' : hasTask ? 'bg-tertiary-fixed' : 'bg-transparent';

          return (
            <button
              key={d.key}
              type="button"
              onClick={() => setSelectedDay(d.key)}
              className={`flex flex-col items-center justify-center py-2.5 px-1 rounded-xl transition-all duration-150 min-h-[56px] ${
                isActive
                  ? 'bg-primary-container text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:bg-surface-container-low'
              }`}
            >
              <span className={`text-[10px] tracking-wider uppercase mb-1 ${isActive ? 'opacity-80' : ''}`}>
                {d.label}
              </span>
              <span className={`text-[16px] tabular-nums ${isActive ? 'font-bold' : 'font-semibold'}`}>
                {dateNum}
              </span>
              <span className={`w-1.5 h-1.5 rounded-full mt-1 ${dotColor}`} />
            </button>
          );
        })}
      </div>

      {/* Quick Action Triggers */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setIsOcrOpen(true)}
          className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-surface-container-lowest border border-outline-variant/30 text-on-surface text-[13px] font-semibold shadow-xs hover:bg-surface-container-low active:scale-[0.98] transition-all whitespace-nowrap"
        >
          <Icon name="document_scanner" className="text-[19px] text-primary" />
          <span>Scan Silabus OCR</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setDateInput(selectedDateValue);
            setIsAddModalOpen(true);
          }}
          className="flex items-center justify-center gap-2 rounded-xl bg-surface-container-lowest px-4 py-3 text-[13px] font-semibold text-on-surface shadow-xs transition-all hover:bg-surface-container-low active:scale-[0.98] whitespace-nowrap"
        >
          <Icon name="add_circle" className="text-[19px] text-primary" />
          <span>Jadwal Baru</span>
        </button>
      </div>

      {/* Main Content Split on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Agenda Ujian Mendatang */}
        <section className="lg:col-span-7 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-[16px] font-semibold text-on-surface">
                Agenda Ujian · {formatDateLabel(selectedDateValue)}
              </h3>
              <span className="text-[12px] font-mono text-primary font-semibold tabular-nums">
                  · {selectedExams.length} Ujian
              </span>
            </div>
              {selectedExams.length > 4 && (
              <button
                type="button"
                onClick={() => setShowAllExams((v) => !v)}
                className="text-[12px] font-semibold text-primary-container hover:underline whitespace-nowrap"
              >
                {showAllExams ? 'Ringkas' : 'Lihat Semua'}
              </button>
            )}
          </div>

          <div className="flex flex-col gap-3">
            {displayedExams.length === 0 ? (
              <p className="rounded-2xl bg-surface-container-lowest p-5 text-center text-[13px] text-on-surface-variant">
                Tidak ada ujian terjadwal pada tanggal ini.
              </p>
            ) : displayedExams.map((exam) => {
              const countdownStyle =
                exam.accentColor === 'error'
                  ? 'bg-error-container/50 text-on-error-container'
                  : exam.accentColor === 'primary'
                    ? 'bg-primary-fixed text-primary'
                    : exam.accentColor === 'tertiary'
                      ? 'bg-tertiary-fixed text-on-tertiary-fixed'
                      : 'bg-secondary-fixed text-on-secondary-fixed-variant';

              return (
                <article
                  key={exam.id}
                  className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm border border-outline-variant/25 flex flex-col gap-3 transition-shadow hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-col min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className={`uppercase tracking-wider font-bold px-2 py-0.5 rounded-md ${countdownStyle}`}>
                          {getCountdownLabel(exam.isoDate)}
                        </span>
                        <span className="text-on-surface-variant flex items-center gap-1">
                          <Icon name="calendar_today" className="text-[14px]" />
                          {formatDateLabel(exam.isoDate)}
                        </span>
                      </div>
                      <h4 className="text-[16px] font-semibold text-on-surface mt-1.5 leading-snug">{exam.title}</h4>
                      <span className="text-[13px] text-on-surface-variant mt-0.5">
                        {exam.room} · Pengawas: {exam.supervisor}
                      </span>
                    </div>

                    <div className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center shrink-0 text-primary">
                      <Icon name={exam.icon} className="text-[22px]" />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2.5 border-t border-surface-container-low gap-2">
                    <div className="flex items-center gap-1.5 text-on-surface">
                      <Icon name="schedule" className="text-[16px] text-primary" />
                      <span className="font-mono text-[12px] font-semibold tabular-nums">{exam.timeRange}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleExamAlarm(exam.id)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap min-h-11 ${
                        exam.alarmEnabled
                          ? 'bg-tertiary-fixed/35 text-tertiary'
                          : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      <Icon name={exam.alarmEnabled ? 'alarm_on' : 'alarm'} filled={exam.alarmEnabled} className="text-[16px]" />
                      <span>{exam.alarmEnabled ? exam.alarmTimeLabel : 'Setel Alarm'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Rencana Belajar Harian (Study Routine) */}
        <section className="lg:col-span-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-[16px] font-semibold text-on-surface">
                Rencana Belajar · {selectedDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
              </h3>
              <span className="font-mono text-[11px] text-on-tertiary-fixed-variant bg-tertiary-fixed/60 px-2 py-0.5 rounded-md font-semibold tabular-nums">
                {completedTasksCount}/{selectedTasks.length} Selesai
              </span>
            </div>
            <span className="text-[11px] font-semibold text-on-surface-variant">
              Target: {selectedTasks.reduce((total, task) => total + task.durationMinutes, 0)} menit
            </span>
          </div>

          <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm border border-outline-variant/25 flex flex-col gap-3">
            <div className="w-full bg-surface-container-low h-2 rounded-full overflow-hidden">
              <div
                className="bg-primary-container h-full transition-all duration-300 rounded-full"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex flex-col gap-2">
              {selectedTasks.length === 0 ? (
                <p className="py-4 text-center text-[13px] text-on-surface-variant">
                  Belum ada sesi belajar untuk tanggal ini.
                </p>
              ) : selectedTasks.map((task) => (
                <label
                  key={task.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low/50 hover:bg-surface-container-low cursor-pointer transition-colors gap-3 min-h-[56px]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={task.completed}
                      onChange={() => {
                        onToggleStudyTask(task.id);
                        const nextDone = !task.completed ? completedTasksCount + 1 : completedTasksCount - 1;
                        if (selectedTasks.length > 0 && nextDone === selectedTasks.length) {
                          onShowToast('Semua target belajar hari ini tercapai!');
                        }
                      }}
                      className="w-5 h-5 rounded text-primary-container cursor-pointer accent-primary-container shrink-0"
                    />
                    <div className="flex flex-col min-w-0">
                      <span
                        className={`text-[13px] font-semibold text-on-surface transition-opacity ${
                          task.completed ? 'line-through opacity-55' : ''
                        }`}
                      >
                        {task.title}
                      </span>
                      <span className="text-[12px] text-on-surface-variant truncate">{task.subtitle}</span>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-[12px] font-semibold shrink-0 tabular-nums ${
                      task.completed ? 'text-tertiary' : 'text-on-surface-variant'
                    }`}
                  >
                    {task.durationMinutes}m
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Micro Study Routine Tip */}
          <div className="bg-surface-container-low rounded-2xl p-4 flex items-center gap-3 border border-outline-variant/20">
            <div className="w-10 h-10 rounded-xl bg-primary-fixed flex items-center justify-center shrink-0 text-primary">
              <Icon name="lightbulb" className="text-[20px]" />
            </div>
            <div className="flex flex-col min-w-0">
              <h4 className="text-[13px] font-semibold text-on-surface">Tips Fokus Harian</h4>
              <p className="text-[12px] text-on-surface-variant leading-relaxed">
                Istirahat 5 menit setelah latihan soal meningkatkan retensi memori hingga 40%.
              </p>
            </div>
          </div>
        </section>
      </div>

      {weeklyImportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-inverse-surface/40 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="weekly-schedule-import-title"
        >
          <div className="flex max-h-[92vh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-2xl bg-surface-container-lowest p-5 shadow-xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-primary">
                  <Icon name="document_scanner" className="text-[22px]" />
                </div>
                <div>
                  <h3 id="weekly-schedule-import-title" className="text-[17px] font-bold text-on-surface">
                    Impor Jadwal Pelajaran
                  </h3>
                  <p className="text-[12px] text-on-surface-variant">Foto dipindai AI, jadwal langsung diperbarui.</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup impor jadwal"
                onClick={() => setWeeklyImportOpen(false)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-low"
              >
                <Icon name="close" />
              </button>
            </div>

            <p className="rounded-xl bg-surface-container-low p-3 text-[12px] leading-relaxed text-on-surface-variant">
              Unggah foto tabel yang memperlihatkan kolom hari dan jam dengan jelas. Jadwal mingguan yang tersimpan akan
              diganti setelah foto berhasil dibaca. Agenda ujian dan rencana belajar tidak akan diubah.
            </p>

            <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-4 text-center transition-colors hover:bg-surface-container">
              <Icon name={weeklyOcrLoading ? 'progress_activity' : 'upload_file'} className={`text-[30px] text-primary ${weeklyOcrLoading ? 'animate-spin' : ''}`} />
              <span className="text-[13px] font-semibold text-on-surface">
                {weeklyImageData ? weeklyImageData.name : 'Pilih foto jadwal (JPG, PNG, WebP)'}
              </span>
              <span className="text-[11px] text-on-surface-variant">Maksimal 5 MB</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleWeeklyFileChange}
                disabled={weeklyOcrLoading}
                className="hidden"
              />
            </label>

            <div className="flex flex-col gap-1">
              <label htmlFor="weekly-schedule-text" className="text-[11px] font-semibold text-on-surface-variant">
                Atau tempel teks jadwal (opsional)
              </label>
              <textarea
                id="weekly-schedule-text"
                rows={3}
                value={weeklySampleText}
                onChange={(event) => {
                  setWeeklySampleText(event.target.value);
                  setWeeklyOcrError(null);
                }}
                placeholder="Senin 06.25-07.15 Kimia; Selasa 06.25-07.15 Biologi..."
                className="w-full rounded-xl bg-surface-container-low p-3 text-[12px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
              />
            </div>

            {weeklyOcrError && (
              <p role="alert" className="rounded-lg bg-error-container/40 px-3 py-2 text-[12px] text-on-error-container">
                {weeklyOcrError}
              </p>
            )}

            <button
              type="button"
              disabled={weeklyOcrLoading}
              onClick={handleImportWeeklySchedule}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary-container px-4 py-3 text-[13px] font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary disabled:cursor-wait disabled:opacity-60"
            >
              <Icon name={weeklyOcrLoading ? 'progress_activity' : 'auto_awesome'} className={`text-[19px] ${weeklyOcrLoading ? 'animate-spin' : ''}`} />
              {weeklyOcrLoading ? 'Membaca tabel jadwal...' : 'Baca & Terapkan Jadwal'}
            </button>
          </div>
        </div>
      )}

      {/* Modal Tambah Jadwal Baru */}
      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveSchedule}
            className="bg-surface-container-lowest w-full max-w-md rounded-t-3xl sm:rounded-2xl p-6 flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-semibold text-on-surface">Tambah Jadwal Baru</h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setIsAddModalOpen(false)}
                className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:text-on-surface"
              >
                <Icon name="close" className="text-[18px]" />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-on-surface-variant">Jenis Agenda</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAgendaType('exam')}
                    className={`py-2.5 px-3 rounded-xl text-[13px] font-semibold transition-colors ${
                      agendaType === 'exam'
                        ? 'bg-primary-container text-on-primary'
                        : 'bg-surface-container-low text-on-surface-variant'
                    }`}
                  >
                    Ujian Resmi
                  </button>
                  <button
                    type="button"
                    onClick={() => setAgendaType('study')}
                    className={`py-2.5 px-3 rounded-xl text-[13px] font-semibold transition-colors ${
                      agendaType === 'study'
                        ? 'bg-primary-container text-on-primary'
                        : 'bg-surface-container-low text-on-surface-variant'
                    }`}
                  >
                    Sesi Belajar
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-on-surface-variant">Mata Pelajaran / Topik</label>
                <input
                  type="text"
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  required
                  placeholder="Misal: Biologi Sel Molekuler"
                  className="w-full bg-surface-container-lowest text-on-surface text-[14px] rounded-xl px-3.5 py-2.5 ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary-container"
                />
              </div>

              {agendaType === 'exam' && (
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold text-on-surface-variant">Ruangan / Lokasi</label>
                  <input
                    type="text"
                    value={roomInput}
                    onChange={(e) => setRoomInput(e.target.value)}
                    className="w-full bg-surface-container-lowest text-on-surface text-[14px] rounded-xl px-3.5 py-2.5 ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary-container"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold text-on-surface-variant">Tanggal</label>
                  <input
                    type="date"
                    value={dateInput}
                    onChange={(e) => setDateInput(e.target.value)}
                    required
                    className="w-full bg-surface-container-lowest text-on-surface text-[13px] rounded-xl px-3 py-2.5 ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary-container"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold text-on-surface-variant">Waktu Mulai</label>
                  <input
                    type="time"
                    value={timeInput}
                    onChange={(e) => setTimeInput(e.target.value)}
                    required
                    className="w-full bg-surface-container-lowest text-on-surface text-[13px] rounded-xl px-3 py-2.5 ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary-container"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low cursor-pointer">
                <div className="flex items-center gap-2">
                  <Icon name="alarm" className="text-[20px] text-primary" />
                  <span className="text-[13px] font-semibold text-on-surface">Ingatkan 10 menit sebelum ujian</span>
                </div>
                <input
                  type="checkbox"
                  checked={syncAlarm}
                  onChange={(e) => setSyncAlarm(e.target.checked)}
                  className="w-4 h-4 accent-primary-container"
                />
              </label>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl bg-surface-container-low text-on-surface text-[13px] font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold shadow-sm"
              >
                Simpan Jadwal
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Scan Silabus OCR */}
      {isOcrOpen && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/40 backdrop-blur-sm p-4 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container-lowest rounded-2xl max-w-md w-full p-6 flex flex-col gap-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-primary">
                <Icon name="document_scanner" className="text-[22px]" />
                <h3 className="text-[16px] font-bold text-on-surface">Scan Silabus OCR (AI)</h3>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setIsOcrOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
              >
                <Icon name="close" />
              </button>
            </div>

            <p className="text-[13px] text-on-surface-variant">
              Unggah foto silabus / kartu ujian atau tempelkan teks jadwal agar AI mengekstrak agenda otomatis ke kalender Anda.
            </p>

            <label className="w-full rounded-xl bg-surface-container-low hover:bg-surface-container p-4 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer border border-dashed border-outline-variant transition-colors">
              <Icon name="upload_file" className="text-primary text-[28px]" />
              <span className="text-[13px] font-semibold text-on-surface">
                {ocrImageData ? ocrImageData.name : 'Pilih Foto Silabus (JPG / PNG)'}
              </span>
              <span className="text-[11px] text-on-surface-variant">Opsional — atau gunakan teks silabus di bawah</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} className="hidden" />
            </label>

            <textarea
              rows={3}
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
              onClick={handleRunSyllabusOcr}
              className="w-full py-3 rounded-xl bg-primary text-on-primary text-[13px] font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Icon name={ocrLoading ? 'progress_activity' : 'auto_awesome'} className={`text-[18px] ${ocrLoading ? 'animate-spin' : ''}`} />
              <span>{ocrLoading ? 'Mengekstrak Jadwal dengan AI...' : 'Ekstrak & Tambahkan ke Jadwal'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
