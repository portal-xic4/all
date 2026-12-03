import React, { useEffect, useRef, useState } from 'react';
import { PHYSICS_QUIZ_DECK, RECOMMENDED_DECKS } from '../data/initialData';
import type {
  CompletedQuizResult,
  QuizAnswer,
  QuizDeck,
  QuizOption,
  QuizQuestion,
  QuizQuestionType,
  QuizStep,
} from '../types';
import { Icon } from './Icon';
import { MathText } from './MathText';
import { QuizResultModal } from './QuizResultModal';
import { QuizReviewView } from './QuizReviewView';
import { apiFetch } from '../utils/apiFetch';
import { getQuizQuestionType, hasQuizAnswer, isChoiceQuestion, isQuizAnswerCorrect } from '../utils/quiz';

function formatCompletedAt(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
}

function formatFileSize(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const quizQuestionTypes: QuizQuestionType[] = [
  'multiple-choice',
  'multiple-select',
  'matching',
  'short-answer',
  'true-false',
  'true-false-complex',
];

const quizQuestionTypeLabels: Record<QuizQuestionType, string> = {
  'multiple-choice': 'Pilihan ganda',
  'multiple-select': 'PG kompleks',
  matching: 'Menjodohkan',
  'short-answer': 'Isian singkat',
  'true-false': 'Benar / salah',
  'true-false-complex': 'Benar / salah kompleks',
};

function isQuizQuestionType(value: unknown): value is QuizQuestionType {
  return typeof value === 'string' && quizQuestionTypes.some((questionType) => questionType === value);
}

function waitWithSignal(milliseconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const finish = () => {
      signal.removeEventListener('abort', abort);
      resolve();
    };
    const timeout = window.setTimeout(finish, milliseconds);
    const abort = () => {
      window.clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
      reject(new DOMException('Pembuatan kuis dihentikan.', 'AbortError'));
    };
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
  });
}

function parseGeneratedQuestion(
  value: unknown,
  index: number,
  fallbackTopic: string,
  difficulty: string,
): QuizQuestion {
  if (!isRecord(value)) {
    throw new Error(`Format soal AI nomor ${index + 1} tidak lengkap atau tidak valid.`);
  }

  const prompt = typeof value.prompt === 'string' ? value.prompt.trim() : '';
  if (!prompt) throw new Error(`Pertanyaan AI nomor ${index + 1} kosong.`);

  const topic = typeof value.topic === 'string' && value.topic.trim() ? value.topic.trim() : fallbackTopic;
  const formula = typeof value.formula === 'string' ? value.formula.trim() : '';
  const hint = typeof value.hint === 'string' ? value.hint.trim() : '';
  const quickTrick = typeof value.quickTrick === 'string' ? value.quickTrick.trim() : '';
  const globalAccuracy =
    typeof value.globalAccuracy === 'number' &&
    Number.isFinite(value.globalAccuracy) &&
    value.globalAccuracy >= 0 &&
    value.globalAccuracy <= 100
      ? value.globalAccuracy
      : undefined;
  if (!Array.isArray(value.steps) || value.steps.length !== 3) {
    throw new Error(`Pembahasan soal AI nomor ${index + 1} harus memiliki tepat tiga langkah.`);
  }
  const steps: QuizStep[] = value.steps.map((rawStep: unknown, stepIndex: number) => {
    if (
      !isRecord(rawStep) ||
      typeof rawStep.title !== 'string' ||
      !rawStep.title.trim() ||
      typeof rawStep.detail !== 'string' ||
      !rawStep.detail.trim()
    ) {
      throw new Error(`Langkah pembahasan ${stepIndex + 1} pada soal AI nomor ${index + 1} tidak valid.`);
    }
    return {
      title: rawStep.title.trim(),
      detail: rawStep.detail.trim(),
      formula: typeof rawStep.formula === 'string' ? rawStep.formula.trim() : undefined,
    };
  });
  const base = {
    id: index + 1,
    topic,
    difficulty,
    prompt,
    formula,
    hint,
    steps,
    quickTrick,
    globalAccuracy,
  };
  const questionType = value.type === undefined ? 'multiple-choice' : value.type;
  if (!isQuizQuestionType(questionType)) {
    throw new Error(`Tipe soal AI nomor ${index + 1} tidak didukung.`);
  }

  if (questionType === 'multiple-choice' || questionType === 'multiple-select') {
    if (!Array.isArray(value.options)) {
      throw new Error(`Opsi soal AI nomor ${index + 1} tidak valid.`);
    }
    const options: QuizOption[] = value.options.map((rawOption: unknown, optionIndex: number) => {
      if (!isRecord(rawOption) || typeof rawOption.text !== 'string' || !rawOption.text.trim()) {
        throw new Error(`Opsi ${optionIndex + 1} pada soal AI nomor ${index + 1} tidak valid.`);
      }
      return {
        label:
          typeof rawOption.label === 'string' && rawOption.label.trim()
            ? rawOption.label.trim()
            : String.fromCharCode(65 + optionIndex),
        text: rawOption.text.trim(),
        distractorNote: typeof rawOption.distractorNote === 'string' ? rawOption.distractorNote.trim() : '',
      };
    });

    if (questionType === 'multiple-choice') {
      const correctIndex = value.correctIndex;
      if (options.length !== 4 || !Number.isInteger(correctIndex) || typeof correctIndex !== 'number' || correctIndex < 0 || correctIndex >= options.length) {
        throw new Error(`Pilihan ganda AI nomor ${index + 1} harus memiliki empat opsi dan satu kunci yang valid.`);
      }
      return { ...base, options, correctIndex };
    }

    const correctIndices = value.correctIndices;
    if (
      options.length < 4 ||
      options.length > 6 ||
      !Array.isArray(correctIndices) ||
      correctIndices.length < 2 ||
      correctIndices.some((correctIndex) => !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) ||
      new Set(correctIndices).size !== correctIndices.length
    ) {
      throw new Error(`PG kompleks AI nomor ${index + 1} harus memiliki minimal dua kunci yang valid.`);
    }
    return { ...base, type: 'multiple-select', options, correctIndices };
  }

  if (questionType === 'matching') {
    const matchingItems = value.matchingItems;
    const matchingOptions = value.matchingOptions;
    const correctMatches = value.correctMatches;
    if (
      !Array.isArray(matchingItems) ||
      matchingItems.length < 2 ||
      matchingItems.length > 10 ||
      matchingItems.some((item) => typeof item !== 'string' || !item.trim()) ||
      !Array.isArray(matchingOptions) ||
      matchingOptions.length !== matchingItems.length ||
      matchingOptions.some((option) => typeof option !== 'string' || !option.trim()) ||
      !Array.isArray(correctMatches) ||
      correctMatches.length !== matchingItems.length ||
      correctMatches.some((match) => !Number.isInteger(match) || match < 0 || match >= matchingOptions.length) ||
      new Set(correctMatches).size !== correctMatches.length
    ) {
      throw new Error(`Format pasangan soal menjodohkan AI nomor ${index + 1} tidak valid.`);
    }
    return { ...base, type: 'matching', matchingItems, matchingOptions, correctMatches };
  }

  if (questionType === 'short-answer') {
    const acceptedAnswers = value.acceptedAnswers;
    if (
      !Array.isArray(acceptedAnswers) ||
      acceptedAnswers.length === 0 ||
      acceptedAnswers.length > 10 ||
      acceptedAnswers.some((answer) => typeof answer !== 'string' || !answer.trim())
    ) {
      throw new Error(`Kunci isian singkat AI nomor ${index + 1} tidak valid.`);
    }
    return { ...base, type: 'short-answer', acceptedAnswers };
  }

  if (questionType === 'true-false') {
    if (typeof value.correctAnswer !== 'boolean') {
      throw new Error(`Kunci benar/salah AI nomor ${index + 1} tidak valid.`);
    }
    return { ...base, type: 'true-false', correctAnswer: value.correctAnswer };
  }

  const statements = value.statements;
  if (
    !Array.isArray(statements) ||
    statements.length < 2 ||
    statements.length > 10 ||
    statements.some(
      (statement) =>
        !isRecord(statement) ||
        typeof statement.text !== 'string' ||
        !statement.text.trim() ||
        typeof statement.correctAnswer !== 'boolean',
    )
  ) {
    throw new Error(`Pernyataan benar/salah kompleks AI nomor ${index + 1} tidak valid.`);
  }
  return { ...base, type: 'true-false-complex', statements };
}

interface QuizTabProps {
  isActive: boolean;
  activeDeck: QuizDeck;
  completedHistory: CompletedQuizResult[];
  onSelectDeck: (deck: QuizDeck) => void;
  onAddGeneratedDeck: (deck: QuizDeck) => void;
  generatedDecks: QuizDeck[];
  onCompleteQuiz: (result: CompletedQuizResult) => void;
  onSaveQuizToPortfolio: (result: CompletedQuizResult) => boolean;
  onGoToDashboard: () => void;
  onGoToNilai: () => void;
  onShowToast: (msg: string) => void;
}

