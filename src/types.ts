export type TabId = 'home' | 'materi' | 'jadwal' | 'nilai' | 'quiz' | 'musik';

export interface StudyMaterial {
  id: string;
  subject: string;
  chapter: string;
  title: string;
  summary: string;
  googleDocId?: string;
  googleDocUrl?: string;
  updatedAt: string;
}

export interface ReflectionQuote {
  id: string;
  quote: string;
  author: string;
  tag: string;
}

export interface ExamItem {
  id: string;
  subject: string;
  title: string;
  dateLabel: string;
  isoDate: string;
  countdownLabel: string;
  timeRange: string;
  room: string;
  supervisor: string;
  icon: string;
  accentColor: 'error' | 'primary' | 'secondary' | 'tertiary';
  alarmEnabled: boolean;
  alarmTimeLabel: string;
  dayKey: string;
}

export interface StudyTask {
  id: string;
  title: string;
  subtitle: string;
  durationMinutes: number;
  completed: boolean;
  dayKey: string;
  date?: string;
}

export type SchoolDayKey = 'sen' | 'sel' | 'rab' | 'kam' | 'jum';

export interface WeeklyScheduleRow {
  id: string;
  periodLabel: string;
  timeRange: string;
  subjects: Record<SchoolDayKey, string>;
  isBreak: boolean;
}

export interface SubjectComponent {
  label: string;
  score: number;
  isNew?: boolean;
}

export interface SubjectGrade {
  id: string;
  code: string;
  credits: number;
  name: string;
  teacher: string;
  kkm: number;
  score: number;
  previousScore?: number;
  predicate: string;
  icon: string;
  tintClass: string;
  components: SubjectComponent[];
}

export interface QuizOption {
  label: string;
  text: string;
  distractorNote: string;
}

export interface QuizStep {
  title: string;
  detail: string;
  formula?: string;
}

export type QuizQuestionType =
  | 'multiple-choice'
  | 'multiple-select'
  | 'matching'
  | 'short-answer'
  | 'true-false'
  | 'true-false-complex';

export interface QuizQuestionBase {
  id: number;
  topic: string;
  difficulty: string;
  prompt: string;
  formula: string;
  hint: string;
  steps: QuizStep[];
  quickTrick: string;
  globalAccuracy?: number;
  doubtReason?: string;
}

export type QuizQuestion =
  | (QuizQuestionBase & { type?: 'multiple-choice'; options: QuizOption[]; correctIndex: number })
  | (QuizQuestionBase & {
      type: 'multiple-select';
      options: QuizOption[];
      correctIndices: number[];
    })
  | (QuizQuestionBase & {
      type: 'matching';
      matchingItems: string[];
      matchingOptions: string[];
      correctMatches: number[];
    })
  | (QuizQuestionBase & { type: 'short-answer'; acceptedAnswers: string[] })
  | (QuizQuestionBase & { type: 'true-false'; correctAnswer: boolean })
  | (QuizQuestionBase & {
      type: 'true-false-complex';
      statements: Array<{ text: string; correctAnswer: boolean }>;
    });

export type QuizAnswer =
  | number
  | string
  | boolean
  | { kind: 'multiple-select'; selectedIndices: number[] }
  | { kind: 'matching'; selectedIndices: Array<number | null> }
  | { kind: 'true-false-complex'; values: Array<boolean | null> };

export interface QuizDeck {
  id: string;
  subjectId?: string;
  categoryLabel: string;
  title: string;
  difficulty: string;
  durationMinutes: number;
  targetScore: number;
  questions: QuizQuestion[];
}

export interface CompletedQuizResult {
  deckId: string;
  deckTitle: string;
  score: number;
  correctCount: number;
  totalCount: number;
  durationSeconds: number;
  answers: Record<number, QuizAnswer>;
  questionReasons?: Record<number, string>;
  flaggedDoubt: Record<number, boolean>;
  topicBreakdown: Array<{
    topic: string;
    accuracy: number;
    note: string;
  }>;
  raporImpactDelta: number;
  savedToPortfolio: boolean;
  completedAt: string;
}

export interface SemesterGrade {
  id: string;
  label: string;
  score: number;
}

export interface FocusTrack {
  id: string;
  title: string;
  badge: string;
  artist: string;
  playlist: string;
  coverUrl: string;
  durationSeconds: number;
  baseFreqs: number[][];
  lyrics: string[];
}
