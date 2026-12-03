import type { SchoolDayKey, WeeklyScheduleRow } from '../types';

const SCHOOL_DAYS: SchoolDayKey[] = ['sen', 'sel', 'rab', 'kam', 'jum'];
const DAY_ALIASES: Record<SchoolDayKey, string[]> = {
  sen: ['sen', 'senin', 'monday'],
  sel: ['sel', 'selasa', 'tuesday'],
  rab: ['rab', 'rabu', 'wednesday'],
  kam: ['kam', 'kamis', 'thursday'],
  jum: ['jum', 'jumat', 'jum’at', 'friday'],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function parseWeeklySchedule(value: unknown): WeeklyScheduleRow[] {
  if (!isRecord(value) || !Array.isArray(value.rows)) {
    throw new Error('Data jadwal dari AI tidak memiliki daftar jam pelajaran yang valid.');
  }
  if (value.rows.length === 0) {
    throw new Error('Tidak ada baris jadwal yang berhasil dibaca. Coba foto yang lebih jelas dan tidak terpotong.');
  }
  if (value.rows.length > 30) {
    throw new Error('Jadwal harus berisi antara 1 sampai 30 baris pelajaran atau istirahat.');
  }

  const rows: WeeklyScheduleRow[] = [];
  value.rows.forEach((item, index) => {
    if (!isRecord(item)) {
      throw new Error(`Baris jadwal ${index + 1} tidak dapat dibaca.`);
    }

    const timeRange = getString(item.timeRange);
    const periodLabel = getString(item.periodLabel) || String(index + 1);
    const rawSubjects = isRecord(item.subjects) ? item.subjects : item;
    const subjects = Object.fromEntries(
      SCHOOL_DAYS.map((day) => {
        const key = Object.keys(rawSubjects).find((candidate) =>
          DAY_ALIASES[day].includes(candidate.trim().toLocaleLowerCase('id-ID'))
        );
        return [day, key ? getString(rawSubjects[key]) : ''];
      })
    ) as Record<SchoolDayKey, string>;
    if (
      periodLabel.length > 40 ||
      timeRange.length > 60 ||
      Object.values(subjects).some((subject) => subject.length > 120)
    ) {
      throw new Error(`Teks pada baris jadwal ${index + 1} terlalu panjang untuk diproses.`);
    }
    const isBreak =
      item.isBreak === true ||
      /istirahat|break|lunch/i.test(periodLabel) ||
      Object.values(subjects).some((subject) => /istirahat|break/i.test(subject));

    if (!timeRange) {
      throw new Error(`Waktu pada baris jadwal ${index + 1} tidak terbaca.`);
    }
    if (!isBreak && !Object.values(subjects).some(Boolean)) {
      throw new Error(`Mata pelajaran pada baris jadwal ${index + 1} tidak terbaca.`);
    }

    rows.push({
      id: `weekly-schedule-${index + 1}`,
      periodLabel,
      timeRange,
      subjects: Object.fromEntries(
        SCHOOL_DAYS.map((day) => [
          day,
          isBreak && /istirahat|break/i.test(subjects[day]) ? '' : subjects[day],
        ])
      ) as Record<SchoolDayKey, string>,
      isBreak,
    });
  });

  return rows;
}
