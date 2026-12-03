import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { Icon } from './components/Icon';
import {
  EXTRA_SUBJECT_GRADES,
  FOCUS_TRACKS,
  INITIAL_EXAMS,
  INITIAL_SEMESTER_GRADES,
  INITIAL_STUDY_TASKS,
  INITIAL_SUBJECT_GRADES,
  PHYSICS_QUIZ_DECK,
  RECOMMENDED_DECKS,
  REFLECTION_QUOTES,
} from './data/initialData';
import type {
  CompletedQuizResult,
  ExamItem,
  QuizDeck,
  SemesterGrade,
  StudyMaterial,
  SubjectComponent,
  StudyTask,
  SubjectGrade,
  TabId,
  WeeklyScheduleRow,
} from './types';
import { lofiAudio } from './utils/audioPlayer';
import { dateFromInputValue, getCountdownLabel, toDateInputValue } from './utils/date';
import { enableExamAlarmPush, syncExamAlarmSchedule } from './utils/examAlarmPush';
import { getExamStartTimestamp } from './utils/examScheduleTime';
import { usePersistentState } from './utils/persistentState';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { flushUserAppState, initializeUserAppState } from './utils/userAppState';
import { getSubjectComponentAverage, MAX_GRADE_COMPONENTS } from './utils/gradeSpreadsheet';
import type { User } from '@supabase/supabase-js';

const DashboardTab = lazy(() =>
  import('./components/DashboardTab').then((module) => ({ default: module.DashboardTab })),
);
const MateriTab = lazy(() =>
  import('./components/MateriTab').then((module) => ({ default: module.MateriTab })),
);
const JadwalTab = lazy(() =>
  import('./components/JadwalTab').then((module) => ({ default: module.JadwalTab })),
);
const MusikTab = lazy(() =>
  import('./components/MusikTab').then((module) => ({ default: module.MusikTab })),
);
const NilaiTab = lazy(() =>
  import('./components/NilaiTab').then((module) => ({ default: module.NilaiTab })),
);
const QuizTab = lazy(() =>
  import('./components/QuizTab').then((module) => ({ default: module.QuizTab })),
);

const TAB_ITEMS: Array<{ id: TabId; label: string; icon: string }> = [
  { id: 'home', label: 'Home', icon: 'grid_view' },
  { id: 'materi', label: 'Materi', icon: 'auto_stories' },
  { id: 'jadwal', label: 'Jadwal', icon: 'calendar_today' },
  { id: 'nilai', label: 'Nilai', icon: 'school' },
  { id: 'quiz', label: 'Kuis', icon: 'neurology' },
  { id: 'musik', label: 'Musik', icon: 'graphic_eq' },
];

const TAB_TITLES: Record<TabId, string> = {
  home: 'Home',
  materi: 'Materi',
  jadwal: 'Jadwal',
  nilai: 'Nilai',
  quiz: 'Kuis AI',
  musik: 'Musik',
};

interface StudentProfile {
  name: string;
  className: string;
}

function matchesSubjectName(subjectName: string, importedName: string): boolean {
  const normalize = (value: string) => value.trim().toLocaleLowerCase().replace(/\s+/g, ' ');
  const subject = normalize(subjectName);
  const imported = normalize(importedName);
  return imported.length > 0 && (subject === imported || subject.startsWith(`${imported} `));
}

function getWeightedAverage(grades: SubjectGrade[]): number {
  const totalCredits = grades.reduce((total, grade) => total + grade.credits, 0);
  if (totalCredits === 0) return 0;
  return grades.reduce((total, grade) => total + grade.score * grade.credits, 0) / totalCredits;
}

function getComponentAverage(grades: SubjectGrade[]): number {
  const scores = grades.flatMap((grade) => grade.components.map((component) => component.score));
  if (scores.length === 0) return 0;
  return scores.reduce((total, score) => total + score, 0) / scores.length;
}

function getGradePoint(score: number): number {
  if (score >= 93) return 4;
  if (score >= 90) return 3.7;
  if (score >= 85) return 3.3;
  if (score >= 80) return 3;
  if (score >= 75) return 2.7;
  if (score >= 70) return 2.3;
  if (score >= 65) return 2;
  if (score >= 60) return 1;
  return 0;
}

function getPredicate(score: number, kkm: number): string {
  if (score < kkm) return 'BELUM TUNTAS';
  if (score >= 93) return 'TUNTAS (A)';
  if (score >= 90) return 'TUNTAS (A-)';
  if (score >= 85) return 'TUNTAS (B+)';
  if (score >= 80) return 'TUNTAS (B)';
  return 'TUNTAS (B-)';
}

function getExamStartTime(exam: ExamItem): number {
  return getExamStartTimestamp(exam) ?? Number.NEGATIVE_INFINITY;
}

export default function App() {
  return (
    <AuthProvider>
      <SignedInApp />
    </AuthProvider>
  );
}

