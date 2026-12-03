import type { ExamItem } from '../types';

export function getExamStartTimestamp(exam: Pick<ExamItem, 'isoDate' | 'timeRange'>): number | null {
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(exam.isoDate);
  if (!dateParts) return null;

  const [, yearText, monthText, dayText] = dateParts;
  const dateCheck = new Date(Date.UTC(Number(yearText), Number(monthText) - 1, Number(dayText)));
  if (
    dateCheck.getUTCFullYear() !== Number(yearText) ||
    dateCheck.getUTCMonth() !== Number(monthText) - 1 ||
    dateCheck.getUTCDate() !== Number(dayText)
  ) {
    return null;
  }

  const time = exam.timeRange.match(/\b([01]\d|2[0-3]):([0-5]\d)\b/);
  const hours = time ? time[1] : '23';
  const minutes = time ? time[2] : '59';
  const timestamp = Date.parse(`${exam.isoDate}T${hours}:${minutes}:00+07:00`);
  return Number.isFinite(timestamp) ? timestamp : null;
}
