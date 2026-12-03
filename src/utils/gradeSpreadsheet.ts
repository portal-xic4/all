import type { SubjectComponent } from '../types';

export const MAX_GRADE_COMPONENTS = 25;

export interface SpreadsheetGradeRow {
  subjectName: string;
  componentName: string;
  score: number;
  rowNumber: number;
}

export function getSubjectComponentAverage(components: Pick<SubjectComponent, 'score'>[]): number {
  if (components.length === 0) return 0;
  const total = components.reduce((sum, component) => sum + component.score, 0);
  return Number((total / components.length).toFixed(2));
}

function normalizeText(value: string): string {
  return value.trim().toLocaleLowerCase('id-ID').replace(/\s+/g, ' ');
}

function getCellText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function getScore(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const normalized = value.trim().replace(',', '.');
  if (!normalized) return null;
  const score = Number(normalized);
  return Number.isFinite(score) ? score : null;
}

export function parseGradeSpreadsheetRows(rows: unknown[][]): SpreadsheetGradeRow[] {
  if (rows.length < 2) {
    throw new Error('Sheet pertama harus berisi header dan setidaknya satu baris nilai.');
  }

  const displayHeaders = rows[0].map(getCellText);
  const headers = displayHeaders.map(normalizeText);
  const subjectColumn = headers.findIndex((header) =>
    ['mata pelajaran', 'nama mata pelajaran', 'mapel', 'subject', 'course'].includes(header)
  );
  const componentColumn = headers.findIndex((header) =>
    ['nama penilaian', 'nama komponen', 'komponen', 'penilaian', 'assessment', 'component'].includes(header)
  );
  const scoreColumn = headers.findIndex((header) => ['nilai', 'score', 'skor'].includes(header));
  const wideScoreColumns = headers
    .map((header, index) => {
      const match = /^nilai\s*(\d+)$/.exec(header);
      return match ? { index, label: displayHeaders[index] || `Nilai ${match[1]}` } : null;
    })
    .filter((column): column is { index: number; label: string } => column !== null)
    .sort((left, right) => {
      const leftOrder = Number(/\d+/.exec(left.label)?.[0] ?? 0);
      const rightOrder = Number(/\d+/.exec(right.label)?.[0] ?? 0);
      return leftOrder - rightOrder;
    });
  const isLongFormat = componentColumn >= 0 && scoreColumn >= 0;
  const isWideFormat = wideScoreColumns.length > 0;
  if (subjectColumn < 0 || (!isLongFormat && !isWideFormat)) {
    throw new Error(
      'Kolom mata pelajaran tidak ditemukan. Gunakan format baris Nilai 1, Nilai 2, dan seterusnya, atau kolom Nama Penilaian dan Nilai.'
    );
  }

  const parsedRows: SpreadsheetGradeRow[] = [];
  const componentNamesBySubject = new Map<string, Set<string>>();

  const addGrade = (subjectName: string, componentName: string, rawScore: unknown, rowNumber: number) => {
    const score = getScore(rawScore);
    if (score === null || score < 0 || score > 100) {
      throw new Error(`Baris ${rowNumber}: Nilai harus berupa angka antara 0 sampai 100.`);
    }

    const normalizedSubject = normalizeText(subjectName);
    const normalizedComponent = normalizeText(componentName);
    const componentNames = componentNamesBySubject.get(normalizedSubject) ?? new Set<string>();
    if (componentNames.has(normalizedComponent)) {
      throw new Error(`Baris ${rowNumber}: Nama penilaian "${componentName}" duplikat untuk ${subjectName}.`);
    }
    componentNames.add(normalizedComponent);
    componentNamesBySubject.set(normalizedSubject, componentNames);

    if (componentNames.size > MAX_GRADE_COMPONENTS) {
      throw new Error(`${subjectName} melebihi batas ${MAX_GRADE_COMPONENTS} nilai per mata pelajaran.`);
    }

    parsedRows.push({ subjectName, componentName, score, rowNumber });
  };

  for (let index = 1; index < rows.length; index += 1) {
    const row = rows[index];
    const subjectName = getCellText(row[subjectColumn]);
    const rowNumber = index + 1;

    if (isLongFormat) {
      const componentName = getCellText(row[componentColumn]);
      const rawScore = row[scoreColumn];
      if (!subjectName && !componentName && !getCellText(rawScore)) continue;
      if (!subjectName || !componentName) {
        throw new Error(`Baris ${rowNumber}: Mata Pelajaran dan Nama Penilaian harus diisi.`);
      }
      addGrade(subjectName, componentName, rawScore, rowNumber);
      continue;
    }

    const populatedScores = wideScoreColumns.filter(({ index: columnIndex }) => getCellText(row[columnIndex]));
    if (!subjectName && populatedScores.length === 0) continue;
    if (!subjectName) {
      throw new Error(`Baris ${rowNumber}: Mata Pelajaran harus diisi.`);
    }
    for (const column of populatedScores) {
      addGrade(subjectName, column.label, row[column.index], rowNumber);
    }
  }

  if (parsedRows.length === 0) {
    throw new Error('Tidak ada data nilai. Pastikan baris setelah header berisi nilai.');
  }
  return parsedRows;
}

export async function readGradeSpreadsheet(file: File): Promise<SpreadsheetGradeRow[]> {
  const { default: readXlsxFile } = await import('read-excel-file/browser');
  const sheets = await readXlsxFile(file);
  return parseGradeSpreadsheetRows(sheets[0]?.data ?? []);
}