export const QuizTab: React.FC<QuizTabProps> = ({
  isActive,
  activeDeck,
  completedHistory,
  onSelectDeck,
  onAddGeneratedDeck,
  generatedDecks,
  onCompleteQuiz,
  onSaveQuizToPortfolio,
  onGoToDashboard,
  onGoToNilai,
  onShowToast,
}) => {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [quizMode, setQuizMode] = useState<'builder' | 'test'>('builder');
  const [answers, setAnswers] = useState<Record<number, QuizAnswer>>({});
  const [questionReasons, setQuestionReasons] = useState<Record<number, string>>({});
  const [reasonDrafts, setReasonDrafts] = useState<Record<number, string>>({});
  const [flaggedDoubt, setFlaggedDoubt] = useState<Record<number, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(activeDeck.durationMinutes * 60);
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [hintExpanded, setHintExpanded] = useState(false);

  // Result Modal & Review Mode
  const [activeResult, setActiveResult] = useState<CompletedQuizResult | null>(null);
  const [showResultModal, setShowResultModal] = useState(false);
  const [inReviewMode, setInReviewMode] = useState(false);

  // AI Doc-to-Quiz State
  const [docNotes, setDocNotes] = useState('');
  const [docTopic, setDocTopic] = useState('');
  const [requestedQuestionCount, setRequestedQuestionCount] = useState('40');
  const [selectedQuestionTypes, setSelectedQuestionTypes] = useState<QuizQuestionType[]>(quizQuestionTypes);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [generationStatus, setGenerationStatus] = useState('');
  const [manualDeckTitle, setManualDeckTitle] = useState('');
  const [manualQuestionType, setManualQuestionType] = useState<QuizQuestionType>('multiple-choice');
  const [manualTopic, setManualTopic] = useState('');
  const [manualPrompt, setManualPrompt] = useState('');
  const [manualFormula, setManualFormula] = useState('');
  const [manualOptions, setManualOptions] = useState('Pilihan A\nPilihan B\nPilihan C\nPilihan D');
  const [manualCorrectAnswer, setManualCorrectAnswer] = useState('0');
  const [manualAcceptedAnswers, setManualAcceptedAnswers] = useState('');
  const [manualMatchingItems, setManualMatchingItems] = useState('');
  const [manualMatchingOptions, setManualMatchingOptions] = useState('');
  const [manualCorrectMatches, setManualCorrectMatches] = useState('');
  const [manualStatements, setManualStatements] = useState('');
  const [manualStatementAnswers, setManualStatementAnswers] = useState('');
  const [manualExplanation, setManualExplanation] = useState('');
  const [manualDraftQuestions, setManualDraftQuestions] = useState<QuizQuestion[]>([]);
  const [manualError, setManualError] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<{
    name: string;
    size: number;
    base64?: string;
    mimeType?: string;
    text?: string;
  } | null>(null);
  const [readingFile, setReadingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [showAllBanks, setShowAllBanks] = useState(false);
  const fileReaderRef = useRef<FileReader | null>(null);
  const fileReadIdRef = useRef(0);
  const generationAbortRef = useRef<AbortController | null>(null);

  // History / Stats Popovers
  const [infoModal, setInfoModal] = useState<'history' | 'stats' | null>(null);

  // Reset state whenever deck changes
  useEffect(() => {
    setCurrentIdx(0);
    setAnswers({});
    setQuestionReasons({});
    setReasonDrafts({});
    setFlaggedDoubt({});
    setSecondsLeft(activeDeck.durationMinutes * 60);
    setQuizSubmitted(false);
    setHintExpanded(false);
    setInReviewMode(false);
    setShowResultModal(false);
    setActiveResult(null);
  }, [activeDeck]);

  // Countdown timer
  useEffect(() => {
    if (!isActive || showResultModal || inReviewMode || quizSubmitted || secondsLeft === 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [isActive, showResultModal, inReviewMode, quizSubmitted, secondsLeft]);

  useEffect(
    () => () => {
      fileReadIdRef.current += 1;
      fileReaderRef.current?.abort();
      fileReaderRef.current = null;
      generationAbortRef.current?.abort();
      generationAbortRef.current = null;
    },
    [],
  );

  const currentQuestion = activeDeck.questions[currentIdx] || activeDeck.questions[0];
  const currentAnswer = answers[currentQuestion.id];
  const answeredCount = activeDeck.questions.filter((question) =>
    hasQuizAnswer(question, answers[question.id]),
  ).length;
  const doubtCount = Object.values(flaggedDoubt).filter(Boolean).length;
  const remainingCount = Math.max(0, activeDeck.questions.length - answeredCount);
  const topicStats = completedHistory.reduce<Record<string, { count: number; accuracyTotal: number }>>((stats, result) => {
    result.topicBreakdown.forEach(({ topic, accuracy }) => {
      const current = stats[topic] || { count: 0, accuracyTotal: 0 };
      stats[topic] = { count: current.count + 1, accuracyTotal: current.accuracyTotal + accuracy };
    });
    return stats;
  }, {});
  const masteryStats = Object.entries(topicStats).map(([label, stat]) => ({
    label,
    pct: Math.round(stat.accuracyTotal / stat.count),
  }));
  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const completedThisWeek = completedHistory.filter((result) => new Date(result.completedAt) >= weekStart).length;
  const allDecks = Array.from(
    new Map(
      [PHYSICS_QUIZ_DECK, ...RECOMMENDED_DECKS, ...generatedDecks, ...(activeDeck.id.startsWith('ai-deck-') ? [activeDeck] : [])].map(
        (deck) => [deck.id, deck]
      )
    ).values()
  );
  const visibleDecks = showAllBanks ? allDecks : allDecks.slice(0, 3);

  const formatTimer = (secs: number) => {
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const clearUploadedFile = () => {
    if (uploadedFile?.text && docNotes === uploadedFile.text.slice(0, 3000)) {
      setDocNotes('');
    }
    setUploadedFile(null);
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const readId = ++fileReadIdRef.current;
    fileReaderRef.current?.abort();
    fileReaderRef.current = null;
    setReadingFile(false);
    clearUploadedFile();
    setFileError(null);
    setGenError(null);

    if (file.size > 5 * 1024 * 1024) {
      setFileError('Ukuran file maksimal 5 MB. Pilih dokumen yang lebih kecil.');
      return;
    }

    const extension = file.name.split('.').pop()?.toLowerCase();
    const isTextFile =
      file.type.startsWith('text/') || extension === 'md' || extension === 'txt';
    const inferredMimeType: Record<string, string> = {
      pdf: 'application/pdf',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
    };
    const mimeType = isTextFile
      ? undefined
      : ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)
        ? file.type
        : inferredMimeType[extension || ''];

    if (!isTextFile && !mimeType) {
      setFileError('Format file tidak didukung. Pilih PDF, TXT, MD, JPG, PNG, atau WEBP.');
      return;
    }

    const reader = new FileReader();
    fileReaderRef.current = reader;
    setReadingFile(true);
    reader.onload = () => {
      if (readId !== fileReadIdRef.current) return;
      fileReaderRef.current = null;
      const result = String(reader.result || '');
      if (!result) {
        setFileError('File kosong atau tidak dapat dibaca. Coba pilih file lain.');
        setReadingFile(false);
        return;
      }

      if (isTextFile) {
        setUploadedFile({ name: file.name, size: file.size, text: result });
        setDocNotes(result.slice(0, 3000));
      } else {
        const base64 = result.split(',')[1] || '';
        if (!base64) {
          setFileError('File tidak dapat disiapkan. Coba pilih file lain.');
          setReadingFile(false);
          return;
        }
        setUploadedFile({ name: file.name, size: file.size, base64, mimeType });
      }
      setReadingFile(false);
    };
    reader.onerror = () => {
      if (readId !== fileReadIdRef.current) return;
      fileReaderRef.current = null;
      setFileError('File gagal dibaca. Coba pilih file lain.');
      setReadingFile(false);
    };
    reader.onabort = () => {
      if (readId !== fileReadIdRef.current) return;
      fileReaderRef.current = null;
      setFileError('Pembacaan file dibatalkan. Silakan pilih file lagi.');
      setReadingFile(false);
    };

    if (isTextFile) {
      reader.readAsText(file);
    } else {
      reader.readAsDataURL(file);
    }
  };

  const handleGenerateAiQuiz = async () => {
    if (!docTopic.trim() && !docNotes.trim() && !uploadedFile) {
      setGenError('Masukkan topik, materi, atau unggah dokumen terlebih dahulu.');
      return;
    }
    const requestedCount = Number(requestedQuestionCount);
    if (!Number.isSafeInteger(requestedCount) || requestedCount < 1) {
      setGenError('Jumlah soal harus berupa bilangan bulat lebih dari nol.');
      return;
    }
    if (selectedQuestionTypes.length === 0) {
      setGenError('Pilih setidaknya satu tipe soal.');
      return;
    }
    if (requestedCount > 500) {
      if (window.prompt(`Untuk mengonfirmasi ${requestedCount} soal, ketik jumlah tersebut:`) !== String(requestedCount)) {
        return;
      }
    } else if (
      requestedCount > 100 &&
      !window.confirm(
        `Anda meminta ${requestedCount} soal. AI akan dipanggil beberapa kali dan pemakaian kuota dapat meningkat. Lanjutkan?`,
      )
    ) {
      return;
    }

    const effectiveTopic =
      docTopic.trim() || (uploadedFile ? uploadedFile.name.replace(/\.[^/.]+$/, '') : 'Materi Belajar');
    const effectiveText = docNotes.trim() || uploadedFile?.text || '';

    setGeneratingQuiz(true);
    setGenerationProgress(0);
    setGenerationStatus('Menyiapkan batch pertama...');
    setGenError(null);
    const batchSize = 10;
    const formattedQuestions: QuizQuestion[] = [];
    let deckTitle = '';
    let difficulty = 'Tingkat Lanjut';
    try {
      for (let offset = 0; offset < requestedCount; offset += batchSize) {
        const currentBatchSize = Math.min(batchSize, requestedCount - offset);
        let resp: Response | null = null;
        for (let attempt = 0; attempt < 3; attempt += 1) {
          const controller = new AbortController();
          generationAbortRef.current = controller;
          resp = await apiFetch('/api/quiz/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              topic: effectiveTopic,
              textContent: effectiveText,
              fileBase64: uploadedFile?.base64,
              mimeType: uploadedFile?.mimeType,
              questionCount: currentBatchSize,
              questionTypes: selectedQuestionTypes,
            }),
          });
          const retryAfter = resp.headers.get('Retry-After');
          const retryAfterSeconds = retryAfter === null ? Number.NaN : Number(retryAfter);
          if (
            resp.status !== 429 ||
            !Number.isFinite(retryAfterSeconds) ||
            retryAfterSeconds < 0 ||
            attempt === 2
          ) {
            break;
          }
          await resp.body?.cancel();
          setGenerationStatus(`Batas permintaan tercapai. Melanjutkan dalam ${retryAfterSeconds + 1} detik...`);
          await waitWithSignal((retryAfterSeconds + 1) * 1000, controller.signal);
        }
        if (!resp) throw new Error('Tidak mendapat respons dari server kuis.');
        let data: unknown;
        try {
          data = await resp.json();
        } catch {
          throw new Error(`Respons AI pada batch ${Math.floor(offset / batchSize) + 1} tidak valid.`);
        }

        if (!resp.ok) {
          throw new Error(
            isRecord(data) && typeof data.error === 'string'
              ? data.error
              : 'Gagal mengonversi materi menjadi kuis.',
          );
        }
        if (!isRecord(data)) {
          throw new Error('Format hasil AI tidak dikenali. Coba buat kuis lagi.');
        }

        const rawQuestions = data.questions;
        if (!Array.isArray(rawQuestions) || rawQuestions.length !== currentBatchSize) {
          throw new Error(
            `AI tidak menghasilkan jumlah soal yang diminta pada batch ${Math.floor(offset / batchSize) + 1}.`,
          );
        }

        if (offset === 0) {
          deckTitle =
            typeof data.title === 'string' && data.title.trim()
              ? data.title.trim()
              : `Kuis AI: ${effectiveTopic}`;
          difficulty =
            typeof data.difficulty === 'string' && data.difficulty.trim()
              ? data.difficulty.trim()
              : 'Tingkat Lanjut';
        }
        formattedQuestions.push(
          ...rawQuestions.map((rawQuestion: unknown, index: number) =>
            parseGeneratedQuestion(rawQuestion, offset + index, effectiveTopic, difficulty),
          ),
        );
        setGenerationProgress(formattedQuestions.length);
        setGenerationStatus(`Berhasil menyusun ${formattedQuestions.length} dari ${requestedCount} soal.`);
      }

      const newDeck: QuizDeck = {
        id: `ai-deck-${Date.now()}`,
        categoryLabel: 'AI Doc-to-Quiz Studio',
        title: deckTitle,
        difficulty,
        durationMinutes: formattedQuestions.length * 3,
        targetScore: 90,
        questions: formattedQuestions,
      };

      onAddGeneratedDeck(newDeck);
      onShowToast(`Berhasil membuat ${formattedQuestions.length} soal kuis AI!`);
    } catch (err: unknown) {
      setGenError(
        err instanceof Error && err.name === 'AbortError'
          ? 'Pembuatan kuis dihentikan. Tidak ada kuis yang disimpan.'
          : err instanceof Error
            ? err.message
            : 'Gagal membuat kuis AI.',
      );
    } finally {
      generationAbortRef.current = null;
      setGenerationStatus('');
      setGeneratingQuiz(false);
    }
  };

  const handleAddManualQuestion = () => {
    const prompt = manualPrompt.trim();
    if (!prompt) {
      setManualError('Tulis pertanyaan sebelum menambahkannya.');
      return;
    }

    const base = {
      id: manualDraftQuestions.length + 1,
      topic: manualTopic.trim() || docTopic.trim() || 'Umum',
      difficulty: 'Disesuaikan',
      prompt,
      formula: manualFormula.trim(),
      hint: '',
      steps: manualExplanation.trim()
        ? [{ title: 'Pembahasan', detail: manualExplanation.trim() }]
        : [],
      quickTrick: '',
    };

    try {
      let question: QuizQuestion;
      if (manualQuestionType === 'multiple-choice' || manualQuestionType === 'multiple-select') {
        const optionTexts = manualOptions.split(/\r?\n/).map((text) => text.trim()).filter(Boolean);
        if (optionTexts.length < 2 || (manualQuestionType === 'multiple-choice' && optionTexts.length !== 4)) {
          throw new Error(
            manualQuestionType === 'multiple-choice'
              ? 'Pilihan ganda harus memiliki tepat empat opsi.'
              : 'PG kompleks harus memiliki setidaknya dua opsi.',
          );
        }
        const options: QuizOption[] = optionTexts.map((text, index) => ({
          label: String.fromCharCode(65 + index),
          text,
          distractorNote: '',
        }));

        if (manualQuestionType === 'multiple-choice') {
          const correctIndex = Number(manualCorrectAnswer);
          if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
            throw new Error('Indeks kunci harus menunjuk salah satu opsi (dimulai dari 0).');
          }
          question = { ...base, options, correctIndex };
        } else {
          const correctIndices = manualCorrectAnswer
            .split(',')
            .map((index) => index.trim())
            .filter(Boolean)
            .map(Number);
          if (
            correctIndices.length < 2 ||
            correctIndices.some((index) => !Number.isInteger(index) || index < 0 || index >= options.length) ||
            new Set(correctIndices).size !== correctIndices.length
          ) {
            throw new Error('PG kompleks memerlukan minimal dua indeks kunci yang berbeda dan valid.');
          }
          question = { ...base, type: 'multiple-select', options, correctIndices };
        }
      } else if (manualQuestionType === 'matching') {
        const matchingItems = manualMatchingItems.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
        const matchingOptions = manualMatchingOptions.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
        const correctMatches = manualCorrectMatches
          .split(',')
          .map((index) => index.trim())
          .filter(Boolean)
          .map(Number);
        if (
          matchingItems.length < 2 ||
          matchingItems.length !== matchingOptions.length ||
          correctMatches.length !== matchingItems.length ||
          correctMatches.some(
            (index) => !Number.isInteger(index) || index < 0 || index >= matchingOptions.length,
          ) ||
          new Set(correctMatches).size !== correctMatches.length
        ) {
          throw new Error('Menjodohkan memerlukan jumlah pasangan yang sama dan kunci indeks satu-ke-satu.');
        }
        question = { ...base, type: 'matching', matchingItems, matchingOptions, correctMatches };
      } else if (manualQuestionType === 'short-answer') {
        const acceptedAnswers = manualAcceptedAnswers
          .split('|')
          .map((answer) => answer.trim())
          .filter(Boolean);
        if (acceptedAnswers.length === 0) {
          throw new Error('Masukkan setidaknya satu jawaban yang diterima.');
        }
        question = { ...base, type: 'short-answer', acceptedAnswers };
      } else if (manualQuestionType === 'true-false') {
        question = { ...base, type: 'true-false', correctAnswer: manualCorrectAnswer === '1' };
      } else {
        const statementTexts = manualStatements.split(/\r?\n/).map((text) => text.trim()).filter(Boolean);
        const answerTokens = manualStatementAnswers
          .split(/\r?\n/)
          .map((answer) => answer.trim().toLocaleLowerCase('id-ID'))
          .filter(Boolean);
        if (
          statementTexts.length < 2 ||
          statementTexts.length !== answerTokens.length ||
          answerTokens.some((answer) => answer !== 'benar' && answer !== 'salah')
        ) {
          throw new Error('Pernyataan kompleks perlu minimal dua pernyataan dan kunci benar/salah yang sesuai.');
        }
        question = {
          ...base,
          type: 'true-false-complex',
          statements: statementTexts.map((text, index) => ({
            text,
            correctAnswer: answerTokens[index] === 'benar',
          })),
        };
      }

      setManualDraftQuestions((previous) => [...previous, question]);
      setManualPrompt('');
      setManualError(null);
    } catch (error: unknown) {
      setManualError(error instanceof Error ? error.message : 'Soal manual tidak dapat ditambahkan.');
    }
  };

  const handleSaveManualDeck = () => {
    if (manualDraftQuestions.length === 0) {
      setManualError('Tambahkan setidaknya satu soal sebelum menyimpan kuis.');
      return;
    }
    const title = manualDeckTitle.trim() || `Kuis Manual: ${manualTopic.trim() || 'Materi Belajar'}`;
    onAddGeneratedDeck({
      id: `manual-deck-${Date.now()}`,
      categoryLabel: 'Kuis Manual',
      title,
      difficulty: 'Disesuaikan',
      durationMinutes: Math.max(5, manualDraftQuestions.length * 3),
      targetScore: 90,
      questions: manualDraftQuestions,
    });
    setManualDraftQuestions([]);
    setManualDeckTitle('');
    setManualError(null);
    onShowToast(`Kuis manual "${title}" berhasil disimpan.`);
  };

  function handleFinishQuiz() {
    if (quizSubmitted || activeDeck.questions.length === 0) return;

    const total = activeDeck.questions.length;
    let correct = 0;
    const topicMap: Record<string, { total: number; right: number }> = {};

    activeDeck.questions.forEach((q) => {
      if (!topicMap[q.topic]) topicMap[q.topic] = { total: 0, right: 0 };
      topicMap[q.topic].total += 1;

      if (isQuizAnswerCorrect(q, answers[q.id])) {
        correct += 1;
        topicMap[q.topic].right += 1;
      }
    });

    const computedScore = Math.round((correct / total) * 100);
    const elapsedSeconds = Math.max(0, activeDeck.durationMinutes * 60 - secondsLeft);

    const breakdown = Object.entries(topicMap).map(([topic, stat]) => {
        const pct = Math.round((stat.right / stat.total) * 100);
        return {
          topic,
          accuracy: pct,
          note: pct >= 80 ? 'Penguasaan konsep sudah kuat' : 'Tinjau kembali konsep dan langkah penyelesaian',
        };
      });

    const result: CompletedQuizResult = {
      deckId: activeDeck.id,
      deckTitle: activeDeck.title,
      score: computedScore,
      correctCount: correct,
      totalCount: total,
      durationSeconds: elapsedSeconds,
      answers: { ...answers },
      questionReasons: { ...questionReasons },
      flaggedDoubt: { ...flaggedDoubt },
      topicBreakdown: breakdown,
      raporImpactDelta: 0,
      savedToPortfolio: false,
      completedAt: new Date().toISOString(),
    };

    setQuizSubmitted(true);
    setActiveResult(result);
    setShowResultModal(true);
    onCompleteQuiz(result);
  }

  useEffect(() => {
    if (isActive && secondsLeft === 0 && !quizSubmitted && activeDeck.questions.length > 0) {
      handleFinishQuiz();
    }
  }, [isActive, secondsLeft, quizSubmitted, activeDeck.questions.length]);

  if (inReviewMode && activeResult) {
    return (
      <QuizReviewView
        deck={activeDeck}
        result={activeResult}
        initialQuestionIndex={0}
        onBackToResult={() => {
          setInReviewMode(false);
          setShowResultModal(true);
        }}
        onShowToast={onShowToast}
      />
    );
  }

  return (
    <div className="flex flex-col w-full gap-6">
      {/* Status & Quick Stats Sub-bar */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[12px] font-semibold">
            <span className="text-primary">Kesiapan Ujian AI Aktif</span>
            <span aria-hidden="true" className="text-outline-variant">·</span>
            <span className="text-on-surface-variant">Semester Gasal</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Riwayat Kuis"
              onClick={() => setInfoModal('history')}
              className="w-10 h-10 rounded-full flex items-center justify-center bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
            >
              <Icon name="history" className="text-[19px]" />
            </button>
            <button
              type="button"
              aria-label="Statistik Penguasaan"
              onClick={() => setInfoModal('stats')}
              className="w-10 h-10 rounded-full flex items-center justify-center bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
            >
              <Icon name="insights" className="text-[19px]" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-surface-container-lowest shadow-xs border border-outline-variant/25">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-surface-container-low flex items-center justify-center text-primary-container shrink-0">
              <Icon name="psychology" className="text-[21px]" />
            </div>
            <div className="flex flex-col">
              <span className="text-[15px] font-semibold text-on-surface">Target Kuis 90/100</span>
              <span className="text-[11px] text-on-surface-variant">
                {completedThisWeek} Sesi Kuis Selesai Pekan Ini
              </span>
            </div>
          </div>
          <span className="font-mono text-[12px] px-2.5 py-1 rounded-lg bg-surface-container-high text-primary font-semibold tabular-nums">
            {completedHistory.length} Total Sesi
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-container-low p-1">
        <button
          type="button"
          aria-pressed={quizMode === 'builder'}
          onClick={() => setQuizMode('builder')}
          className={`rounded-lg px-3 py-2.5 text-[13px] font-semibold transition-colors ${
            quizMode === 'builder' ? 'bg-surface-container-lowest text-primary shadow-sm' : 'text-on-surface-variant'
          }`}
        >
          Penyusunan Soal
        </button>
        <button
          type="button"
          aria-pressed={quizMode === 'test'}
          onClick={() => {
            if (quizSubmitted) {
              setAnswers({});
              setQuestionReasons({});
              setReasonDrafts({});
              setFlaggedDoubt({});
              setSecondsLeft(activeDeck.durationMinutes * 60);
              setQuizSubmitted(false);
              setActiveResult(null);
            }
            setQuizMode('test');
          }}
          className={`rounded-lg px-3 py-2.5 text-[13px] font-semibold transition-colors ${
            quizMode === 'test' ? 'bg-surface-container-lowest text-primary shadow-sm' : 'text-on-surface-variant'
          }`}
        >
          Mode Tes
        </button>
      </div>

      {/* Main Responsive Split: Left = Active Quiz Engine, Right = Navigation Matrix + AI Doc-to-Quiz + Banks */}
      <div className={`grid grid-cols-1 gap-6 items-start ${quizMode === 'test' ? 'lg:grid-cols-12' : ''}`}>
        {/* Left Column: Active Quiz Session */}
        {quizMode === 'test' && (
        <div className="lg:col-span-8 flex flex-col gap-5">
          {/* Sesi Ujian Aktif */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-on-surface">Sesi Ujian Aktif</h2>
              <span className="font-mono text-[12px] text-primary px-2.5 py-0.5 rounded-lg bg-surface-container-high font-semibold tabular-nums">
                Soal {String(currentIdx + 1).padStart(2, '0')} / {String(activeDeck.questions.length).padStart(2, '0')}
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-surface-container-lowest shadow-sm border border-outline-variant/25 flex flex-col gap-4">
              {/* Session Header & Metrics */}
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-semibold text-on-surface-variant">{activeDeck.categoryLabel}</span>
                    <h3 className="text-[16px] font-bold text-on-surface">{activeDeck.title}</h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-surface-container-high text-primary text-[11px] font-semibold shrink-0">
                    {activeDeck.difficulty}
                  </span>
                </div>

                {/* 3-Box Telemetry */}
                <div className="grid grid-cols-3 gap-2 mt-1 tabular-nums">
                  <div className="flex flex-col p-2.5 rounded-xl bg-surface-container-low text-center">
                    <span className="text-[10px] font-semibold text-on-surface-variant">SISA WAKTU</span>
                    <span className="font-mono text-[13px] font-semibold text-error mt-0.5">
                      {formatTimer(secondsLeft)}
                    </span>
                  </div>
                  <div className="flex flex-col p-2.5 rounded-xl bg-surface-container-low text-center">
                    <span className="text-[10px] font-semibold text-on-surface-variant">TERJAWAB</span>
                    <span className="font-mono text-[13px] text-primary font-semibold mt-0.5">
                      {answeredCount}/{activeDeck.questions.length}
                    </span>
                  </div>
                  <div className="flex flex-col p-2.5 rounded-xl bg-surface-container-low text-center">
                    <span className="text-[10px] font-semibold text-on-surface-variant">TARGET SKOR</span>
                    <span className="font-mono text-[13px] text-on-surface font-semibold mt-0.5">
                      {activeDeck.targetScore}/100
                    </span>
                  </div>
                </div>
              </div>

              {/* Question Prompt */}
              <div className="flex flex-col gap-3 pt-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-primary-container">
                  {getQuizQuestionType(currentQuestion).replaceAll('-', ' ')}
                </span>
                <MathText
                  text={currentQuestion.prompt}
                  className="text-[14px] text-on-surface leading-relaxed break-words whitespace-pre-wrap"
                />
                <div className="p-3.5 rounded-xl bg-surface-container-low flex items-center justify-center text-center">
                  <MathText
                    text={currentQuestion.formula || 'Tidak ada rumus khusus untuk soal ini.'}
                    className="font-mono text-[13px] text-primary font-semibold tracking-wide break-words"
                  />
                </div>
              </div>

              {isChoiceQuestion(currentQuestion) ? (
                currentQuestion.type === 'multiple-select' ? (
                  <div className="flex flex-col gap-2" aria-label="Pilih semua jawaban yang benar">
                    {currentQuestion.options.map((option, index) => {
                      const answer = answers[currentQuestion.id];
                      const selected =
                        typeof answer === 'object' &&
                        answer !== null &&
                        'kind' in answer &&
                        answer.kind === 'multiple-select' &&
                        answer.selectedIndices.includes(index);
                      return (
                        <label
                          key={option.label}
                          className={`flex items-start gap-3 rounded-xl p-3 transition-colors ${
                            selected
                              ? 'bg-surface-container-high ring-1 ring-primary-container/40'
                              : 'bg-surface-container-low hover:bg-surface-container'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={(event) => {
                              setAnswers((previous) => {
                                const oldAnswer = previous[currentQuestion.id];
                                const selectedIndices =
                                  typeof oldAnswer === 'object' &&
                                  oldAnswer !== null &&
                                  'kind' in oldAnswer &&
                                  oldAnswer.kind === 'multiple-select'
                                    ? oldAnswer.selectedIndices
                                    : [];
                                const nextIndices = event.target.checked
                                  ? [...selectedIndices, index]
                                  : selectedIndices.filter((selectedIndex) => selectedIndex !== index);
                                return {
                                  ...previous,
                                  [currentQuestion.id]: { kind: 'multiple-select', selectedIndices: nextIndices },
                                };
                              });
                            }}
                            className="mt-1 h-4 w-4 accent-primary"
                          />
                          <span className="text-[13px] leading-relaxed text-on-surface break-words whitespace-pre-wrap">
                            <strong className="mr-2">{option.label}</strong>
                            <MathText text={option.text} className="break-words whitespace-pre-wrap" />
                          </span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2" role="radiogroup" aria-label="Pilihan Jawaban">
                    {currentQuestion.options.map((option, index) => {
                      const selected = answers[currentQuestion.id] === index;
                      return (
                        <button
                          key={option.label}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setAnswers((previous) => ({ ...previous, [currentQuestion.id]: index }))}
                          className={`w-full text-left flex items-start gap-3 p-3 rounded-xl transition-colors min-h-[52px] ${
                            selected
                              ? 'bg-surface-container-high ring-1 ring-primary-container/40 shadow-xs'
                              : 'bg-surface-container-low hover:bg-surface-container'
                          }`}
                        >
                          <span className="w-7 h-7 rounded-lg flex items-center justify-center font-mono text-[12px] font-bold shrink-0 bg-surface-container-lowest text-on-surface shadow-xs">
                            {option.label}
                          </span>
                          <MathText
                            text={option.text}
                            className="text-[13px] text-on-surface flex-1 leading-snug break-words whitespace-pre-wrap"
                          />
                        </button>
                      );
                    })}
                  </div>
                )
              ) : currentQuestion.type === 'matching' ? (
                <div className="flex flex-col gap-3">
                  {currentQuestion.matchingItems.map((item, index) => {
                    const answer = answers[currentQuestion.id];
                    const selectedIndices =
                      typeof answer === 'object' &&
                      answer !== null &&
                      'kind' in answer &&
                      answer.kind === 'matching'
                        ? answer.selectedIndices
                        : Array<number | null>(currentQuestion.matchingItems.length).fill(null);
                    return (
                      <label key={`${index}-${item}`} className="grid gap-2 sm:grid-cols-2 sm:items-center">
                        <MathText text={item} className="text-[13px] text-on-surface break-words" />
                        <select
                          value={selectedIndices[index] ?? ''}
                          onChange={(event) => {
                            const nextIndices = [...selectedIndices];
                            nextIndices[index] = event.target.value === '' ? null : Number(event.target.value);
                            setAnswers((previous) => ({
                              ...previous,
                              [currentQuestion.id]: { kind: 'matching', selectedIndices: nextIndices },
                            }));
                          }}
                          className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface"
                        >
                          <option value="">Pilih pasangan</option>
                          {currentQuestion.matchingOptions.map((option, optionIndex) => (
                            <option key={`${optionIndex}-${option}`} value={optionIndex}>{option}</option>
                          ))}
                        </select>
                      </label>
                    );
                  })}
                </div>
              ) : currentQuestion.type === 'short-answer' ? (
                <textarea
                  value={typeof currentAnswer === 'string' ? currentAnswer : ''}
                  onChange={(event) =>
                    setAnswers((previous) => ({ ...previous, [currentQuestion.id]: event.target.value }))
                  }
                  rows={3}
                  aria-label="Jawaban singkat"
                  placeholder="Tulis jawabanmu..."
                  className="w-full resize-y rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-3 text-[14px] leading-relaxed text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
                />
              ) : currentQuestion.type === 'true-false' ? (
                <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Pilih benar atau salah">
                  {[true, false].map((value) => {
                    const selected = answers[currentQuestion.id] === value;
                    return (
                      <button
                        key={String(value)}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setAnswers((previous) => ({ ...previous, [currentQuestion.id]: value }))}
                        className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
                          selected ? 'border-primary bg-primary-container text-on-primary' : 'border-outline-variant bg-surface-container-low text-on-surface'
                        }`}
                      >
                        {value ? 'Benar' : 'Salah'}
                      </button>
                    );
                  })}
                </div>
              ) : currentQuestion.type === 'true-false-complex' ? (
                <div className="flex flex-col gap-3">
                  {currentQuestion.statements.map((statement, index) => {
                    const answer = answers[currentQuestion.id];
                    const values =
                      typeof answer === 'object' &&
                      answer !== null &&
                      'kind' in answer &&
                      answer.kind === 'true-false-complex'
                        ? answer.values
                        : Array<boolean | null>(currentQuestion.statements.length).fill(null);
                    return (
                      <div key={`${index}-${statement.text}`} className="rounded-xl bg-surface-container-low p-3">
                        <MathText
                          text={`${index + 1}. ${statement.text}`}
                          className="mb-3 block text-[13px] leading-relaxed text-on-surface break-words whitespace-pre-wrap"
                        />
                        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={`Pernyataan ${index + 1}`}>
                          {[true, false].map((value) => (
                            <button
                              key={String(value)}
                              type="button"
                              role="radio"
                              aria-checked={values[index] === value}
                              onClick={() => {
                                const nextValues = [...values];
                                nextValues[index] = value;
                                setAnswers((previous) => ({
                                  ...previous,
                                  [currentQuestion.id]: { kind: 'true-false-complex', values: nextValues },
                                }));
                              }}
                              className={`rounded-lg border px-3 py-2 text-sm ${
                                values[index] === value
                                  ? 'border-primary bg-primary-container text-on-primary'
                                  : 'border-outline-variant bg-surface-container-lowest text-on-surface'
                              }`}
                            >
                              {value ? 'Benar' : 'Salah'}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              <div className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-3">
                <label
                  htmlFor={`question-reason-${currentQuestion.id}`}
                  className="mb-2 block text-[13px] font-semibold text-on-surface"
                >
                  Alasan / cara berpikirmu
                </label>
                <textarea
                  id={`question-reason-${currentQuestion.id}`}
                  rows={2}
                  value={reasonDrafts[currentQuestion.id] ?? questionReasons[currentQuestion.id] ?? ''}
                  onChange={(event) =>
                    setReasonDrafts((previous) => ({
                      ...previous,
                      [currentQuestion.id]: event.target.value,
                    }))
                  }
                  placeholder="Catat alasan atau langkah yang kamu gunakan (opsional)..."
                  className="w-full resize-y rounded-lg bg-surface-container-lowest px-3 py-2.5 text-[13px] leading-relaxed text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-on-surface-variant">
                    {questionReasons[currentQuestion.id] ? 'Alasan tersimpan' : 'Belum disimpan'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setQuestionReasons((previous) => ({
                        ...previous,
                        [currentQuestion.id]: (reasonDrafts[currentQuestion.id] ?? '').trim(),
                      }));
                      onShowToast('Alasan jawaban disimpan.');
                    }}
                    className="rounded-lg bg-surface-container-high px-3 py-1.5 text-[12px] font-semibold text-primary hover:bg-primary-fixed"
                  >
                    Simpan alasan
                  </button>
                </div>
              </div>

              {/* AI Hint Accordion */}
              <div className="rounded-xl bg-surface-container-low overflow-hidden">
                <button
                  type="button"
                  onClick={() => setHintExpanded((v) => !v)}
                  className="w-full flex items-center justify-between p-3 text-left"
                >
                  <div className="flex items-center gap-2">
                    <Icon name="lightbulb" className="text-primary-container text-[18px]" />
                    <span className="text-[13px] font-semibold text-primary">Petunjuk Analisis AI (Hint)</span>
                  </div>
                  <Icon
                    name="expand_more"
                    className={`text-on-surface-variant text-[18px] transition-transform ${
                      hintExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {hintExpanded && (
                  <div className="px-3 pb-3 text-[13px] text-on-surface-variant leading-relaxed">
                    {currentQuestion.hint}
                  </div>
                )}
              </div>

              {/* Navigation Footer Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const nextFlag = !flaggedDoubt[currentQuestion.id];
                    setFlaggedDoubt((prev) => ({ ...prev, [currentQuestion.id]: nextFlag }));
                    onShowToast(nextFlag ? 'Soal ditandai ragu untuk ditinjau' : 'Tanda ragu dihapus');
                  }}
                  className={`h-11 px-4 rounded-xl text-[13px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    flaggedDoubt[currentQuestion.id]
                      ? 'bg-secondary-fixed text-on-secondary-fixed'
                      : 'bg-surface-container-low hover:bg-surface-container text-on-surface'
                  }`}
                >
                  <Icon name="bookmark" filled={Boolean(flaggedDoubt[currentQuestion.id])} className="text-[18px]" />
                  <span>{flaggedDoubt[currentQuestion.id] ? 'Ditandai Ragu' : 'Tandai Ragu'}</span>
                </button>

                <div className="flex items-center gap-2">
                  {currentIdx < activeDeck.questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setHintExpanded(false);
                        setCurrentIdx((i) => Math.min(activeDeck.questions.length - 1, i + 1));
                      }}
                      className="h-11 px-5 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[13px] font-semibold flex items-center gap-1.5 shadow-sm active:scale-[0.98] transition-all whitespace-nowrap"
                    >
                      <span>Simpan &amp; Lanjut</span>
                      <Icon name="arrow_forward" className="text-[18px]" />
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={handleFinishQuiz}
                    className={`h-11 px-4 rounded-xl text-[13px] font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                      currentIdx === activeDeck.questions.length - 1
                        ? 'bg-tertiary-container text-on-tertiary shadow-sm'
                        : 'bg-surface-container-high text-primary hover:bg-primary-fixed'
                    }`}
                  >
                    <Icon name="task_alt" className="text-[18px]" />
                    <span>Selesaikan Kuis</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Matriks Soal Cepat */}
          <section className="flex flex-col gap-3 lg:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-on-surface">Navigasi Nomor Soal</h2>
              <div className="flex items-center gap-3 text-[11px] text-on-surface-variant tabular-nums">
                <span>{answeredCount} Selesai</span>
                <span>·</span>
                <span>{doubtCount} Ragu</span>
                <span>·</span>
                <span>{remainingCount} Belum</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-surface-container-lowest shadow-sm border border-outline-variant/25">
              <div className="grid grid-cols-5 gap-2">
                {activeDeck.questions.map((item, idx) => {
                  const isActive = idx === currentIdx;
                  const isAnswered = hasQuizAnswer(item, answers[item.id]);
                  const isDoubt = Boolean(flaggedDoubt[item.id]);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setHintExpanded(false);
                        setCurrentIdx(idx);
                      }}
                      className={`h-10 rounded-lg font-mono text-[12px] font-semibold flex items-center justify-center gap-0.5 transition-colors tabular-nums ${
                        isActive
                          ? 'bg-primary-container text-on-primary shadow-xs font-bold'
                          : isDoubt
                            ? 'bg-surface-container-highest text-on-surface'
                            : isAnswered
                              ? 'bg-surface-container-high text-primary'
                              : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                      }`}
                    >
                      <span>{String(idx + 1).padStart(2, '0')}</span>
                      {!isActive && isDoubt && <Icon name="bookmark" className="text-[13px] text-primary" />}
                      {!isActive && !isDoubt && isAnswered && <Icon name="check" className="text-[13px]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
        )}

        {quizMode === 'test' && (
          <aside className="hidden flex-col gap-4 lg:col-span-4 lg:flex">
            <section className="rounded-2xl border border-outline-variant/25 bg-surface-container-lowest p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-[15px] font-semibold text-on-surface">Daftar Soal</h2>
                <span className="text-[11px] tabular-nums text-on-surface-variant">
                  {answeredCount}/{activeDeck.questions.length} terjawab
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {activeDeck.questions.map((question, index) => {
                  const isActive = index === currentIdx;
                  const isAnswered = hasQuizAnswer(question, answers[question.id]);
                  const isDoubt = Boolean(flaggedDoubt[question.id]);
                  return (
                    <button
                      key={question.id}
                      type="button"
                      aria-label={`Soal ${index + 1}${isAnswered ? ', terjawab' : ', belum dijawab'}${isDoubt ? ', ditandai ragu' : ''}`}
                      aria-current={isActive ? 'step' : undefined}
                      onClick={() => {
                        setHintExpanded(false);
                        setCurrentIdx(index);
                      }}
                      className={`relative h-10 rounded-lg font-mono text-[12px] font-semibold tabular-nums ${
                        isActive
                          ? 'bg-primary-container text-on-primary shadow-xs'
                          : isDoubt
                            ? 'bg-secondary-fixed text-on-secondary-fixed'
                            : isAnswered
                              ? 'bg-surface-container-high text-primary'
                              : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                      }`}
                    >
                      {index + 1}
                      {isDoubt && (
                        <Icon name="bookmark" className="absolute -right-1 -top-1 text-[12px] text-primary" />
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-on-surface-variant">
                <span>Terjawab</span>
                <span>Belum dijawab</span>
                <span>Ragu</span>
              </div>
            </section>
          </aside>
        )}

        {/* Right Column: AI Doc-to-Quiz + Bank Latihan Rekomendasi */}
        {quizMode === 'builder' && (
        <div className="flex flex-col gap-6">
          {/* AI Document to Quiz Converter */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Icon name="auto_awesome" className="text-primary-container text-[20px]" />
                <h2 className="text-[16px] font-semibold text-on-surface">AI Doc-to-Quiz Engine</h2>
              </div>
              <span className="text-[11px] font-semibold text-on-surface-variant">FreeLLMAPI</span>
            </div>

            <div className="p-5 rounded-2xl bg-surface-container-lowest shadow-sm border border-outline-variant/25 flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-[15px] font-semibold text-on-surface">Unggah Materi Belajar</span>
                <p className="text-[12px] text-on-surface-variant leading-relaxed">
                  Sintesis otomatis catatan kuliah, PDF, atau topik belajar menjadi kuis interaktif berbobot ujian.
                </p>
              </div>

              {uploadedFile && !readingFile ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-3 shadow-sm"
                >
                  <div className={`relative flex h-14 w-12 shrink-0 items-center justify-center rounded-lg ${
                    uploadedFile.mimeType === 'application/pdf' || uploadedFile.name.toLowerCase().endsWith('.pdf')
                      ? 'bg-error-container text-error'
                      : uploadedFile.mimeType?.startsWith('image/')
                        ? 'bg-secondary-container text-secondary'
                        : 'bg-primary-fixed text-primary'
                  }`}>
                    <Icon
                      name={
                        uploadedFile.mimeType === 'application/pdf' || uploadedFile.name.toLowerCase().endsWith('.pdf')
                          ? 'picture_as_pdf'
                          : uploadedFile.mimeType?.startsWith('image/')
                            ? 'image'
                            : 'description'
                      }
                      className="text-[28px]"
                    />
                    <span className="absolute -bottom-1 rounded bg-surface-container-lowest px-1 text-[8px] font-bold uppercase">
                      {uploadedFile.name.split('.').pop() || 'file'}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-on-surface" title={uploadedFile.name}>
                      {uploadedFile.name}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-tertiary">
                      <Icon name="check_circle" filled className="text-[14px]" />
                      <span>{formatFileSize(uploadedFile.size)} · Siap dikirim ke AI</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={clearUploadedFile}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-low"
                    aria-label="Hapus file terpilih"
                    title="Hapus file"
                  >
                    <Icon name="close" className="text-[20px]" />
                  </button>
                </div>
              ) : (
                <label
                  htmlFor="quiz-material-file"
                  className="flex min-h-32 flex-col items-center justify-center rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-5 text-center transition-colors hover:bg-surface-container"
                >
                  <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-surface-container-lowest text-primary shadow-xs">
                    <Icon
                      name={readingFile ? 'progress_activity' : 'upload_file'}
                      className={`text-[24px] ${readingFile ? 'animate-spin' : ''}`}
                    />
                  </div>
                  <span className="text-[13px] font-semibold text-on-surface">
                    {readingFile ? 'Sedang menyiapkan file...' : 'Pilih PDF atau dokumen belajar'}
                  </span>
                  <span className="mt-1 text-[11px] text-on-surface-variant">
                    {readingFile ? 'Mohon tunggu sebentar' : 'PDF, TXT, MD, JPG, PNG, atau WEBP · Maks. 5 MB'}
                  </span>
                </label>
              )}

              {uploadedFile && (
                <label
                  htmlFor="quiz-material-file"
                  className="self-start cursor-pointer text-[12px] font-semibold text-primary hover:underline"
                >
                  Ganti file
                </label>
              )}

              <input
                id="quiz-material-file"
                type="file"
                accept=".pdf,.txt,.md,image/jpeg,image/png,image/webp"
                onChange={handleFilePick}
                className="sr-only"
              />

              {fileError && (
                <p role="alert" className="rounded-lg bg-error-container/40 px-3 py-2 text-[12px] text-on-error-container">
                  {fileError}
                </p>
              )}

              <div className="flex flex-col gap-2">
                <input
                  type="text"
                  value={docTopic}
                  onChange={(e) => setDocTopic(e.target.value)}
                  placeholder="Topik cepat (misal: Termodinamika / Integral)"
                  className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
                />
                <textarea
                  rows={2}
                  value={docNotes}
                  onChange={(e) => setDocNotes(e.target.value)}
                  placeholder="Atau tempel ringkasan materi di sini (opsional)..."
                  className="w-full rounded-xl bg-surface-container-low px-3.5 py-2 text-[12px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
                />
              </div>

              <div className="flex flex-col gap-2.5 rounded-xl bg-surface-container-low p-3">
                <label htmlFor="quiz-question-count" className="text-[12px] font-semibold text-on-surface">
                  Jumlah soal
                </label>
                <input
                  id="quiz-question-count"
                  type="number"
                  min="1"
                  step="1"
                  value={requestedQuestionCount}
                  onChange={(event) => setRequestedQuestionCount(event.target.value)}
                  disabled={generatingQuiz}
                  className="w-full rounded-lg bg-surface-container-lowest px-3 py-2.5 text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container disabled:opacity-60"
                />
                <p className="text-[11px] leading-relaxed text-on-surface-variant">
                  Soal dibuat dalam batch 10. Tidak ada batas jumlah tetap di aplikasi; jumlah besar membutuhkan lebih banyak waktu dan kuota AI.
                </p>

                <fieldset disabled={generatingQuiz} className="flex flex-col gap-2">
                  <legend className="text-[12px] font-semibold text-on-surface">Tipe soal yang diinginkan</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {quizQuestionTypes.map((questionType) => {
                      const selected = selectedQuestionTypes.includes(questionType);
                      return (
                        <button
                          key={questionType}
                          type="button"
                          aria-pressed={selected}
                          onClick={() =>
                            setSelectedQuestionTypes((previous) =>
                              selected
                                ? previous.filter((type) => type !== questionType)
                                : [...previous, questionType],
                            )
                          }
                          className={`rounded-lg border px-2.5 py-2 text-left text-[11px] font-medium transition-colors ${
                            selected
                              ? 'border-primary-container bg-primary-container/10 text-primary'
                              : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant'
                          }`}
                        >
                          {quizQuestionTypeLabels[questionType]}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              </div>

              {genError && (
                <p className="text-[12px] text-error bg-error-container/30 px-3 py-2 rounded-lg">{genError}</p>
              )}

              {generatingQuiz && (
                <div className="flex items-center justify-between gap-3 rounded-lg bg-primary-container/10 px-3 py-2 text-[12px] text-on-surface">
                  <span>
                    {generationStatus || `Menyusun soal ${generationProgress} dari ${requestedQuestionCount}...`}
                  </span>
                  <button
                    type="button"
                    onClick={() => generationAbortRef.current?.abort()}
                    className="shrink-0 font-semibold text-error hover:underline"
                  >
                    Hentikan
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={generatingQuiz || readingFile}
                onClick={handleGenerateAiQuiz}
                className="w-full h-11 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[13px] font-semibold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all disabled:opacity-60"
              >
                <Icon
                  name={generatingQuiz ? 'progress_activity' : 'bolt'}
                  className={`text-[18px] ${generatingQuiz ? 'animate-spin' : ''}`}
                />
                <span>
                  {generatingQuiz ? 'Menyusun Soal dengan AI...' : 'Konversi Jadi Soal Kuis Otomatis'}
                </span>
              </button>
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex items-center gap-1.5">
              <Icon name="edit_note" className="text-primary-container text-[20px]" />
              <h2 className="text-[16px] font-semibold text-on-surface">Susun Kuis Manual</h2>
            </div>
            <div className="flex flex-col gap-3 rounded-2xl border border-outline-variant/25 bg-surface-container-lowest p-4 shadow-sm">
              <input
                type="text"
                value={manualDeckTitle}
                onChange={(event) => setManualDeckTitle(event.target.value)}
                placeholder="Judul kuis (opsional)"
                aria-label="Judul kuis manual"
                className="w-full rounded-lg bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
              />
              <input
                type="text"
                value={manualTopic}
                onChange={(event) => setManualTopic(event.target.value)}
                placeholder="Topik"
                aria-label="Topik soal manual"
                className="w-full rounded-lg bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
              />
              <select
                value={manualQuestionType}
                onChange={(event) => {
                  if (isQuizQuestionType(event.target.value)) setManualQuestionType(event.target.value);
                  setManualError(null);
                }}
                aria-label="Tipe soal manual"
                className="w-full rounded-lg bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
              >
                {quizQuestionTypes.map((type) => (
                  <option key={type} value={type}>{quizQuestionTypeLabels[type]}</option>
                ))}
              </select>
              <textarea
                rows={3}
                value={manualPrompt}
                onChange={(event) => setManualPrompt(event.target.value)}
                placeholder="Tulis pertanyaan..."
                aria-label="Pertanyaan manual"
                className="w-full resize-y rounded-lg bg-surface-container-low px-3 py-2.5 text-[13px] leading-relaxed text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
              />
              <input
                type="text"
                value={manualFormula}
                onChange={(event) => setManualFormula(event.target.value)}
                placeholder="Rumus / persamaan (opsional)"
                aria-label="Rumus soal manual"
                className="w-full rounded-lg bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
              />

              {(manualQuestionType === 'multiple-choice' || manualQuestionType === 'multiple-select') && (
                <>
                  <textarea
                    rows={4}
                    value={manualOptions}
                    onChange={(event) => setManualOptions(event.target.value)}
                    aria-label="Daftar opsi, satu per baris"
                    placeholder="Satu opsi per baris"
                    className="w-full resize-y rounded-lg bg-surface-container-low px-3 py-2.5 text-[13px] leading-relaxed text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
                  />
                  <input
                    type="text"
                    value={manualCorrectAnswer}
                    onChange={(event) => setManualCorrectAnswer(event.target.value)}
                    aria-label="Indeks kunci jawaban"
                    placeholder={manualQuestionType === 'multiple-choice' ? 'Indeks kunci: 0' : 'Indeks kunci, pisahkan koma: 0,2'}
                    className="w-full rounded-lg bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
                  />
                  <p className="text-[11px] text-on-surface-variant">
                    Indeks opsi dimulai dari 0 (opsi pertama).
                  </p>
                </>
              )}

              {manualQuestionType === 'matching' && (
                <>
                  <textarea
                    rows={3}
                    value={manualMatchingItems}
                    onChange={(event) => setManualMatchingItems(event.target.value)}
                    aria-label="Daftar item menjodohkan"
                    placeholder="Kolom kiri: satu item per baris"
                    className="w-full resize-y rounded-lg bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
                  />
                  <textarea
                    rows={3}
                    value={manualMatchingOptions}
                    onChange={(event) => setManualMatchingOptions(event.target.value)}
                    aria-label="Daftar pasangan menjodohkan"
                    placeholder="Kolom kanan: satu pasangan per baris"
                    className="w-full resize-y rounded-lg bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
                  />
                  <input
                    type="text"
                    value={manualCorrectMatches}
                    onChange={(event) => setManualCorrectMatches(event.target.value)}
                    aria-label="Indeks pasangan yang benar"
                    placeholder="Indeks pasangan tiap item: 1,0 (dimulai dari 0)"
                    className="w-full rounded-lg bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
                  />
                </>
              )}

              {manualQuestionType === 'short-answer' && (
                <input
                  type="text"
                  value={manualAcceptedAnswers}
                  onChange={(event) => setManualAcceptedAnswers(event.target.value)}
                  aria-label="Jawaban isian yang diterima"
                  placeholder="Jawaban diterima (pisahkan dengan |)"
                  className="w-full rounded-lg bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
                />
              )}

              {manualQuestionType === 'true-false' && (
                <select
                  value={manualCorrectAnswer === '1' ? '1' : '0'}
                  onChange={(event) => setManualCorrectAnswer(event.target.value)}
                  aria-label="Kunci benar atau salah"
                  className="w-full rounded-lg bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface"
                >
                  <option value="1">Kunci: Benar</option>
                  <option value="0">Kunci: Salah</option>
                </select>
              )}

              {manualQuestionType === 'true-false-complex' && (
                <>
                  <textarea
                    rows={4}
                    value={manualStatements}
                    onChange={(event) => setManualStatements(event.target.value)}
                    aria-label="Pernyataan benar salah kompleks"
                    placeholder="Satu pernyataan per baris"
                    className="w-full resize-y rounded-lg bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
                  />
                  <textarea
                    rows={3}
                    value={manualStatementAnswers}
                    onChange={(event) => setManualStatementAnswers(event.target.value)}
                    aria-label="Kunci tiap pernyataan"
                    placeholder={'Kunci tiap baris: benar atau salah\nbenar\nsalah'}
                    className="w-full resize-y rounded-lg bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
                  />
                </>
              )}

              <textarea
                rows={2}
                value={manualExplanation}
                onChange={(event) => setManualExplanation(event.target.value)}
                placeholder="Pembahasan (opsional, ditampilkan setelah tes dikumpulkan)"
                aria-label="Pembahasan soal manual"
                className="w-full resize-y rounded-lg bg-surface-container-low px-3 py-2.5 text-[13px] leading-relaxed text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
              />
              {manualError && (
                <p role="alert" className="rounded-lg bg-error-container/40 px-3 py-2 text-[12px] text-on-error-container">
                  {manualError}
                </p>
              )}
              <button
                type="button"
                onClick={handleAddManualQuestion}
                className="w-full rounded-lg bg-surface-container-high px-3 py-2.5 text-[13px] font-semibold text-primary hover:bg-primary-fixed"
              >
                Tambahkan Soal ke Draf ({manualDraftQuestions.length})
              </button>

              {manualDraftQuestions.length > 0 && (
                <div className="flex flex-col gap-2 border-t border-outline-variant/30 pt-3">
                  {manualDraftQuestions.map((question, index) => (
                    <div key={question.id} className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="min-w-0 flex-1 truncate text-on-surface">
                        {index + 1}. {question.prompt}
                      </span>
                      <button
                        type="button"
                        aria-label={`Hapus soal ${index + 1}`}
                        onClick={() =>
                          setManualDraftQuestions((previous) =>
                            previous
                              .filter((_, questionIndex) => questionIndex !== index)
                              .map((item, questionIndex) => ({ ...item, id: questionIndex + 1 })),
                          )
                        }
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-error hover:bg-error-container/40"
                      >
                        <Icon name="delete" className="text-[18px]" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={handleSaveManualDeck}
                    className="mt-1 w-full rounded-lg bg-primary-container px-3 py-2.5 text-[13px] font-semibold text-on-primary hover:bg-primary"
                  >
                    Simpan Kuis ({manualDraftQuestions.length} soal)
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Bank Latihan Soal Tersedia */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-on-surface">Bank Latihan Rekomendasi</h2>
              <button
                type="button"
                onClick={() => setShowAllBanks((v) => !v)}
                className="text-[12px] font-semibold text-primary flex items-center gap-0.5 hover:underline"
              >
                <span>{showAllBanks ? 'Ringkas' : 'Lihat Semua'}</span>
                <Icon name="arrow_forward" className="text-[14px]" />
              </button>
            </div>

            <div className="flex flex-col gap-2.5">
              {visibleDecks.map((deck) => (
                <div
                  key={deck.id}
                  className="p-4 rounded-2xl bg-surface-container-lowest shadow-xs border border-outline-variant/25 flex items-center justify-between gap-3 hover:bg-surface-container-low transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-surface-container-low flex items-center justify-center text-primary-container shrink-0">
                      <Icon
                        name={deck.id.includes('matematika') ? 'functions' : 'science'}
                        className="text-[22px]"
                      />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[14px] font-semibold text-on-surface truncate">
                        {deck.title.split(':')[0]}
                      </span>
                      <span className="text-[12px] text-on-surface-variant truncate">
                        {deck.title.split(':')[1] || deck.categoryLabel}
                      </span>
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-on-surface-variant">
                        <span className="text-primary font-semibold">                        {deck.subjectId ? `${deck.questions.length} Soal` : `${deck.questions.length} Soal · Riwayat Saja`}</span>
                        <span>·</span>
                        <span>Est. {deck.durationMinutes} mnt</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Mulai ${deck.title}`}
                    onClick={() => {
                      onSelectDeck(deck);
                      setQuizMode('test');
                      onShowToast(`Memuat latihan: ${deck.title}`);
                    }}
                    className="w-10 h-10 rounded-xl bg-surface-container-low text-primary flex items-center justify-center shrink-0 hover:bg-primary-container hover:text-on-primary transition-colors"
                  >
                    <Icon name="play_arrow" className="text-[22px]" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
        )}
      </div>

      {/* Result Bottom Sheet Modal */}
      {showResultModal && activeResult && (
        <QuizResultModal
          result={activeResult}
          onClose={() => setShowResultModal(false)}
          onReviewAnswers={() => {
            setShowResultModal(false);
            setInReviewMode(true);
          }}
          onSaveToPortfolio={() => {
            let reportUpdated = Boolean(activeDeck.subjectId);
            if (!activeResult.savedToPortfolio) {
              const saved = { ...activeResult, savedToPortfolio: true };
              setActiveResult(saved);
              reportUpdated = onSaveQuizToPortfolio(saved);
            }
            setShowResultModal(false);
            if (reportUpdated) {
              onGoToNilai();
            } else {
              onShowToast('Hasil kuis tersimpan di riwayat; bank soal ini belum terhubung ke mata pelajaran.');
            }
          }}
          onBackToDashboard={() => {
            setShowResultModal(false);
            onGoToDashboard();
          }}
        />
      )}

      {/* History / Stats Modal */}
      {infoModal && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/40 backdrop-blur-sm p-4 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container-lowest rounded-2xl max-w-md w-full p-6 flex flex-col gap-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-on-surface">
                {infoModal === 'history' ? 'Riwayat Sesi Kuis' : 'Statistik Penguasaan Materi'}
              </h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setInfoModal(null)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
              >
                <Icon name="close" />
              </button>
            </div>

            {infoModal === 'history' ? (
              <div className="flex flex-col gap-2.5 max-h-64 overflow-y-auto">
                {completedHistory.length === 0 ? (
                  <p className="text-[13px] text-on-surface-variant py-4 text-center">
                    Belum ada kuis yang diselesaikan.
                  </p>
                ) : (
                  completedHistory.map((h, i) => (
                    <div key={i} className="p-3 rounded-xl bg-surface-container-low flex items-center justify-between">
                      <div>
                        <span className="text-[13px] font-semibold text-on-surface block">{h.deckTitle}</span>
                        <span className="text-[11px] text-on-surface-variant">
                          {h.correctCount}/{h.totalCount} Benar · {formatCompletedAt(h.completedAt)}
                        </span>
                      </div>
                      <span className="font-mono text-[16px] font-bold text-primary tabular-nums">{h.score}</span>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {masteryStats.length === 0 ? (
                  <p className="text-[13px] text-on-surface-variant text-center py-4">
                    Statistik tersedia setelah kuis pertama selesai.
                  </p>
                ) : masteryStats.map((s) => (
                  <div key={s.label} className="flex flex-col gap-1">
                    <div className="flex justify-between text-[13px]">
                      <span className="font-medium text-on-surface">{s.label}</span>
                      <span className="font-mono font-bold text-primary tabular-nums">{s.pct}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface-container-low overflow-hidden">
                      <div className="h-full bg-primary-container rounded-full" style={{ width: `${s.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