function SignedInApp() {
  const { user, loading, recoveringPassword, signOut } = useAuth();
  const [stateReadyUserId, setStateReadyUserId] = useState<string | null>(null);
  const [stateError, setStateError] = useState<string | null>(null);
  const [stateErrorUserId, setStateErrorUserId] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setStateReadyUserId(null);
      setStateError(null);
      setStateErrorUserId(null);
      return;
    }

    let cancelled = false;
    setStateReadyUserId(null);
    setStateError(null);
    setStateErrorUserId(null);
    const accountName = typeof user.user_metadata.full_name === 'string' ? user.user_metadata.full_name : 'Siswa';
    initializeUserAppState(user.id, accountName)
      .then(() => {
        if (!cancelled) setStateReadyUserId(user.id);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setStateError(error instanceof Error ? error.message : 'Data akun gagal dimuat.');
          setStateErrorUserId(user.id);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id, retryCount]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-on-surface-variant">Memeriksa sesi akun…</div>;
  }
  if (recoveringPassword || !user) {
    return <AuthScreen />;
  }
  if (stateError && stateErrorUserId === user.id) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-surface px-4">
        <div className="w-full max-w-md rounded-2xl bg-surface-container-lowest p-6 shadow-lg">
          <h1 className="text-xl font-bold text-on-surface">Data akun belum dapat dimuat</h1>
          <p role="alert" className="mt-3 text-sm text-on-surface-variant">{stateError}</p>
          <div className="mt-5 flex gap-3">
            <button type="button" onClick={() => setRetryCount((count) => count + 1)} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary">
              Coba lagi
            </button>
            <button
              type="button"
              onClick={() => void signOut().catch((error: unknown) => setStateError(error instanceof Error ? error.message : 'Gagal keluar.'))}
              className="rounded-xl bg-surface-container-low px-4 py-2.5 text-sm font-semibold text-on-surface"
            >
              Keluar
            </button>
          </div>
        </div>
      </main>
    );
  }
  if (stateReadyUserId !== user.id) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-on-surface-variant">Menyiapkan data belajarmu…</div>;
  }

  return <StudyDashboard key={user.id} user={user} userId={user.id} />;
}

