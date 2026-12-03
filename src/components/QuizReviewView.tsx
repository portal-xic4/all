import React, { useState } from 'react';
import type { CompletedQuizResult, QuizDeck } from '../types';
import { Icon } from './Icon';
import { MathText } from './MathText';
import { usePersistentState } from '../utils/persistentState';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch } from '../utils/apiFetch';
import { formatCorrectQuizAnswer, formatQuizAnswer, isChoiceQuestion, isQuizAnswerCorrect } from '../utils/quiz';

interface QuizReviewViewProps {
  deck: QuizDeck;
  result: CompletedQuizResult;
  initialQuestionIndex?: number;
  onBackToResult: () => void;
  onShowToast: (msg: string) => void;
}

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

interface TutorMessage {
  role: 'user' | 'assistant';
  content: string;
}

export const QuizReviewView: React.FC<QuizReviewViewProps> = ({
  deck,
  result,
  initialQuestionIndex = 0,
  onBackToResult,
  onShowToast,
}) => {
  const safeInitIdx = initialQuestionIndex < deck.questions.length ? initialQuestionIndex : 0;
  const { user } = useAuth();
  const [currentIdx, setCurrentIdx] = useState(safeInitIdx);
  const [bookmarkedMap, setBookmarkedMap] = usePersistentState<Record<string, boolean>>(
    'focus-study-review-bookmarks-v1',
    {},
    user?.id,
  );
  const [tutorOpenByQuestion, setTutorOpenByQuestion] = useState<Record<number, boolean>>({});

  // AI Tutor Chat State
  const [tutorInput, setTutorInput] = useState('');
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorMessages, setTutorMessages] = useState<Record<number, TutorMessage[]>>({});

  const q = deck.questions[currentIdx];
  const questionKey = `${deck.id}:${q.id}`;
  const userAnswer = result.answers[q.id];
  const isCorrect = isQuizAnswerCorrect(q, userAnswer);
  const wasFlagged = Boolean(result.flaggedDoubt[q.id]);
  const isBookmarked = Boolean(bookmarkedMap[questionKey]);
  const tutorOpen = Boolean(tutorOpenByQuestion[currentIdx]);
  const activeMessages = tutorMessages[q.id] || [];

  const handleAskTutor = async (customPrompt?: string) => {
    const text = (customPrompt ?? tutorInput).trim();
    if (!text || tutorLoading) return;

    const nextHistory: TutorMessage[] = [...activeMessages, { role: 'user', content: text }];
    setTutorMessages((prev) => ({ ...prev, [q.id]: nextHistory }));
    if (!customPrompt) setTutorInput('');
    setTutorLoading(true);

    try {
      const resp = await apiFetch('/api/tutor/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionPrompt: q.prompt,
          formula: q.formula,
          userChoice: formatQuizAnswer(q, userAnswer),
          correctChoice: formatCorrectQuizAnswer(q),
          userMessage: text,
          history: activeMessages,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Gagal mendapatkan jawaban AI Tutor.');
      }
      setTutorMessages((prev) => ({
        ...prev,
        [q.id]: [...nextHistory, { role: 'assistant', content: data.reply }],
      }));
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Koneksi AI Tutor terputus.';
      setTutorMessages((prev) => ({
        ...prev,
        [q.id]: [...nextHistory, { role: 'assistant', content: `Catatan sistem: ${errMsg}` }],
      }));
    } finally {
      setTutorLoading(false);
    }
  };

  const setTutorOpen = (open: boolean) => {
    setTutorOpenByQuestion((prev) => ({ ...prev, [currentIdx]: open }));
  };

  const handleShareQuestion = async () => {
    if (!navigator.clipboard?.writeText) {
      onShowToast('Browser ini tidak mendukung penyalinan soal.');
      return;
    }
    try {
      await navigator.clipboard.writeText(`${q.prompt}\nRumus: ${q.formula || '-'}`);
      onShowToast('Soal & rumus disalin untuk diskusi');
    } catch {
      onShowToast('Soal tidak berhasil disalin. Periksa izin clipboard browser.');
    }
  };

  return (
    <div className="flex flex-col w-full gap-4 pb-6">
      {/* Top Navigation & Title Bar */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToResult}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-low text-on-surface hover:bg-surface-container transition-all active:scale-95 text-[13px] font-semibold"
          >
            <Icon name="arrow_back" className="text-[18px]" />
            <span>Skor Kuis</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Simpan Pembahasan"
              onClick={() => {
                setBookmarkedMap((prev) => ({ ...prev, [questionKey]: !isBookmarked }));
                onShowToast(!isBookmarked ? 'Pembahasan soal disimpan' : 'Hapus dari catatan soal');
              }}
              className="w-10 h-10 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center hover:bg-surface-container active:scale-95 transition-all"
            >
              <Icon name={isBookmarked ? 'bookmark' : 'bookmark_border'} filled={isBookmarked} className="text-[19px]" />
            </button>
            <button
              type="button"
              aria-label="Bagikan Soal"
              onClick={handleShareQuestion}
              className="w-10 h-10 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center hover:bg-surface-container active:scale-95 transition-all"
            >
              <Icon name="share" className="text-[19px]" />
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold mb-0.5">
            <span className="text-primary-container uppercase tracking-wider">Review Jawaban</span>
            <span aria-hidden="true">·</span>
            <span className="text-on-surface-variant">{q.topic}</span>
          </div>
          <h2 className="text-[20px] font-bold text-on-surface">
            Pembahasan Soal {String(currentIdx + 1).padStart(2, '0')}
          </h2>
          <p className="text-[13px] text-on-surface-variant">
            {deck.title} · {deck.questions.length} Butir Soal
          </p>
        </div>
      </div>

      {/* Horizontal Question Number Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {deck.questions.map((item, idx) => {
          const active = idx === currentIdx;
          const ans = result.answers[item.id];
          const right = isQuizAnswerCorrect(item, ans);
          const flagged = Boolean(result.flaggedDoubt[item.id]);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setCurrentIdx(idx)}
              className={`relative flex flex-col items-center justify-center min-w-[44px] h-12 rounded-xl shrink-0 transition-all active:scale-95 ${
                active
                  ? 'bg-primary text-on-primary shadow-md'
                  : 'bg-surface-container-lowest text-on-surface-variant shadow-xs border border-outline-variant/20'
              }`}
            >
              <span className={`font-mono text-[12px] tabular-nums ${active ? 'font-bold text-on-primary' : ''}`}>
                {String(idx + 1).padStart(2, '0')}
              </span>
              <Icon
                name={right ? 'check' : 'close'}
                className={`text-[14px] ${
                  active ? (right ? 'text-tertiary-fixed' : 'text-error-container') : right ? 'text-tertiary-container' : 'text-error'
                }`}
              />
              {flagged && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-secondary-container ring-2 ring-surface" />
              )}
            </button>
          );
        })}
      </div>

      {/* Performance Verdict Banner */}
      <div className="rounded-2xl bg-surface-container-lowest p-4 shadow-sm border border-outline-variant/25 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                isCorrect ? 'bg-tertiary-fixed/35 text-tertiary' : 'bg-error-container/50 text-error'
              }`}
            >
              <Icon name={isCorrect ? 'task_alt' : 'error'} filled className="text-[22px]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[16px] font-semibold text-on-surface">
                  {isCorrect ? 'Jawaban Tepat' : 'Perlu Evaluasi'}
                </h3>
                {wasFlagged && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-secondary-fixed text-on-secondary-fixed">
                    Sempat Ragu
                  </span>
                )}
              </div>
              <p className="text-[12px] text-on-surface-variant">
                {isCorrect
                  ? 'Jawaban akhir kamu cocok dengan kunci resmi'
                  : (
                    <MathText
                      text={`Jawaban kamu: ${formatQuizAnswer(q, userAnswer)} · Kunci: ${formatCorrectQuizAnswer(q)}`}
                      className="break-words"
                    />
                  )}
              </p>
            </div>
          </div>

          <div className="text-right shrink-0 tabular-nums">
            <span className={`text-[16px] font-bold ${isCorrect ? 'text-tertiary-container' : 'text-error'}`}>
              {isCorrect ? `+${(100 / result.totalCount).toFixed(1)}` : '0.0'}
            </span>
            <span className="block text-[11px] text-on-surface-variant">
              {isCorrect ? 'Skor Penuh' : 'Skor Soal'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-surface-container-low text-on-surface-variant font-mono text-[11px]">
          <span className="flex items-center gap-1">
            <Icon name="timer" className="text-[15px] text-primary-container" />
            Durasi total: {formatDuration(result.durationSeconds)}
          </span>
          <span className="flex items-center gap-1">
            <Icon name="psychology" className="text-[15px] text-primary-container" />
            Tingkat: {q.difficulty}
          </span>
          <span className="flex items-center gap-1">
            <Icon name="pie_chart" className="text-[15px] text-tertiary-container" />
            {q.globalAccuracy !== undefined ? `Akurasi Global: ${q.globalAccuracy}%` : 'Akurasi global belum tersedia'}
          </span>
        </div>
      </div>

      {/* Question Statement & Formula Snapshot */}
      <div className="rounded-2xl bg-surface-container-lowest p-5 shadow-sm border border-outline-variant/25 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="uppercase tracking-wide text-primary-container font-semibold">Butir Ujian</span>
          <span className="text-on-surface-variant">Topik: {q.topic}</span>
        </div>
        <MathText
          text={q.prompt}
          className="text-[15px] text-on-surface leading-relaxed break-words whitespace-pre-wrap"
        />

        <div className="rounded-xl bg-surface-container-low p-3 flex items-start gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-primary-container/10 text-primary-container flex items-center justify-center shrink-0 mt-0.5">
            <Icon name="functions" className="text-[17px]" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[11px] text-on-surface-variant font-medium">Prinsip &amp; Persamaan Kunci</span>
            <MathText
              text={q.formula}
              className="mt-0.5 font-mono text-[13px] text-on-surface font-semibold tracking-wide break-words"
            />
          </div>
        </div>
      </div>

      {/* Answer Breakdown Section */}
      {isChoiceQuestion(q) ? (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between px-1">
            <h4 className="text-[13px] font-semibold text-on-surface">Analisis Opsi Jawaban</h4>
            <MathText
              text={`Jawaban Anda: ${formatQuizAnswer(q, userAnswer)}`}
              className="text-[12px] text-on-surface-variant"
            />
          </div>

          {q.options.map((opt, idx) => {
            const correctIndices = q.type === 'multiple-select' ? q.correctIndices : [q.correctIndex];
            const isKey = correctIndices.includes(idx);
            const userSelectedIndices =
              typeof userAnswer === 'number'
                ? [userAnswer]
                : typeof userAnswer === 'object' &&
                    userAnswer !== null &&
                    'kind' in userAnswer &&
                    userAnswer.kind === 'multiple-select'
                  ? userAnswer.selectedIndices
                  : [];
            const isUserPicked = userSelectedIndices.includes(idx);

            return (
              <div
                key={opt.label}
                className={`rounded-2xl p-3.5 shadow-xs flex flex-col gap-1.5 border ${
                  isKey
                    ? 'bg-tertiary-fixed/20 border-tertiary-container/30'
                    : isUserPicked
                      ? 'bg-error-container/20 border-error/30'
                      : 'bg-surface-container-lowest border-outline-variant/20 opacity-95'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-[12px] font-bold shrink-0 ${
                        isKey
                          ? 'bg-tertiary text-on-tertiary'
                          : isUserPicked
                            ? 'bg-error text-on-error'
                            : 'bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      {opt.label}
                    </span>
                    <MathText
                      text={opt.text}
                      className={`text-[14px] text-on-surface break-words whitespace-pre-wrap ${isKey ? 'font-semibold' : ''}`}
                    />
                  </div>

                  {isKey ? (
                    <span className="inline-flex items-center gap-1 bg-tertiary-container text-on-tertiary px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0">
                      <Icon name="check" className="text-[14px]" />
                      Kunci Resmi
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold text-error bg-error-container/40 px-2 py-0.5 rounded-md shrink-0">
                      {isUserPicked ? 'Pilihan Anda (Keliru)' : 'Keliru'}
                    </span>
                  )}
                </div>

                {isUserPicked && isKey && (
                  <div className="pl-9 inline-flex items-center gap-1.5 text-tertiary text-[12px] font-semibold">
                    <Icon name="check_circle" filled className="text-[15px]" />
                    <span>Pilihan Kamu · Tepat dan Tervalidasi</span>
                  </div>
                )}

                <MathText
                  text={opt.distractorNote}
                  className="pl-9 text-[12px] text-on-surface-variant leading-relaxed break-words whitespace-pre-wrap"
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl bg-surface-container-lowest p-4 shadow-sm border border-outline-variant/25">
          <h4 className="mb-3 text-[13px] font-semibold text-on-surface">Analisis Jawaban</h4>
          <MathText
            text={`Jawaban Anda: ${formatQuizAnswer(q, userAnswer)}`}
            className="mb-2 block text-[13px] leading-relaxed text-on-surface break-words whitespace-pre-wrap"
          />
          <MathText
            text={`Kunci jawaban: ${formatCorrectQuizAnswer(q)}`}
            className="block text-[13px] leading-relaxed text-on-surface break-words whitespace-pre-wrap"
          />
        </div>
      )}
      {result.questionReasons?.[q.id]?.trim() && (
        <div className="rounded-xl bg-surface-container-low p-3.5">
          <h4 className="mb-1 text-[12px] font-semibold text-on-surface">Alasan yang kamu simpan</h4>
          <p className="whitespace-pre-wrap break-words text-[12px] leading-relaxed text-on-surface-variant">
            {result.questionReasons[q.id]}
          </p>
        </div>
      )}

      {/* Detailed AI Step-by-Step Breakdown Card */}
      <div className="rounded-2xl bg-surface-container-lowest p-5 shadow-sm border border-outline-variant/25 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-primary-container text-on-primary flex items-center justify-center shrink-0">
              <Icon name="auto_awesome" className="text-[16px]" />
            </div>
            <h4 className="text-[15px] font-semibold text-on-surface">Pembahasan Komprehensif AI</h4>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-primary-fixed text-on-primary-fixed">
            Metode Efisien
          </span>
        </div>

        <div className="flex flex-col gap-3">
          {q.steps.map((step, idx) => (
            <div key={step.title} className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-surface-container-high text-primary flex items-center justify-center font-mono text-[12px] font-semibold shrink-0 mt-0.5">
                {idx + 1}
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-[13px] font-semibold text-on-surface">{step.title}</span>
                <MathText
                  text={step.detail}
                  className="mt-0.5 text-[12px] text-on-surface-variant leading-relaxed break-words whitespace-pre-wrap"
                />
                {step.formula && (
                  <div className="rounded-lg bg-surface-container-low p-2.5 mt-1.5 font-mono text-[12px] text-primary-container font-semibold">
                    <MathText text={step.formula} className="break-words" />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* AI Insight & Doubt Analysis */}
        <div className="rounded-xl bg-surface-container-low p-3.5 flex flex-col gap-2">
          <div className="flex items-center gap-1.5 text-on-surface">
            <Icon name="lightbulb" className="text-[18px] text-secondary" />
            <span className="text-[13px] font-semibold">
              {wasFlagged ? 'Catatan untuk Soal yang Ditandai Ragu' : 'Catatan Analisis Konsep'}
            </span>
          </div>
          {!wasFlagged && !q.doubtReason && (
            <p className="text-[12px] text-on-surface-variant leading-relaxed">
              Bandingkan pilihanmu dengan pembahasan di atas, lalu coba jelaskan kembali konsepnya dengan kata-katamu sendiri.
            </p>
          )}
          {q.doubtReason && <p className="text-[12px] text-on-surface-variant leading-relaxed">{q.doubtReason}</p>}
          {q.quickTrick && (
            <div className="p-2.5 rounded-lg bg-surface-container-lowest text-[12px] text-on-surface leading-relaxed">
              <strong className="text-primary-container">Trik Cepat SAT:</strong> {q.quickTrick}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Ask AI Tutor Card */}
      <div className="rounded-2xl bg-primary-container text-on-primary p-5 shadow-sm flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col">
            <span className="text-[16px] font-bold text-on-primary">Masih ada keraguan?</span>
            <p className="text-[12px] text-on-primary-container mt-0.5 leading-relaxed">
              Diskusikan konsep {q.topic} atau tanyakan variasi soal ini langsung dengan AI Tutor.
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center shrink-0 text-on-primary">
            <Icon name="smart_toy" className="text-[20px]" />
          </div>
        </div>

        {!tutorOpen ? (
          <button
            type="button"
            onClick={() => setTutorOpen(true)}
            className="w-full py-2.5 px-4 rounded-xl bg-surface-container-lowest text-primary text-[13px] font-bold flex items-center justify-center gap-2 hover:bg-surface-container active:scale-[0.99] transition-all"
          >
            <Icon name="chat" className="text-[18px]" />
            <span>Tanya AI Tutor Soal Ini</span>
          </button>
        ) : (
          <div className="bg-surface-container-lowest text-on-surface rounded-xl p-3.5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold text-primary">AI Tutor Diskusi Soal #{String(currentIdx + 1).padStart(2, '0')}</span>
              <button
                type="button"
                onClick={() => setTutorOpen(false)}
                className="text-[11px] text-on-surface-variant hover:text-on-surface"
              >
                Tutup
              </button>
            </div>

            {activeMessages.length === 0 && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleAskTutor('Jelaskan kembali dengan analogi sederhana mengapa jawabannya demikian.')}
                  className="text-[11px] bg-surface-container-low hover:bg-surface-container text-primary font-medium px-2.5 py-1.5 rounded-lg"
                >
                  Minta analogi sederhana
                </button>
                <button
                  type="button"
                  onClick={() => handleAskTutor('Berikan 1 contoh soal variasi lain dengan angka berbeda.')}
                  className="text-[11px] bg-surface-container-low hover:bg-surface-container text-primary font-medium px-2.5 py-1.5 rounded-lg"
                >
                  Buat contoh soal variasi
                </button>
              </div>
            )}

            {activeMessages.length > 0 && (
              <div className="flex flex-col gap-2 max-h-56 overflow-y-auto pr-1">
                {activeMessages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-xl text-[12px] leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-primary-fixed/60 text-on-primary-fixed self-end max-w-[88%]'
                        : 'bg-surface-container-low text-on-surface self-start max-w-[95%]'
                    }`}
                  >
                    {m.content}
                  </div>
                ))}
                {tutorLoading && (
                  <div className="text-[12px] text-on-surface-variant flex items-center gap-1.5 px-2">
                    <Icon name="progress_activity" className="text-[15px] animate-spin text-primary" />
                    <span>AI Tutor sedang menyusun penjelasan...</span>
                  </div>
                )}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskTutor();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={tutorInput}
                onChange={(e) => setTutorInput(e.target.value)}
                placeholder="Ketik pertanyaanmu tentang soal ini..."
                className="flex-1 bg-surface-container-low rounded-lg px-3 py-2 text-[12px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
              />
              <button
                type="submit"
                disabled={tutorLoading || !tutorInput.trim()}
                className="px-3.5 py-2 rounded-lg bg-primary text-on-primary text-[12px] font-semibold disabled:opacity-50"
              >
                Kirim
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Bottom Directional Controls */}
      <div className="flex flex-col gap-2.5">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={currentIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            className="flex items-center justify-center gap-1.5 py-3 px-3 rounded-xl bg-surface-container-lowest text-on-surface shadow-xs border border-outline-variant/25 disabled:opacity-40 active:scale-95 transition-all"
          >
            <Icon name="chevron_left" className="text-[18px]" />
            <div className="flex flex-col text-left">
              <span className="text-[10px] text-on-surface-variant leading-none">Kembali</span>
              <span className="text-[13px] font-semibold leading-tight">
                {currentIdx > 0 ? `Soal ${String(currentIdx).padStart(2, '0')}` : 'Awal'}
              </span>
            </div>
          </button>

          <button
            type="button"
            disabled={currentIdx === deck.questions.length - 1}
            onClick={() => setCurrentIdx((i) => Math.min(deck.questions.length - 1, i + 1))}
            className="flex items-center justify-center gap-1.5 py-3 px-3 rounded-xl bg-primary text-on-primary shadow-sm disabled:opacity-40 active:scale-95 transition-all"
          >
            <div className="flex flex-col text-right">
              <span className="text-[10px] text-on-primary-container leading-none">Lanjut</span>
              <span className="text-[13px] font-semibold leading-tight">
                {currentIdx < deck.questions.length - 1
                  ? `Soal ${String(currentIdx + 2).padStart(2, '0')}`
                  : 'Akhir'}
              </span>
            </div>
            <Icon name="chevron_right" className="text-[18px]" />
          </button>
        </div>

        <button
          type="button"
          onClick={onBackToResult}
          className="w-full py-2.5 rounded-lg text-on-surface-variant text-[12px] font-semibold hover:text-on-surface transition-colors flex items-center justify-center gap-1.5"
        >
          <Icon name="grid_view" className="text-[16px]" />
          <span>Kembali ke Lembar Ringkasan Jawaban</span>
        </button>
      </div>
    </div>
  );
};