function StudyDashboard({ user, userId }: { user: User; userId: string }) {
  const { signOut, updateProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [mountedTabs, setMountedTabs] = useState<Set<TabId>>(() => new Set(['home']));

  const navigateToTab = (tab: TabId) => {
    setActiveTab(tab);
    setMountedTabs((previous) => {
      if (previous.has(tab)) return previous;
      return new Set(previous).add(tab);
    });
  };

  // Academic & Schedule Shared State
  const [exams, setExams] = usePersistentState<ExamItem[]>('focus-study-exams-v1', INITIAL_EXAMS, userId);
  const [studyTasks, setStudyTasks] = usePersistentState<StudyTask[]>('focus-study-tasks-v1', INITIAL_STUDY_TASKS, userId);
  const [studyMaterials, setStudyMaterials] = usePersistentState<StudyMaterial[]>(
    'light-study-materials-v1',
    [],
    userId,
  );
  const [weeklySchedule, setWeeklySchedule] = usePersistentState<WeeklyScheduleRow[]>(
    'focus-study-weekly-schedule-v1',
    [],
    userId,
  );
  const [subjects, setSubjects] = usePersistentState<SubjectGrade[]>('focus-study-subjects-v1', INITIAL_SUBJECT_GRADES, userId);
  const [extraSubjects, setExtraSubjects] = usePersistentState<SubjectGrade[]>(
    'focus-study-extra-subjects-v1',
    EXTRA_SUBJECT_GRADES,
    userId,
  );
  const [semesterGrades, setSemesterGrades] = usePersistentState(
    'focus-study-semester-grades-v1',
    INITIAL_SEMESTER_GRADES,
    userId,
  );
  const cumulativeScore = useMemo(
    () => Number(getWeightedAverage([...subjects, ...extraSubjects]).toFixed(1)),
    [subjects, extraSubjects]
  );
  const [scoreDelta, setScoreDelta] = useState<number | null>(null);
  const gpaEquivalent = useMemo(() => {
    const allGrades = [...subjects, ...extraSubjects];
    const totalCredits = allGrades.reduce((total, grade) => total + grade.credits, 0);
    if (totalCredits === 0) return 0;
    return Number(
      (allGrades.reduce((total, grade) => total + getGradePoint(grade.score) * grade.credits, 0) / totalCredits).toFixed(2)
    );
  }, [subjects, extraSubjects]);
  const formatifAvg = useMemo(
    () => Number(getComponentAverage([...subjects, ...extraSubjects]).toFixed(1)),
    [subjects, extraSubjects]
  );
  const [estimatedSas, setEstimatedSas] = usePersistentState<number>('focus-study-sas-estimate-v1', 85, userId);

  // Quiz State
  const [activeDeck, setActiveDeck] = usePersistentState<QuizDeck>('focus-study-active-deck-v1', PHYSICS_QUIZ_DECK, userId);
  const [generatedDecks, setGeneratedDecks] = usePersistentState<QuizDeck[]>(
    'focus-study-generated-decks-v1',
    [],
    userId,
  );
  const [completedHistory, setCompletedHistory] = usePersistentState<CompletedQuizResult[]>(
    'focus-study-quiz-history-v1',
    [],
    userId,
  );
  const [lastSavedQuiz, setLastSavedQuiz] = usePersistentState<CompletedQuizResult | null>(
    'focus-study-last-quiz-v1',
    null,
    userId,
  );

  // Music Player State (shared between Home Mini Player & Musik Tab)
  const [savedTrackIdx, setCurrentTrackIdx] = usePersistentState<number>('focus-study-track-v1', 0, userId);
  const currentTrackIdx = FOCUS_TRACKS.length > 0 ? savedTrackIdx % FOCUS_TRACKS.length : 0;
  const [isPlaying, setIsPlaying] = useState(false);
  const [trackProgressSeconds, setTrackProgressSeconds] = useState(0);
  const playbackStartRef = useRef<number | null>(null);
  const playbackBaseSecondsRef = useRef(0);
  const [volume, setVolume] = usePersistentState<number>('focus-study-volume-v1', 0.25, userId);
  const [shuffle, setShuffle] = usePersistentState<boolean>('focus-study-shuffle-v1', true, userId);
  const [repeat, setRepeat] = usePersistentState<boolean>('focus-study-repeat-v1', false, userId);
  const [likedTracks, setLikedTracks] = usePersistentState<Record<string, boolean>>('focus-study-liked-v1', {}, userId);

  // Global Search, Profile & Toast UI State
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const accountName = typeof user.user_metadata.full_name === 'string' ? user.user_metadata.full_name : 'Siswa';
  const [profile, setProfile] = usePersistentState<StudentProfile>(
    'focus-study-profile-v1',
    { name: accountName, className: '' },
    userId,
  );
  const [profileDraft, setProfileDraft] = useState<StudentProfile>(profile);
  const [savingProfile, setSavingProfile] = useState(false);
  const [showGpa, setShowGpa] = usePersistentState<boolean>('focus-study-show-gpa-v1', false, userId);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2600);
  };

  const handleSignOut = async () => {
    try {
      await flushUserAppState(userId);
      await signOut();
    } catch (error: unknown) {
      showToast(error instanceof Error ? `Belum bisa keluar: ${error.message}` : 'Data belum tersimpan.');
    }
  };

  useEffect(() => {
    const handleSyncError = () => {
      setToastMsg('Sinkronisasi data gagal. Periksa koneksi lalu coba lagi.');
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3600);
    };
    window.addEventListener('focus-study-sync-error', handleSyncError);
    return () => window.removeEventListener('focus-study-sync-error', handleSyncError);
  }, []);

  const handleOpenProfile = () => {
    setProfileDraft(profile);
    setProfileOpen(true);
  };

  const handleSaveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = profileDraft.name.trim();
    const className = profileDraft.className.trim();
    if (!name) {
      showToast('Nama perlu diisi.');
      return;
    }

    setSavingProfile(true);
    try {
      await updateProfile(name, className);
      setProfile({ name, className });
      setProfileOpen(false);
      showToast('Profil siswa berhasil disimpan.');
    } catch (error: unknown) {
      showToast(error instanceof Error ? `Profil gagal disimpan: ${error.message}` : 'Profil gagal disimpan.');
    } finally {
      setSavingProfile(false);
    }
  };

  const currentTrack = FOCUS_TRACKS[currentTrackIdx] || FOCUS_TRACKS[0];

  // Sync Web Audio Engine with Music State
  useEffect(() => {
    lofiAudio.setChords(currentTrack.baseFreqs);
  }, [currentTrack]);

  useEffect(() => {
    lofiAudio.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    if (isPlaying) {
      void lofiAudio.play().catch((error: unknown) => {
        setIsPlaying(false);
        showToast(error instanceof Error ? `Audio gagal diputar: ${error.message}` : 'Audio gagal diputar.');
      });
    } else {
      lofiAudio.pause();
    }
  }, [isPlaying]);

  useEffect(() => {
    let active = true;
    void syncExamAlarmSchedule(exams).catch((error: unknown) => {
      if (active) {
        showToast(error instanceof Error ? `Alarm gagal disinkronkan: ${error.message}` : 'Alarm gagal disinkronkan.');
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => lofiAudio.pause();
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const getNextTrackIndex = (index: number) => {
    if (FOCUS_TRACKS.length < 2) return index;
    if (!shuffle) return (index + 1) % FOCUS_TRACKS.length;

    const offset = 1 + Math.floor(Math.random() * (FOCUS_TRACKS.length - 1));
    return (index + offset) % FOCUS_TRACKS.length;
  };

  // Playback Progress Ticker
  useEffect(() => {
    if (!isPlaying || playbackStartRef.current === null) return;

    const id = window.setInterval(() => {
      if (playbackStartRef.current === null) return;
      const elapsed = Math.floor((Date.now() - playbackStartRef.current) / 1000);
      const nextSeconds = playbackBaseSecondsRef.current + elapsed;
      if (nextSeconds >= currentTrack.durationSeconds) {
        if (repeat) {
          setTrackProgressSeconds(0);
          playbackBaseSecondsRef.current = 0;
          playbackStartRef.current = Date.now();
          return;
        }
        const nextIdx = getNextTrackIndex(currentTrackIdx);
        setCurrentTrackIdx(nextIdx);
        setTrackProgressSeconds(0);
        playbackBaseSecondsRef.current = 0;
        playbackStartRef.current = Date.now();
        return;
      }
      setTrackProgressSeconds(nextSeconds);
    }, 1000);
    return () => clearInterval(id);
  }, [isPlaying, currentTrack.durationSeconds, currentTrackIdx, repeat, shuffle]);

  const handleTogglePlay = () => {
    if (!isPlaying) {
      playbackStartRef.current = Date.now();
      playbackBaseSecondsRef.current = trackProgressSeconds;
    } else if (playbackStartRef.current !== null) {
      const elapsed = Math.floor((Date.now() - playbackStartRef.current) / 1000);
      setTrackProgressSeconds((prev) => Math.min(currentTrack.durationSeconds, prev + elapsed));
      playbackStartRef.current = null;
    }
    setIsPlaying((prev) => !prev);
  };

  const handleSelectTrack = (idx: number) => {
    if (idx < 0 || idx >= FOCUS_TRACKS.length) return;
    setCurrentTrackIdx(idx);
    setTrackProgressSeconds(0);
    playbackBaseSecondsRef.current = 0;
    playbackStartRef.current = Date.now();
    setIsPlaying(true);
  };

  const handlePrevTrack = () => {
    const prevIdx = (currentTrackIdx - 1 + FOCUS_TRACKS.length) % FOCUS_TRACKS.length;
    setCurrentTrackIdx(prevIdx);
    setTrackProgressSeconds(0);
    playbackBaseSecondsRef.current = 0;
    playbackStartRef.current = isPlaying ? Date.now() : null;
  };

  const handleNextTrack = () => {
    const nextIdx = getNextTrackIndex(currentTrackIdx);
    setCurrentTrackIdx(nextIdx);
    setTrackProgressSeconds(0);
    playbackBaseSecondsRef.current = 0;
    playbackStartRef.current = isPlaying ? Date.now() : null;
  };

  const handleSeekTrack = (seconds: number) => {
    const nextSeconds = Math.max(0, Math.min(currentTrack.durationSeconds, seconds));
    setTrackProgressSeconds(nextSeconds);
    playbackBaseSecondsRef.current = nextSeconds;
    playbackStartRef.current = isPlaying ? Date.now() : null;
  };

  // Schedule Handlers
  const handleToggleExamAlarm = async (examId: string) => {
    const exam = exams.find((item) => item.id === examId);
    if (!exam) return;
    const nextEnabled = !exam.alarmEnabled;
    const nextExams = exams.map((item) =>
      item.id === examId
        ? {
            ...item,
            alarmEnabled: nextEnabled,
            alarmTimeLabel: nextEnabled ? 'Alarm 10 menit sebelum' : 'Setel Alarm',
          }
        : item,
    );
    try {
      if (nextEnabled) await enableExamAlarmPush();
      await syncExamAlarmSchedule(nextExams);
    } catch (error: unknown) {
      showToast(error instanceof Error ? `Alarm gagal diperbarui: ${error.message}` : 'Alarm gagal diperbarui.');
      return;
    }

    setExams(nextExams);
    showToast(
      nextEnabled
        ? `Pengingat ${exam.title} aktif 10 menit sebelum ujian.`
        : 'Pengingat ujian dinonaktifkan.'
    );
  };

  const handleAddExam = async (
    exam: ExamItem,
  ): Promise<{ alarmEnabled: boolean; error?: string }> => {
    let savedExam = exam;
    let alarmError: string | undefined;
    if (exam.alarmEnabled) {
      try {
        await enableExamAlarmPush();
        await syncExamAlarmSchedule([exam, ...exams]);
      } catch (error: unknown) {
        savedExam = { ...exam, alarmEnabled: false, alarmTimeLabel: 'Setel Alarm' };
        alarmError = error instanceof Error ? error.message : 'Layanan alarm tidak tersedia.';
      }
    }
    setExams((prev) => [savedExam, ...prev]);
    return { alarmEnabled: savedExam.alarmEnabled, error: alarmError };
  };

  const handleAddStudyTask = (task: StudyTask) => {
    setStudyTasks((prev) => [task, ...prev]);
  };

  const handleToggleStudyTask = (id: string) => {
    setStudyTasks((prev) => prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)));
  };

  const handleAddGeneratedDeck = (deck: QuizDeck) => {
    setGeneratedDecks((prev) => [deck, ...prev.filter((item) => item.id !== deck.id)]);
    setActiveDeck(deck);
  };

  const handleCompleteQuiz = (result: CompletedQuizResult) => {
    setCompletedHistory((prev) => [result, ...prev]);
  };

  // Quiz -> Nilai Portfolio Synchronization
  const handleSaveQuizToPortfolio = (result: CompletedQuizResult): boolean => {
    const targetSubjectId = activeDeck.subjectId;
    let updatedResult = { ...result, raporImpactDelta: 0 };
    let savedToReport = false;
    let gradeCapacityReached = false;

    if (targetSubjectId) {
      const currentAverage = cumulativeScore;
      let updatedSubjectFound = false;
      const allSubjects = [...subjects, ...extraSubjects];
      const updatedGrades = allSubjects.map((subject) => {
        if (subject.id !== targetSubjectId) return subject;

        const componentLabel = `Kuis: ${activeDeck.title}`;
        const existingComponent = subject.components.find((component) => component.label === componentLabel);
        if (!existingComponent && subject.components.length >= MAX_GRADE_COMPONENTS) {
          gradeCapacityReached = true;
          return subject;
        }
        updatedSubjectFound = true;
        const components = existingComponent
          ? subject.components.map((component) =>
              component.label === componentLabel
                ? { ...component, score: result.score, isNew: true }
                : component
            )
          : [...subject.components, { label: componentLabel, score: result.score, isNew: true }];
        const nextScore = getSubjectComponentAverage(components);
        return {
          ...subject,
          previousScore: subject.score,
          score: nextScore,
          predicate: getPredicate(nextScore, subject.kkm),
          components,
        };
      });

      if (updatedSubjectFound) {
        const updatedTotalCredits = updatedGrades.reduce((total, subject) => total + subject.credits, 0);
        const updatedAverage =
          updatedGrades.reduce((total, subject) => total + subject.score * subject.credits, 0) / updatedTotalCredits;
        const primaryIds = new Set(subjects.map((subject) => subject.id));

        updatedResult = {
          ...result,
          raporImpactDelta: Number((updatedAverage - currentAverage).toFixed(1)),
        };
        savedToReport = true;
        setSubjects(updatedGrades.filter((subject) => primaryIds.has(subject.id)));
        setExtraSubjects(updatedGrades.filter((subject) => !primaryIds.has(subject.id)));
        setScoreDelta(updatedResult.raporImpactDelta);
      }
    }

    setCompletedHistory((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.deckId === updatedResult.deckId && item.completedAt === updatedResult.completedAt
      );
      if (existingIndex < 0) return [updatedResult, ...prev];
      return prev.map((item, index) => (index === existingIndex ? updatedResult : item));
    });
    if (savedToReport) setLastSavedQuiz(updatedResult);
    showToast(
      savedToReport
        ? `Skor ${result.score} berhasil disimpan ke rapor!`
        : gradeCapacityReached
          ? `Batas ${MAX_GRADE_COMPONENTS} nilai per mata pelajaran tercapai. Kuis disimpan ke riwayat.`
          : 'Hasil kuis disimpan ke riwayat.'
    );
    return savedToReport;
  };

  const handleApplyOcrGrades = (
    updates: Array<{ subjectName: string; score: number; componentName: string }>
  ): number => {
    const validUpdates = updates.filter(
      (update) => update.subjectName.trim() && Number.isFinite(update.score) && update.score >= 0 && update.score <= 100
    );
    if (validUpdates.length === 0) return 0;

    const allSubjects = [...subjects, ...extraSubjects];
    const applicableCount = allSubjects.filter((subject) =>
      validUpdates.some((update) => matchesSubjectName(subject.name, update.subjectName))
    ).length;
    if (applicableCount === 0) return 0;
    const updateSubjectGrades = (list: SubjectGrade[]) =>
      list.map((subject) => {
        const matches = validUpdates.filter((update) => matchesSubjectName(subject.name, update.subjectName));
        if (matches.length === 0) return subject;

        const components = [...subject.components];
        matches.forEach((match) => {
          const label = match.componentName.trim() || 'Hasil OCR';
          const index = components.findIndex((component) => component.label === label);
          if (index >= 0) {
            components[index] = { ...components[index], score: match.score, isNew: true };
          } else {
            components.push({ label, score: match.score, isNew: true });
          }
        });
        if (components.length > MAX_GRADE_COMPONENTS) {
          throw new Error(`${subject.name} sudah mencapai batas ${MAX_GRADE_COMPONENTS} nilai.`);
        }
        const nextScore = getSubjectComponentAverage(components);

        return {
          ...subject,
          previousScore: subject.score,
          score: nextScore,
          predicate: getPredicate(nextScore, subject.kkm),
          components,
        };
      });
    const updatedSubjects = updateSubjectGrades(subjects);
    const updatedExtraSubjects = updateSubjectGrades(extraSubjects);
    const updatedAverage = getWeightedAverage([...updatedSubjects, ...updatedExtraSubjects]);
    setSubjects(updatedSubjects);
    setExtraSubjects(updatedExtraSubjects);
    setScoreDelta(Number((updatedAverage - cumulativeScore).toFixed(1)));
    return applicableCount;
  };

  const handleApplySpreadsheetGrades = (
    updates: Array<{ subjectName: string; components: SubjectComponent[] }>
  ) => {
    const importedSubjects: SubjectGrade[] = updates.map(({ subjectName, components }, index) => {
      const score = getSubjectComponentAverage(components);
      const nameSlug =
        subjectName
          .trim()
          .toLocaleLowerCase('id-ID')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'mapel';
      return {
        id: `excel-${index + 1}-${nameSlug}`,
        code: `XLSX-${String(index + 1).padStart(2, '0')}`,
        credits: 1,
        name: subjectName,
        teacher: 'Data dari Excel',
        kkm: 75,
        score,
        predicate: getPredicate(score, 75),
        icon: 'school',
        tintClass: 'bg-primary-fixed text-on-primary-fixed',
        components: components.map((component) => ({ ...component, isNew: true })),
      };
    });

    setSubjects(importedSubjects.slice(0, 4));
    setExtraSubjects(importedSubjects.slice(4));
  };

  const handlePracticeSubject = (subjectId: string) => {
    if (subjectId === 'subj-fis') {
      setActiveDeck(PHYSICS_QUIZ_DECK);
    } else if (subjectId === 'subj-mat') {
      setActiveDeck(RECOMMENDED_DECKS[0]);
    } else if (subjectId === 'subj-kim') {
      setActiveDeck(RECOMMENDED_DECKS[1]);
    }
    navigateToTab('quiz');
  };

  // Global Search Results
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const items: Array<{ label: string; category: string; tab: TabId }> = [];

    exams.forEach((e) => {
      if (e.title.toLowerCase().includes(q) || e.subject.toLowerCase().includes(q)) {
        items.push({ label: e.title, category: `Ujian · ${getCountdownLabel(e.isoDate)}`, tab: 'jadwal' });
      }
    });
    subjects.forEach((s) => {
      if (s.name.toLowerCase().includes(q)) {
        items.push({ label: s.name, category: `Rapor · Nilai ${s.score}`, tab: 'nilai' });
      }
    });
    studyMaterials.forEach((material) => {
      if (
        [material.subject, material.chapter, material.title, material.summary]
          .some((value) => value.toLocaleLowerCase().includes(q))
      ) {
        items.push({
          label: material.title,
          category: `Materi · ${material.subject} · ${material.chapter}`,
          tab: 'materi',
        });
      }
    });
    [PHYSICS_QUIZ_DECK, ...RECOMMENDED_DECKS].forEach((d) => {
      if (d.title.toLowerCase().includes(q)) {
        items.push({ label: d.title, category: 'Bank Soal Kuis', tab: 'quiz' });
      }
    });
    FOCUS_TRACKS.forEach((t) => {
      if (t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)) {
        items.push({ label: t.title, category: 'Musik Focus', tab: 'musik' });
      }
    });

    return items.slice(0, 8);
  }, [searchQuery, exams, subjects, studyMaterials]);

  const nearestExam = exams
    .filter((exam) => getExamStartTime(exam) >= Date.now())
    .sort((a, b) => getExamStartTime(a) - getExamStartTime(b))[0] || null;
  const nearestExamWithCountdown = nearestExam
    ? { ...nearestExam, countdownLabel: getCountdownLabel(nearestExam.isoDate) }
    : nearestExam;
  const todayKey = toDateInputValue(new Date());
  const todayTask = studyTasks.find((task) => !task.completed && task.date === todayKey) || null;

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      {/* Sticky Top Bar */}
      <header className="fixed top-0 w-full z-40 pt-safe bg-surface-container-lowest border-b border-outline-variant">
        <div className="max-w-6xl mx-auto h-14 md:h-16 px-4 md:px-6 flex items-center justify-between gap-8">
          {/* Brand / Mobile Active Title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigateToTab('home')}
              className="flex flex-col text-left min-w-0"
            >
              <span className="text-[11px] font-semibold text-on-surface-variant whitespace-nowrap truncate md:hidden">
                Fokus hari ini ·{' '}
                {new Date().toLocaleDateString('id-ID', { weekday: 'short', month: 'short', day: 'numeric' })}
              </span>
              <span className="text-[16px] md:text-[18px] font-bold tracking-tight text-on-surface whitespace-nowrap shrink-0">
                <span className="md:hidden">{TAB_TITLES[activeTab]}</span>
                <span className="hidden md:inline">Light</span>
              </span>
            </button>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Navigasi Utama">
            {TAB_ITEMS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => navigateToTab(tab.id)}
                  className={`py-2 text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'text-primary border-primary'
                      : 'text-on-surface-variant border-transparent hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Right Actions: Search + Profile */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              aria-label="Cari materi, jadwal, atau nilai"
              onClick={() => setSearchOpen(true)}
              className="w-11 h-11 flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors"
            >
              <Icon name="search" className="text-[20px]" />
            </button>
            <button
              type="button"
              aria-label="Profil Siswa"
              onClick={handleOpenProfile}
              className="w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-primary-container transition-colors"
            >
              <Icon name="person" className="text-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto pt-app-header pb-app-nav px-4 md:px-6">
        {Array.from(mountedTabs).map((tab) => (
          <div key={tab} hidden={activeTab !== tab} className={activeTab === tab ? 'light-tab-enter' : undefined}>
            <Suspense fallback={<div role="status" className="py-12 text-center text-sm text-on-surface-variant">Memuat halaman…</div>}>
              {tab === 'home' && (
                <DashboardTab
                  quotes={REFLECTION_QUOTES}
                  cumulativeScore={cumulativeScore}
                  scoreDelta={scoreDelta}
                  gpaEquivalent={gpaEquivalent}
                  showGpa={showGpa}
                  regularAvg={formatifAvg}
                  estimatedSas={estimatedSas}
                  nearestExam={nearestExamWithCountdown}
                  todayTask={todayTask}
                  onToggleExamAlarm={handleToggleExamAlarm}
                  onNavigateTab={navigateToTab}
                  onShowToast={showToast}
                />
              )}
              {tab === 'materi' && (
                <MateriTab materials={studyMaterials} subjects={subjects} onMaterialsChange={setStudyMaterials} />
              )}
              {tab === 'jadwal' && (
                <JadwalTab
                  exams={exams}
                  studyTasks={studyTasks}
                  weeklySchedule={weeklySchedule}
                  onReplaceWeeklySchedule={setWeeklySchedule}
                  onToggleExamAlarm={handleToggleExamAlarm}
                  onAddExam={handleAddExam}
                  onAddStudyTask={handleAddStudyTask}
                  onToggleStudyTask={handleToggleStudyTask}
                  onShowToast={showToast}
                />
              )}
              {tab === 'nilai' && (
                <NilaiTab
                  subjects={subjects}
                  extraSubjects={extraSubjects}
                  cumulativeScore={cumulativeScore}
                  semesterGrades={semesterGrades}
                  onSemesterScoreChange={(id: string, score: number) =>
                    setSemesterGrades((prev) => prev.map((semester) => semester.id === id ? { ...semester, score } : semester))
                  }
                  gpaEquivalent={gpaEquivalent}
                  showGpa={showGpa}
                  formatifAvg={formatifAvg}
                  sasValue={estimatedSas}
                  lastSavedQuiz={lastSavedQuiz}
                  onSasValueChange={setEstimatedSas}
                  onApplyOcrGrades={handleApplyOcrGrades}
                  onApplySpreadsheetGrades={handleApplySpreadsheetGrades}
                  onPracticeSubject={handlePracticeSubject}
                  onShowToast={showToast}
                />
              )}
              {tab === 'quiz' && (
                <QuizTab
                  isActive={activeTab === 'quiz'}
                  activeDeck={activeDeck}
                  completedHistory={completedHistory}
                  onSelectDeck={(deck) => setActiveDeck(deck)}
                  onAddGeneratedDeck={handleAddGeneratedDeck}
                  generatedDecks={generatedDecks}
                  onCompleteQuiz={handleCompleteQuiz}
                  onSaveQuizToPortfolio={handleSaveQuizToPortfolio}
                  onGoToDashboard={() => navigateToTab('home')}
                  onGoToNilai={() => navigateToTab('nilai')}
                  onShowToast={showToast}
                />
              )}
              {tab === 'musik' && (
                <MusikTab
                  tracks={FOCUS_TRACKS}
                  currentTrackIdx={currentTrackIdx}
                  isPlaying={isPlaying}
                  progressSeconds={trackProgressSeconds}
                  volume={volume}
                  shuffle={shuffle}
                  repeat={repeat}
                  likedTracks={likedTracks}
                  onTogglePlay={handleTogglePlay}
                  onSelectTrack={handleSelectTrack}
                  onPrevTrack={handlePrevTrack}
                  onNextTrack={handleNextTrack}
                  onSeek={handleSeekTrack}
                  onVolumeChange={setVolume}
                  onToggleShuffle={() => setShuffle((v) => !v)}
                  onToggleRepeat={() => setRepeat((v) => !v)}
                  onToggleLike={(id) => setLikedTracks((prev) => ({ ...prev, [id]: !prev[id] }))}
                  onMinimizeToHome={() => navigateToTab('home')}
                  onShowToast={showToast}
                />
              )}
            </Suspense>
          </div>
        ))}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        className="md:hidden fixed bottom-0 w-full z-40 pb-safe bg-surface-container-lowest border-t border-outline-variant"
        aria-label="Navigasi Tab Bawah"
      >
        <div className="grid grid-cols-6 h-16 px-1 max-w-xl mx-auto">
          {TAB_ITEMS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => navigateToTab(tab.id)}
                className={`flex w-full min-w-0 flex-col items-center justify-center min-h-14 gap-0.5 transition-colors ${
                  isActive ? 'text-primary font-semibold' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <div
                  className={`w-10 h-8 rounded-full flex items-center justify-center transition-colors ${
                    isActive ? 'bg-primary-fixed text-primary' : ''
                  }`}
                >
                  <Icon name={tab.icon} filled={isActive} className="text-[20px]" />
                </div>
                <span className="text-[11px] leading-tight whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Global Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/40 backdrop-blur-sm p-4 flex items-start justify-center pt-16"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container-lowest w-full max-w-lg rounded-2xl p-5 shadow-2xl flex flex-col gap-3">
            <div className="flex items-center gap-2 border-b border-surface-container pb-3">
              <Icon name="search" className="text-primary text-[22px]" />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari ujian, mata pelajaran, soal kuis, atau musik..."
                className="flex-1 bg-transparent text-[14px] text-on-surface focus:outline-none"
              />
              <button
                type="button"
                aria-label="Tutup Pencarian"
                onClick={() => setSearchOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
              >
                <Icon name="close" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5 max-h-72 overflow-y-auto">
              {!searchQuery.trim() ? (
                <p className="text-[12px] text-on-surface-variant py-4 text-center">
                  Ketik kata kunci seperti &quot;Fisika&quot;, &quot;Fourier&quot;, atau &quot;Stargaze&quot;.
                </p>
              ) : searchResults.length === 0 ? (
                <p className="text-[12px] text-on-surface-variant py-4 text-center">
                  Tidak ada hasil cocok untuk &quot;{searchQuery}&quot;.
                </p>
              ) : (
                searchResults.map((res, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      navigateToTab(res.tab);
                      setSearchOpen(false);
                      setSearchQuery('');
                    }}
                    className="flex items-center justify-between p-3 rounded-xl hover:bg-surface-container-low text-left transition-colors"
                  >
                    <div>
                      <span className="text-[14px] font-semibold text-on-surface block">{res.label}</span>
                      <span className="text-[11px] text-on-surface-variant">{res.category}</span>
                    </div>
                    <Icon name="arrow_forward" className="text-[18px] text-primary" />
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Student Profile Modal */}
      {profileOpen && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/40 backdrop-blur-sm p-4 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveProfile}
            className="bg-surface-container-lowest w-full max-w-sm rounded-2xl p-6 shadow-2xl flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center text-[22px] font-bold">
                  {profileDraft.name.trim().charAt(0).toLocaleUpperCase() || 'S'}
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-on-surface">{profile.name}</h3>
                  <span className="text-[12px] text-on-surface-variant">{profile.className}</span>
                  <span className="text-[11px] text-on-surface-variant">{user.email}</span>
                  {typeof user.user_metadata.phone === 'string' && (
                    <span className="text-[11px] text-on-surface-variant">{user.user_metadata.phone}</span>
                  )}
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup Profil"
                onClick={() => setProfileOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
              >
                <Icon name="close" />
              </button>
            </div>

            <label className="flex flex-col gap-1 text-[12px] font-medium text-on-surface-variant">
              Nama siswa
              <input
                type="text"
                autoComplete="name"
                maxLength={80}
                value={profileDraft.name}
                onChange={(event) => setProfileDraft((draft) => ({ ...draft, name: event.target.value }))}
                className="w-full rounded-xl bg-surface-container-low px-3 py-2.5 text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
                required
              />
            </label>

            <label className="flex flex-col gap-1 text-[12px] font-medium text-on-surface-variant">
              Kelas
              <input
                type="text"
                maxLength={50}
                value={profileDraft.className}
                onChange={(event) => setProfileDraft((draft) => ({ ...draft, className: event.target.value }))}
                className="w-full rounded-xl bg-surface-container-low px-3 py-2.5 text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
              />
            </label>

            <div className={`grid ${showGpa ? 'grid-cols-2' : 'grid-cols-1'} gap-2.5 tabular-nums`}>
              <div className="p-3 rounded-xl bg-surface-container-low">
                <span className="text-[11px] text-on-surface-variant block">Rerata Rapor</span>
                <span className="text-[20px] font-bold text-primary">{cumulativeScore.toFixed(1)}</span>
              </div>
              {showGpa && (
                <div className="p-3 rounded-xl bg-surface-container-low">
                  <span className="text-[11px] text-on-surface-variant block">IPK</span>
                  <span className="text-[20px] font-bold text-on-surface">{gpaEquivalent.toFixed(2)}</span>
                </div>
              )}
            </div>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low cursor-pointer">
              <span className="flex flex-col">
                <span className="text-[13px] font-semibold text-on-surface">Tampilkan IPK</span>
                <span className="text-[11px] text-on-surface-variant">Opsional — Rapor tetap menjadi ringkasan utama</span>
              </span>
              <input
                type="checkbox"
                checked={showGpa}
                onChange={(event) => setShowGpa(event.target.checked)}
                className="h-4 w-4 accent-primary"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  navigateToTab('nilai');
                }}
                className="py-2.5 rounded-xl bg-surface-container-low text-primary text-[13px] font-semibold"
              >
                Buka Rapor
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold disabled:opacity-60"
              >
                {savingProfile ? 'Menyimpan…' : 'Simpan Profil'}
              </button>
            </div>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="w-full py-2.5 rounded-xl bg-error-container text-on-error-container text-[13px] font-semibold"
            >
              Keluar dari akun
            </button>
          </form>
        </div>
      )}

      {/* Global Notification Toast */}
      {toastMsg && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 bg-on-surface text-surface py-2.5 px-4 rounded-xl text-[13px] font-semibold shadow-lg flex items-center gap-2 z-50 whitespace-nowrap">
          <Icon name="check_circle" className="text-[18px] text-tertiary-fixed" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
