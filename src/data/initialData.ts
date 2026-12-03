import type {
  CompletedQuizResult,
  ExamItem,
  FocusTrack,
  QuizDeck,
  ReflectionQuote,
  SemesterGrade,
  StudyTask,
  SubjectGrade,
} from '../types';
import { addDays, formatDateLabel, getCountdownLabel, getDayKey, toDateInputValue } from '../utils/date';

export const REFLECTION_QUOTES: ReflectionQuote[] = [
  {
    id: 'q1',
    quote:
      '“Hari ini berikan yang terbaik dalam setiap langkah usahamu. Keberhasilan esok dibangun dari ketekunan hening hari ini.”',
    author: 'Marcus Aurelius • Focus Shift',
    tag: 'Siap Belajar',
  },
  {
    id: 'q2',
    quote:
      '“Konsistensi kecil setiap sore selalu mengalahkan belajar maraton semalam sebelum ujian. Jaga ritme fokusmu.”',
    author: 'Deep Work Protocol • Sesi Akademik',
    tag: 'Fokus Terjaga',
  },
  {
    id: 'q3',
    quote:
      '“Memahami mengapa sebuah rumus bekerja jauh lebih berharga daripada sekadar menghafal angka akhirnya.”',
    author: 'Richard Feynman • Catatan Fisika',
    tag: 'Mode Analitik',
  },
];

export const INITIAL_EXAMS: ExamItem[] = [
  ...[
    {
      id: 'ex-fisika',
      subject: 'SAT • Fisika Modern',
      title: 'Fisika Kuantum & Medan Partikel',
      daysAhead: 1,
      timeRange: '07:00 – 08:30 WIB',
      room: 'Ruang Lab 304',
      supervisor: 'Prof. H. Danardono',
      icon: 'science',
      accentColor: 'error' as const,
      alarmEnabled: false,
      alarmTimeLabel: 'Setel Alarm',
    },
    {
      id: 'ex-matematika',
      subject: 'SAT • Matematika Lanjut',
      title: 'Matematika Lanjut & Transformasi Fourier',
      daysAhead: 3,
      timeRange: '09:00 – 11:30 WIB',
      room: 'Lab Komputasi A',
      supervisor: 'Dr. S. Prawiro',
      icon: 'functions',
      accentColor: 'primary' as const,
      alarmEnabled: false,
      alarmTimeLabel: 'Setel Alarm',
    },
    {
      id: 'ex-kimia',
      subject: 'SAT • Kimia Organik',
      title: 'Kimia Organik & Biosintesis Polimer',
      daysAhead: 5,
      timeRange: '13:30 – 15:00 WIB',
      room: 'Gedung Saintika Lt. 2',
      supervisor: 'Dr. Maria U.',
      icon: 'biotech',
      accentColor: 'secondary' as const,
      alarmEnabled: false,
      alarmTimeLabel: 'Setel Alarm',
    },
  ].map(({ daysAhead, ...exam }) => {
    const date = toDateInputValue(addDays(new Date(), daysAhead));
    return {
      ...exam,
      dateLabel: formatDateLabel(date),
      isoDate: date,
      countdownLabel: getCountdownLabel(date),
      dayKey: getDayKey(addDays(new Date(), daysAhead)),
    };
  }),
];

const initialStudyDate = toDateInputValue(new Date());
const initialStudyDay = getDayKey(new Date());

export const INITIAL_STUDY_TASKS: StudyTask[] = [
  {
    id: 'st-1',
    title: 'Review Silabus & Catatan Postulat Bohr',
    subtitle: 'Fisika Kuantum • Bab 3 Ringkasan Rumus',
    durationMinutes: 25,
    completed: true,
    dayKey: initialStudyDay,
    date: initialStudyDate,
  },
  {
    id: 'st-2',
    title: 'Latihan Soal Gelombang Foton & Kuantum',
    subtitle: '15:30 - 17:00 WIB • 15 Soal',
    durationMinutes: 45,
    completed: false,
    dayKey: initialStudyDay,
    date: initialStudyDate,
  },
  {
    id: 'st-3',
    title: 'Sesi Pomodoro: Reaksi Alkana & Stereokimia',
    subtitle: 'Kimia Organik • 2 Siklus Focus Interval',
    durationMinutes: 50,
    completed: false,
    dayKey: initialStudyDay,
    date: initialStudyDate,
  },
];

export const INITIAL_SEMESTER_GRADES: SemesterGrade[] = [
  { id: 'sem-1', label: 'S1', score: 81.0 },
  { id: 'sem-2', label: 'S2', score: 83.4 },
  { id: 'sem-3', label: 'S3', score: 85.8 },
];

export const INITIAL_SUBJECT_GRADES: SubjectGrade[] = [
  {
    id: 'subj-eng',
    code: 'ENG-401',
    credits: 3,
    name: 'Bahasa Inggris Peminatan',
    teacher: 'Dra. Maya Wijaya',
    kkm: 75,
    score: 95,
    predicate: 'TUNTAS (A)',
    icon: 'translate',
    tintClass: 'bg-secondary-fixed text-on-secondary-fixed',
    components: [
      { label: 'Tugas Harian', score: 96.0 },
      { label: 'Kuis Mingguan', score: 94.0 },
      { label: 'Praktik Speaking', score: 95.0 },
    ],
  },
  {
    id: 'subj-fis',
    code: 'FSK-402',
    credits: 4,
    name: 'Fisika Modern & Kuantum',
    teacher: 'Bambang S., M.Pd',
    kkm: 75,
    score: 92,
    predicate: 'TUNTAS (A-)',
    icon: 'science',
    tintClass: 'bg-primary-fixed text-on-primary-fixed',
    components: [
      { label: 'Tugas Lab', score: 90.5 },
      { label: 'Kuis Fisika', score: 92.0 },
      { label: 'Proyek Riset', score: 94.0 },
    ],
  },
  {
    id: 'subj-mat',
    code: 'MAT-405',
    credits: 4,
    name: 'Matematika Lanjut',
    teacher: 'Dr. Agus Harimurti',
    kkm: 78,
    score: 89,
    predicate: 'TUNTAS (B+)',
    icon: 'functions',
    tintClass: 'bg-surface-container-high text-primary',
    components: [
      { label: 'Problem Sets', score: 88.0 },
      { label: 'UTS Teori', score: 87.5 },
      { label: 'Kuis Kalkulus', score: 91.5 },
    ],
  },
  {
    id: 'subj-bio',
    code: 'BIO-401',
    credits: 3,
    name: 'Biologi Seluler & Genetika',
    teacher: 'Nurhidayah, S.Si',
    kkm: 75,
    score: 86,
    predicate: 'TUNTAS (B+)',
    icon: 'biotech',
    tintClass: 'bg-tertiary-fixed text-on-tertiary-fixed',
    components: [
      { label: 'Praktikum', score: 85.0 },
      { label: 'Laporan Bab', score: 88.0 },
      { label: 'Kuis Genetika', score: 85.0 },
    ],
  },
];

export const EXTRA_SUBJECT_GRADES: SubjectGrade[] = [
  {
    id: 'subj-kim',
    code: 'KIM-403',
    credits: 3,
    name: 'Kimia Organik & Polimer',
    teacher: 'Dr. Maria Ulfah',
    kkm: 75,
    score: 88,
    predicate: 'TUNTAS (B+)',
    icon: 'experiment',
    tintClass: 'bg-secondary-fixed text-on-secondary-fixed',
    components: [
      { label: 'Laporan Sintesis', score: 89.0 },
      { label: 'Kuis Stereokimia', score: 87.0 },
      { label: 'Praktikum Titrasi', score: 88.0 },
    ],
  },
  {
    id: 'subj-inf',
    code: 'INF-404',
    credits: 3,
    name: 'Algoritma & Komputasi Ilmiah',
    teacher: 'Raka Pratama, M.Kom',
    kkm: 78,
    score: 91,
    predicate: 'TUNTAS (A-)',
    icon: 'terminal',
    tintClass: 'bg-primary-fixed text-on-primary-fixed',
    components: [
      { label: 'Proyek Numerik', score: 93.0 },
      { label: 'Kuis Kompleksitas', score: 89.0 },
      { label: 'Praktikum Python', score: 91.0 },
    ],
  },
];

export const PHYSICS_QUIZ_DECK: QuizDeck = {
  id: 'deck-fisika-modern',
  subjectId: 'subj-fis',
  categoryLabel: 'Ujian Tengah Semester',
  title: 'SAT Fisika Modern & Kuantum',
  difficulty: 'Tingkat Lanjut',
  durationMinutes: 45,
  targetScore: 92,
  questions: [
    {
      id: 1,
      topic: 'Model Atom Bohr & De Broglie',
      difficulty: 'Menengah',
      prompt:
        'Elektron dalam atom hidrogen berpindah dari kulit n = 3 menuju kulit n = 2. Jika energi tingkat dasar E₁ = -13.6 eV, berapakah energi foton yang dipancarkan?',
      formula: 'ΔE = E₁ · (1/n_awal² - 1/n_akhir²)',
      options: [
        { label: 'A', text: '1.89 eV', distractorNote: 'Tepat: -13.6 × (1/9 - 1/4) = 1.89 eV.' },
        { label: 'B', text: '3.40 eV', distractorNote: 'Keliru: 3.40 eV adalah energi tingkat n = 2 saja, bukan selisih transisi.' },
        { label: 'C', text: '10.2 eV', distractorNote: 'Keliru: 10.2 eV merupakan transisi dari n = 2 ke n = 1 (deret Lyman).' },
        { label: 'D', text: '12.1 eV', distractorNote: 'Keliru: 12.1 eV adalah transisi langsung dari n = 3 ke keadaan dasar n = 1.' },
      ],
      correctIndex: 0,
      hint: 'Hitung E₃ = -13.6/9 dan E₂ = -13.6/4, lalu cari selisih mutlaknya.',
      steps: [
        { title: 'Hitung energi pada n = 3', detail: 'E₃ = -13.6 / 3² = -1.51 eV', formula: 'E₃ = -1.51 eV' },
        { title: 'Hitung energi pada n = 2', detail: 'E₂ = -13.6 / 2² = -3.40 eV', formula: 'E₂ = -3.40 eV' },
        { title: 'Selisih energi emisi foton', detail: 'ΔE = E₃ - E₂ = -1.51 - (-3.40) = 1.89 eV', formula: 'ΔE = 1.89 eV' },
      ],
      quickTrick: 'Transisi Balmer pertama (3 → 2) selalu menghasilkan foton merah ~1.89 eV (656 nm).',
      globalAccuracy: 78,
    },
    {
      id: 2,
      topic: 'Model Atom Bohr & De Broglie',
      difficulty: 'Menengah',
      prompt:
        'Sebuah partikel bermassa m bergerak dengan kelajuan v memiliki panjang gelombang de Broglie sebesar λ. Jika kelajuannya dinaikkan menjadi 2v, bagaimana panjang gelombang de Broglie barunya?',
      formula: 'λ = h / (m · v)',
      options: [
        { label: 'A', text: '2λ', distractorNote: 'Keliru: λ berbanding terbalik dengan momentum, bukan berbanding lurus.' },
        { label: 'B', text: 'λ / 2', distractorNote: 'Tepat: Ketika v menjadi 2 kali lipat, momentum p = mv menjadi 2p sehingga λ turun menjadi setengahnya.' },
        { label: 'C', text: 'λ / 4', distractorNote: 'Keliru: Penurunan kuadratik hanya terjadi jika energi kinetik yang dibandingkan dengan λ pada kasus non-linier.' },
        { label: 'D', text: 'Tetap λ', distractorNote: 'Keliru: Panjang gelombang materi selalu bergantung pada momentum.' },
      ],
      correctIndex: 1,
      hint: 'Gunakan hubungan invers antara panjang gelombang de Broglie dan momentum linear p = mv.',
      steps: [
        { title: 'Tulis persamaan de Broglie', detail: 'λ = h / p = h / (mv)', formula: 'λ₁ = h / (mv)' },
        { title: 'Substitusi v₂ = 2v', detail: 'λ₂ = h / (m · 2v) = (1/2) · (h / mv)', formula: 'λ₂ = λ / 2' },
      ],
      quickTrick: 'Ingat: makin cepat partikel bergerak, makin pendek gelombang materinya.',
      globalAccuracy: 84,
    },
    {
      id: 3,
      topic: 'Efek Fotolistrik & Dualisme',
      difficulty: 'Menengah',
      prompt:
        'Manakah pernyataan yang paling tepat menjelaskan mengapa intensitas cahaya yang diperbesar TIDAK menaikkan energi kinetik maksimum elektron pada efek fotolistrik?',
      formula: 'E_foton = h · f  |  I ∝ N_foton / (A · t)',
      options: [
        { label: 'A', text: 'Intensitas hanya menambah jumlah foton per detik, bukan energi tiap foton.', distractorNote: 'Tepat: Setiap elektron hanya menyerap satu foton yang energinya bergantung pada frekuensi f.' },
        { label: 'B', text: 'Intensitas besar justru menaikkan fungsi kerja logam.', distractorNote: 'Keliru: Fungsi kerja W₀ merupakan konstanta karakteristik bahan logam.' },
        { label: 'C', text: 'Elektron hanya dapat bergerak di bawah kecepatan ambang cahaya.', distractorNote: 'Keliru: Tidak menjelaskan mengapa energi kinetik konstan terhadap intensitas.' },
        { label: 'D', text: 'Frekuensi cahaya berkurang otomatis ketika intensitas dinaikkan.', distractorNote: 'Keliru: Frekuensi dan intensitas adalah dua besaran independen.' },
      ],
      correctIndex: 0,
      hint: 'Bedakan peran frekuensi (energi per kuanta foton) dengan intensitas (banyaknya kuanta foton).',
      steps: [
        { title: 'Model kuanta Einstein', detail: 'Satu elektron berinteraksi dengan satu foton berenergi hf.', formula: 'Ek_max = hf - W₀' },
        { title: 'Peran intensitas', detail: 'Menaikkan intensitas memperbanyak jumlah foton sehingga arus fotoelektron meningkat, namun Ek_max tetap.' },
      ],
      quickTrick: 'Frekuensi → Energi elektron; Intensitas → Jumlah (arus) elektron.',
      globalAccuracy: 74,
    },
    {
      id: 4,
      topic: 'Efek Fotolistrik & Dualisme',
      difficulty: 'Lanjut (Hard)',
      prompt:
        'Permukaan suatu logam memiliki fungsi kerja W₀ = 2.2 eV. Jika logam tersebut disinari oleh radiasi foton berenergi 4.5 eV, berapakah energi kinetik maksimum elektron foton yang terlepas, serta implikasinya terhadap besarnya potensial penghenti (stopping potential)?',
      formula: 'E_k(max) = h·f - W₀ = e · V₀',
      options: [
        {
          label: 'A',
          text: 'Ek = 4.5 eV dan V₀ = 4.5 Volt',
          distractorNote: 'Distraktor umum: Mengabaikan nilai fungsi kerja (W₀) dan menganggap seluruh energi foton terkonversi menjadi energi kinetik.',
        },
        {
          label: 'B',
          text: 'Ek = 6.7 eV dan V₀ = 6.7 Volt',
          distractorNote: 'Kesalahan operasi: Menjumlahkan energi foton dengan fungsi kerja (4.5 + 2.2) alih-alih mengurangkannya.',
        },
        {
          label: 'C',
          text: 'Ek = 2.3 eV dan V₀ = 2.3 Volt',
          distractorNote: 'Perhitungan tepat: Ek = 4.5 eV - 2.2 eV = 2.3 eV, menghasilkan potensial henti identik bernilai 2.3 V.',
        },
        {
          label: 'D',
          text: 'Ek = 2.3 eV dan V₀ = 3.68 × 10⁻¹⁹ Volt',
          distractorNote: 'Jebakan satuan: Mengalikan eV kembali dengan muatan elektron saat mencari V₀, padahal 1 eV / e = 1 Volt.',
        },
      ],
      correctIndex: 2,
      hint: 'Kurangkan energi foton dengan fungsi kerja dalam satuan eV, lalu bagi dengan muatan elementer e untuk memperoleh Volt.',
      steps: [
        {
          title: 'Identifikasi Besaran Diketahui',
          detail: 'Energi foton datang (E = h·f) = 4.5 eV, Fungsi kerja permukaan (W₀) = 2.2 eV.',
        },
        {
          title: 'Hitung Energi Kinetik Maksimum (Ek_max)',
          detail: 'Gunakan persamaan fotoelektrik Einstein:',
          formula: 'Ek_max = E - W₀ = 4.5 eV - 2.2 eV = 2.3 eV',
        },
        {
          title: 'Tentukan Potensial Penghenti (V₀)',
          detail: 'Energi potensial elektrostatik untuk menghentikan elektron dirumuskan sebagai Ek_max = e · V₀:',
          formula: 'V₀ = Ek_max / e = (2.3 eV) / e = 2.3 Volt',
        },
      ],
      quickTrick:
        'Jika energi sudah dalam eV, nilai numerik Potensial Penghenti (Volt) selalu sama persis dengan nilai numerik energinya, karena dibagi muatan fundamental e! Tidak perlu mengalikan 1.6 × 10⁻¹⁹.',
      globalAccuracy: 61,
      doubtReason: 'Catatan analitik mendeteksi keraguan Anda berkutat pada konversi satuan Joule vs Elektron-Volt (eV).',
    },
    {
      id: 5,
      topic: 'Ketidakpastian Heisenberg',
      difficulty: 'Tingkat Lanjut',
      prompt:
        'Berdasarkan Prinsip Ketidakpastian Heisenberg, jika ketidakpastian posisi sebuah partikel subatomik elektron diperkecil hingga mencapai dimensi orbital inti, implikasi terhadap momentum dan energi kinetik minimum elektron adalah:',
      formula: 'Δx · Δp ≥ ℏ / 2   ⇒   lim(Δx → 0) Δp → ∞',
      options: [
        {
          label: 'A',
          text: 'Ketidakpastian momentum mendekati nol dan energi kinetik meluruh linier.',
          distractorNote: 'Keliru: Δx dan Δp berbanding terbalik, sehingga keduanya tidak mungkin mengecil bersamaan.',
        },
        {
          label: 'B',
          text: 'Ketidakpastian momentum meningkat drastis, meningkatkan estimasi energi kinetik dasar.',
          distractorNote: 'Tepat: Penyempitan ruang Δx memaksa Δp melonjak drastis sehingga energi kinetik minimum meningkat tajam.',
        },
        {
          label: 'C',
          text: 'Partikel memancarkan foton seketika hingga kondisi degenerasi kuantum runtuh.',
          distractorNote: 'Keliru: Bukan mekanisme langsung prinsip ketidakpastian Heisenberg.',
        },
        {
          label: 'D',
          text: 'Konstanta Planck tereksitasi mengakibatkan fluktuasi medan magnet statis.',
          distractorNote: 'Keliru: Konstanta Planck merupakan tetapan fundamental alam yang tidak tereksitasi.',
        },
      ],
      correctIndex: 1,
      hint: 'Perhatikan hubungan berbanding terbalik antara ketidakpastian posisi (Δx) dan ketidakpastian momentum (Δp). Semakin terlokalisir posisi elektron di ruang sempit orbital, rentang nilai momentum yang dimungkinkan akan melonjak tajam.',
      steps: [
        { title: 'Hubungan Heisenberg', detail: 'Δx · Δp ≥ ℏ/2 berarti Δp ≥ ℏ / (2Δx).', formula: 'Δp ∝ 1 / Δx' },
        { title: 'Implikasi pada Momentum', detail: 'Ketika Δx sangat kecil (orde femtometer inti), Δp menjadi sangat besar.' },
        { title: 'Implikasi pada Energi Kinetik', detail: 'Dengan p ~ Δp, energi kinetik E_k = p²/(2m) ikut melonjak drastis.', formula: 'Ek_min ≈ (Δp)² / (2m)' },
      ],
      quickTrick: 'Kurungan ruang sempit = momentum & energi kinetik minimum membesar.',
      globalAccuracy: 79,
    },
    {
      id: 6,
      topic: 'Relativitas Khusus',
      difficulty: 'Menengah',
      prompt:
        'Sebuah pesawat antariksa bergerak dengan kecepatan v = 0.8c relatif terhadap pengamat di Bumi. Jika panjang diam pesawat adalah 100 m, berapakah panjang pesawat yang terukur oleh pengamat di Bumi?',
      formula: 'L = L₀ · √(1 - v² / c²)',
      options: [
        { label: 'A', text: '60 m', distractorNote: 'Tepat: √(1 - 0.64) = √0.36 = 0.6, sehingga L = 100 × 0.6 = 60 m.' },
        { label: 'B', text: '80 m', distractorNote: 'Keliru: 0.8 bukan faktor kontraksi Lorentz γ⁻¹.' },
        { label: 'C', text: '125 m', distractorNote: 'Keliru: Panjang benda bergerak memendek (kontraksi), bukan memanjang.' },
        { label: 'D', text: '166.7 m', distractorNote: 'Keliru: Itu adalah L₀ · γ, kebalikan dari rumus kontraksi panjang.' },
      ],
      correctIndex: 0,
      hint: 'Gunakan tripel Pythagoras 0.6 - 0.8 - 1.0 untuk faktor Lorentz.',
      steps: [
        { title: 'Hitung faktor kontraksi', detail: '√(1 - (0.8)²) = √(1 - 0.64) = 0.6', formula: '1/γ = 0.6' },
        { title: 'Kalikan dengan panjang diam', detail: 'L = 100 m × 0.6 = 60 m', formula: 'L = 60 m' },
      ],
      quickTrick: 'Pasangan emas relativitas: v = 0.6c → √ = 0.8; v = 0.8c → √ = 0.6.',
      globalAccuracy: 88,
    },
    {
      id: 7,
      topic: 'Relativitas Khusus',
      difficulty: 'Lanjut',
      prompt:
        'Partikel muon memiliki waktu hidup diam τ₀ = 2.2 μs. Jika muon bergerak dengan faktor Lorentz γ = 5 menuju atmosfer Bumi, berapakah waktu hidup muon menurut pengamat di Bumi?',
      formula: 'Δt = γ · τ₀',
      options: [
        { label: 'A', text: '0.44 μs', distractorNote: 'Keliru: Pengamat di Bumi melihat waktu bergerak lebih lambat (dilatasi), bukan lebih cepat.' },
        { label: 'B', text: '2.2 μs', distractorNote: 'Keliru: Mengabaikan efek dilatasi waktu relativistik.' },
        { label: 'C', text: '11.0 μs', distractorNote: 'Tepat: Δt = 5 × 2.2 μs = 11.0 μs.' },
        { label: 'D', text: '55.0 μs', distractorNote: 'Keliru: Tidak perlu mengkuadratkan faktor Lorentz γ.' },
      ],
      correctIndex: 2,
      hint: 'Waktu yang diamati pengamat diam selalu lebih panjang sebesar faktor γ dibandingkan waktu sejati (proper time).',
      steps: [
        { title: 'Identifikasi waktu sejati', detail: 'τ₀ = 2.2 μs dan γ = 5.' },
        { title: 'Terapkan dilatasi waktu', detail: 'Δt = γ · τ₀ = 5 × 2.2 = 11.0 μs', formula: 'Δt = 11.0 μs' },
      ],
      quickTrick: 'Jam yang bergerak selalu terlihat berdetak lebih lambat → durasi terukur di Bumi lebih besar (× γ).',
      globalAccuracy: 85,
    },
    {
      id: 8,
      topic: 'Efek Fotolistrik & Dualisme',
      difficulty: 'Menengah',
      prompt:
        'Dalam hamburan Compton, foton berenergi tinggi menumbuk elektron bebas yang diam. Setelah tumbukan, panjang gelombang foton terhambur dibandingkan foton datang akan...',
      formula: "λ' - λ = (h / (m_e · c)) · (1 - cos θ)",
      options: [
        { label: 'A', text: 'Selalu berkurang karena foton menyerap massa elektron', distractorNote: 'Keliru: Energi foton berkurang saat tumbukan sehingga λ bertambah.' },
        { label: 'B', text: 'Bertambah atau sama karena sebagian energi ditransfer ke elektron', distractorNote: 'Tepat: (1 - cos θ) ≥ 0 sehingga Δλ ≥ 0.' },
        { label: 'C', text: 'Tetap sama pada seluruh sudut hamburan', distractorNote: 'Keliru: Hanya sama jika θ = 0° (tidak terhambur).' },
        { label: 'D', text: 'Menjadi nol saat sudut hamburan θ = 90°', distractorNote: 'Keliru: Pada θ = 90°, Δλ = h/(m_e c) = 0.0243 Å.' },
      ],
      correctIndex: 1,
      hint: 'Energi foton berbanding terbalik dengan panjang gelombangnya (E = hc/λ).',
      steps: [
        { title: 'Konservasi energi', detail: 'Foton memberikan sebagian energinya kepada elektron pental.' },
        { title: 'Hubungan E dan λ', detail: "Karena E' < E, maka λ' > λ untuk θ > 0°.", formula: "Δλ = λ_c (1 - cos θ) ≥ 0" },
      ],
      quickTrick: 'Foton kehilangan energi → frekuensi turun → panjang gelombang naik.',
      globalAccuracy: 81,
    },
    {
      id: 9,
      topic: 'Ketidakpastian Heisenberg',
      difficulty: 'Lanjut',
      prompt:
        'Bentuk lain Prinsip Ketidakpastian Heisenberg menghubungkan energi dan waktu sebagai ΔE · Δt ≥ ℏ/2. Jika suatu keadaan eksitasi atom hanya bertahan selama Δt = 10⁻⁸ s, maka tingkat energinya akan memiliki...',
      formula: 'ΔE ≥ ℏ / (2 · Δt)',
      options: [
        { label: 'A', text: 'Garis spektrum yang sangat tipis sempurna', distractorNote: 'Keliru: Waktu hidup singkat justru melebarkan ketidakpastian energi.' },
        { label: 'B', text: 'Pelebaran alami garis spektrum (natural line broadening)', distractorNote: 'Tepat: ΔE yang tak nol menyebabkan variasi kecil frekuensi foton emisi.' },
        { label: 'C', text: 'Energi ikat negatif menjadi positif seketika', distractorNote: 'Keliru: Tidak mengubah tanda energi ikat atom.' },
        { label: 'D', text: 'Konstanta Rydberg bernilai nol', distractorNote: 'Keliru: Konstanta Rydberg tidak berubah.' },
      ],
      correctIndex: 1,
      hint: 'Semakin singkat umur keadaan eksitasi (Δt kecil), semakin lebar ketidakpastian energinya (ΔE besar).',
      steps: [
        { title: 'Analisis relasi energi-waktu', detail: 'Δt terbatas menghasilkan ketidakpastian energi ΔE ≥ ℏ/(2Δt).' },
        { title: 'Efek pada spektrum', detail: 'Foton yang dipancarkan memiliki rentang energi ΔE sehingga garis spektrum melebar.' },
      ],
      quickTrick: 'Umur eksitasi pendek → spektrum energi melebar.',
      globalAccuracy: 73,
    },
    {
      id: 10,
      topic: 'Model Atom Bohr & De Broglie',
      difficulty: 'Menengah',
      prompt:
        'Menurut postulat kuantisasi momentum sudut Bohr, elektron hanya stabil pada lintasan stasioner dengan momentum sudut L memenuhi:',
      formula: 'L = m · v · r = n · ℏ',
      options: [
        { label: 'A', text: 'Kelipatan bulat dari ℏ = h / (2π)', distractorNote: 'Tepat: L = n · (h / 2π) dengan n = 1, 2, 3, ...' },
        { label: 'B', text: 'Kelipatan setengah bulat dari konstanta Stefan-Boltzmann', distractorNote: 'Keliru: Stefan-Boltzmann terkait radiasi benda hitam.' },
        { label: 'C', text: 'Selalu bernilai nol pada keadaan dasar n = 1', distractorNote: 'Keliru: Pada model Bohr, n = 1 memiliki L = 1·ℏ.' },
        { label: 'D', text: 'Kontinu untuk setiap jari-jari orbit r', distractorNote: 'Keliru: Inti model Bohr adalah kuantisasi diskret jari-jari dan momentum sudut.' },
      ],
      correctIndex: 0,
      hint: 'Keliling orbit 2πr harus memuat kelipatan bulat panjang gelombang de Broglie nλ.',
      steps: [
        { title: 'Syarat gelombang berdiri', detail: '2πr = n · λ = n · (h / mv)', formula: 'mvr = n · h/(2π)' },
      ],
      quickTrick: 'nλ = 2πr langsung menurunkan mvr = nℏ.',
      globalAccuracy: 90,
    },
    {
      id: 11,
      topic: 'Relativitas Khusus',
      difficulty: 'Lanjut',
      prompt:
        'Energi total relativistik sebuah partikel dinyatakan oleh E = γ m₀ c². Jika energi kinetik sebuah elektron sama dengan energi diamnya (E_k = m₀c²), berapakah nilai faktor Lorentz γ-nya?',
      formula: 'E_total = E₀ + E_k = γ · m₀c²',
      options: [
        { label: 'A', text: 'γ = 1', distractorNote: 'Keliru: γ = 1 berarti partikel diam (E_k = 0).' },
        { label: 'B', text: 'γ = √2', distractorNote: 'Keliru: E_k = (γ - 1)m₀c², bukan γ².' },
        { label: 'C', text: 'γ = 2', distractorNote: 'Tepat: E_k = (γ - 1)m₀c² = m₀c² ⇒ γ - 1 = 1 ⇒ γ = 2.' },
        { label: 'D', text: 'γ = 4', distractorNote: 'Keliru: Tidak ada pangkat dua pada rumus energi total linier terhadap γ.' },
      ],
      correctIndex: 2,
      hint: 'Gunakan E_k = (γ - 1) m₀ c².',
      steps: [
        { title: 'Tulis energi kinetik relativistik', detail: 'E_k = (γ - 1) · E₀' },
        { title: 'Substitusi E_k = E₀', detail: 'E₀ = (γ - 1) E₀ ⇒ γ - 1 = 1 ⇒ γ = 2', formula: 'γ = 2' },
      ],
      quickTrick: 'Energi kinetik = n × energi diam → γ = n + 1.',
      globalAccuracy: 82,
    },
    {
      id: 12,
      topic: 'Radiasi Benda Hitam',
      difficulty: 'Menengah',
      prompt:
        'Jika suhu mutlak suatu benda hitam sempurna dinaikkan dari 300 K menjadi 600 K, maka panjang gelombang pada intensitas radiasi maksimum (λ_max) berdasarkan Hukum Pergeseran Wien menjadi:',
      formula: 'λ_max · T = b (konstan)',
      options: [
        { label: 'A', text: '2 kali lebih panjang', distractorNote: 'Keliru: Suhu lebih tinggi menggeser puncak spektrum ke panjang gelombang lebih pendek (biru).' },
        { label: 'B', text: '1/2 kali lebih pendek', distractorNote: 'Tepat: Karena T menjadi 2T, maka λ_max menjadi 1/2 dari nilai awal.' },
        { label: 'C', text: '1/16 kali semula', distractorNote: 'Keliru: Pangkat 4 berlaku pada daya radiasi Stefan-Boltzmann, bukan λ_max.' },
        { label: 'D', text: 'Tetap konstan', distractorNote: 'Keliru: λ_max bergantung terbalik pada suhu mutlak T.' },
      ],
      correctIndex: 1,
      hint: 'Hukum Wien menyatakan hasil kali λ_max dan T selalu konstan (~2.898 × 10⁻³ m·K).',
      steps: [
        { title: 'Bandingkan kondisi 1 dan 2', detail: 'λ₁ T₁ = λ₂ T₂ ⇒ λ₂ = λ₁ (300 / 600) = 0.5 λ₁', formula: 'λ₂ = λ₁ / 2' },
      ],
      quickTrick: 'Makin panas → makin biru → λ makin kecil.',
      globalAccuracy: 89,
    },
    {
      id: 13,
      topic: 'Fisika Inti & Radioaktivitas',
      difficulty: 'Menengah',
      prompt:
        'Suatu isotop radioaktif memiliki waktu paruh 6 jam. Jika massa awal sampel adalah 64 gram, berapakah massa isotop yang tersisa setelah meluruh selama 24 jam?',
      formula: 'N(t) = N₀ · (1/2)^(t / T_1/2)',
      options: [
        { label: 'A', text: '16 gram', distractorNote: 'Keliru: 16 gram adalah sisa setelah 2 waktu paruh (12 jam).' },
        { label: 'B', text: '8 gram', distractorNote: 'Keliru: 8 gram adalah sisa setelah 3 waktu paruh (18 jam).' },
        { label: 'C', text: '4 gram', distractorNote: 'Tepat: 24 / 6 = 4 waktu paruh, sehingga 64 × (1/2)⁴ = 64 / 16 = 4 gram.' },
        { label: 'D', text: '2 gram', distractorNote: 'Keliru: 2 gram adalah sisa setelah 5 waktu paruh (30 jam).' },
      ],
      correctIndex: 2,
      hint: 'Hitung jumlah siklus waktu paruh n = t / T_½ terlebih dahulu.',
      steps: [
        { title: 'Hitung jumlah waktu paruh', detail: 'n = 24 jam / 6 jam = 4 kali peluruhan paruh.' },
        { title: 'Hitung massa sisa', detail: 'N = 64 × (1/2)⁴ = 64 / 16 = 4 gram', formula: 'N = 4 gram' },
      ],
      quickTrick: 'Bagi dua sebanyak 4 kali: 64 → 32 → 16 → 8 → 4.',
      globalAccuracy: 92,
    },
    {
      id: 14,
      topic: 'Efek Fotolistrik & Dualisme',
      difficulty: 'Menengah',
      prompt:
        'Sebuah sumber laser monokromatik memancarkan cahaya dengan panjang gelombang λ = 500 nm. Berapakah energi tiap foton yang dipancarkan jika konstanta h·c ≈ 1240 eV·nm?',
      formula: 'E = (h · c) / λ',
      options: [
        { label: 'A', text: '1.24 eV', distractorNote: 'Keliru: Itu untuk λ = 1000 nm (inframerah dekat).' },
        { label: 'B', text: '2.48 eV', distractorNote: 'Tepat: 1240 / 500 = 2.48 eV.' },
        { label: 'C', text: '3.10 eV', distractorNote: 'Keliru: 3.10 eV berkorespondensi dengan λ = 400 nm (ungu).' },
        { label: 'D', text: '4.96 eV', distractorNote: 'Keliru: 4.96 eV berkorespondensi dengan λ = 250 nm (UV).' },
      ],
      correctIndex: 1,
      hint: 'Langsung bagi 1240 eV·nm dengan panjang gelombang dalam nanometer.',
      steps: [
        { title: 'Gunakan pintasan satuan eV·nm', detail: 'hc ≈ 1240 eV·nm' },
        { title: 'Substitusi λ = 500 nm', detail: 'E = 1240 / 500 = 2.48 eV', formula: 'E = 2.48 eV' },
      ],
      quickTrick: 'Hafalkan hc ≈ 1240 eV·nm untuk menghitung energi foton dalam 3 detik!',
      globalAccuracy: 87,
    },
    {
      id: 15,
      topic: 'Model Atom Bohr & De Broglie',
      difficulty: 'Lanjut',
      prompt:
        'Dalam eksperimen celah ganda dengan berkas elektron tunggal (satu elektron ditembakkan per waktu), pola interferensi tetap muncul setelah ribuan elektron terkumpul di layar. Fenomena ini membuktikan bahwa:',
      formula: '|Ψ(x, t)|² = P(x, t)',
      options: [
        { label: 'A', text: 'Elektron saling bertabrakan di antara celah dan layar', distractorNote: 'Keliru: Elektron ditembakkan satu per satu sehingga tidak ada tabrakan antarelektron.' },
        { label: 'B', text: 'Fungsi gelombang probabilitas elektron berinterferensi melewati kedua celah', distractorNote: 'Tepat: Setiap elektron berperilaku sebagai gelombang probabilitas yang berinterferensi dengan dirinya sendiri.' },
        { label: 'C', text: 'Muatan elektron terbelah dua secara permanen', distractorNote: 'Keliru: Elektron terdeteksi sebagai titik utuh di layar dengan muatan e utuh.' },
        { label: 'D', text: 'Celah ganda memancarkan foton sekunder yang mendorong elektron', distractorNote: 'Keliru: Pola tetap terbentuk meski tanpa foton eksternal.' },
      ],
      correctIndex: 1,
      hint: 'Ingat interpretasi Born tentang fungsi gelombang Ψ dan sifat dualisme partikel-gelombang.',
      steps: [
        { title: 'Penembakan tunggal', detail: 'Tidak ada interaksi antar elektron karena ditembakkan satu per satu.' },
        { title: 'Superposisi gelombang', detail: 'Amplitudo probabilitas melalui celah 1 dan 2 berinterferensi membentuk distribusi peluang |Ψ₁ + Ψ₂|².' },
      ],
      quickTrick: 'Elektron merambat sebagai gelombang probabilitas, terdeteksi sebagai partikel titik.',
      globalAccuracy: 83,
    },
  ],
};

export const RECOMMENDED_DECKS: QuizDeck[] = [
  {
    id: 'deck-matematika-fourier',
    subjectId: 'subj-mat',
    categoryLabel: 'Bank Latihan Rekomendasi',
    title: 'Matematika Lanjut: Fourier & Kompleks',
    difficulty: 'Tingkat Lanjut',
    durationMinutes: 45,
    targetScore: 90,
    questions: [
      {
        id: 1,
        topic: 'Transformasi Fourier',
        difficulty: 'Lanjut',
        prompt:
          'Dalam deret Fourier suatu fungsi periodik ganjil f(-x) = -f(x) pada interval [-L, L], koefisien manakah yang PASTI bernilai nol?',
        formula: 'f(x) = a₀/2 + Σ [a_n cos(nπx/L) + b_n sin(nπx/L)]',
        options: [
          { label: 'A', text: 'Semua koefisien a₀ dan a_n bernilai nol', distractorNote: 'Tepat: Fungsi ganjil hanya tersusun dari suku sinus (b_n), sehingga semua suku cosinus dan konstan nol.' },
          { label: 'B', text: 'Semua koefisien b_n bernilai nol', distractorNote: 'Keliru: Itu berlaku untuk fungsi genap f(-x) = f(x).' },
          { label: 'C', text: 'Hanya a₀ yang nol, sedangkan a_n tak nol', distractorNote: 'Keliru: Integral fungsi ganjil × genap (cos) pada interval simetris selalu nol.' },
          { label: 'D', text: 'Baik a_n maupun b_n semuanya nol', distractorNote: 'Keliru: Maka fungsinya akan menjadi nol identik.' },
        ],
        correctIndex: 0,
        hint: 'Ingat sifat simetri: fungsi ganjil × fungsi genap = fungsi ganjil, dan integralnya pada [-L, L] adalah 0.',
        steps: [
          { title: 'Periksa paritas', detail: 'f(x) ganjil dan cos(nπx/L) genap.' },
          { title: 'Hitung integral simetris', detail: '∫_{-L}^{L} f(x) cos(nπx/L) dx = 0 → a_n = 0 dan a₀ = 0.', formula: 'a₀ = 0, a_n = 0' },
        ],
        quickTrick: 'Ganjil → Sinus saja (b_n); Genap → Cosinus & konstan (a₀, a_n).',
        globalAccuracy: 77,
      },
      {
        id: 2,
        topic: 'Bilangan Kompleks & Euler',
        difficulty: 'Menengah',
        prompt: 'Dengan menggunakan identitas Euler e^(iθ) = cos θ + i sin θ, nilai dari e^(iπ) + 1 adalah:',
        formula: 'e^(iπ) = cos(π) + i sin(π)',
        options: [
          { label: 'A', text: '2', distractorNote: 'Keliru: cos(π) = -1, bukan +1.' },
          { label: 'B', text: '0', distractorNote: 'Tepat: -1 + 0i + 1 = 0 (Identitas Euler).' },
          { label: 'C', text: 'i', distractorNote: 'Keliru: sin(π) = 0 sehingga komponen imajiner hilang.' },
          { label: 'D', text: '-1', distractorNote: 'Keliru: Lupa menambahkan + 1.' },
        ],
        correctIndex: 1,
        hint: 'Substitusi θ = π ke cos θ + i sin θ.',
        steps: [
          { title: 'Evaluasi fungsi trigonometri', detail: 'cos(π) = -1 dan sin(π) = 0.' },
          { title: 'Jumlahkan', detail: 'e^(iπ) + 1 = -1 + 1 = 0', formula: 'e^(iπ) + 1 = 0' },
        ],
        quickTrick: 'Identitas terindah matematika: e^(iπ) + 1 = 0.',
        globalAccuracy: 94,
      },
      {
        id: 3,
        topic: 'Deret Kompleks & Residu',
        difficulty: 'Lanjut',
        prompt: 'Nilai residu fungsi f(z) = 1 / (z - 3) pada kutub sederhana z = 3 adalah:',
        formula: 'Res(f, z₀) = lim(z → z₀) [(z - z₀) · f(z)]',
        options: [
          { label: 'A', text: '0', distractorNote: 'Keliru: Pembilang tidak bernilai nol.' },
          { label: 'B', text: '3', distractorNote: 'Keliru: 3 adalah letak kutub (pole), bukan nilai residunya.' },
          { label: 'C', text: '1', distractorNote: 'Tepat: (z - 3) · 1/(z - 3) = 1.' },
          { label: 'D', text: '2πi', distractorNote: 'Keliru: 2πi muncul setelah dikalikan pada Teorema Residu Cauchy untuk integral lintasan.' },
        ],
        correctIndex: 2,
        hint: 'Kalikan f(z) dengan (z - 3) lalu ambil limit z → 3.',
        steps: [
          { title: 'Rumus kutub sederhana', detail: 'Res(f, 3) = lim(z→3) (z - 3) / (z - 3) = 1', formula: 'Res = 1' },
        ],
        quickTrick: 'Residu 1/(z - a) di z = a selalu 1.',
        globalAccuracy: 81,
      },
    ],
  },
  {
    id: 'deck-kimia-organik',
    subjectId: 'subj-kim',
    categoryLabel: 'Bank Latihan Rekomendasi',
    title: 'Kimia Organik: Stereokimia & SN1/SN2',
    difficulty: 'Menengah',
    durationMinutes: 30,
    targetScore: 88,
    questions: [
      {
        id: 1,
        topic: 'Mekanisme SN2',
        difficulty: 'Menengah',
        prompt:
          'Pada reaksi substitusi nukleofilik bimolekuler (SN2) terhadap alkil halida kiral, bagaimana perubahan konfigurasi stereokimia produk utamanya?',
        formula: 'Laju SN2 = k · [Substrat] · [Nukleofil]',
        options: [
          { label: 'A', text: 'Rasemisasi 50:50 R dan S', distractorNote: 'Keliru: Rasemisasi terjadi pada mekanisme SN1 melalui zat antara karbokation planar.' },
          { label: 'B', text: 'Inversi konfigurasi penuh (Inversi Walden)', distractorNote: 'Tepat: Serangan nukleofil dari sisi belakang (backside attack) membalik konfigurasi.' },
          { label: 'C', text: 'Retensi konfigurasi 100%', distractorNote: 'Keliru: Retensi penuh tidak terjadi pada reaksi SN2 tunggal.' },
          { label: 'D', text: 'Terbentuk alkena melalui eliminasi β', distractorNote: 'Keliru: Itu adalah reaksi E1/E2.' },
        ],
        correctIndex: 1,
        hint: 'Ingat arah datang nukleofil pada reaksi satu tahap SN2.',
        steps: [
          { title: 'Serangan serentak', detail: 'Nukleofil menyerang dari arah 180° berlawanan dengan gugus pergi.' },
          { title: 'Hasil stereokimia', detail: 'Konfigurasi tetrahedral terbalik seperti payung tertiup angin (Inversi Walden).' },
        ],
        quickTrick: 'SN2 = 1 tahap, serangan belakang → Inversi Walden.',
        globalAccuracy: 85,
      },
      {
        id: 2,
        topic: 'Kestabilan Karbokation (SN1)',
        difficulty: 'Menengah',
        prompt: 'Manakah urutan kestabilan karbokation yang benar untuk menentukan laju reaksi SN1?',
        formula: 'SN1: Laju = k · [Alkil Halida]',
        options: [
          { label: 'A', text: 'Metil > Primer (1°) > Sekunder (2°) > Tersier (3°)', distractorNote: 'Keliru: Urutan tersebut terbalik dengan kestabilan hiperkonjugasi.' },
          { label: 'B', text: 'Tersier (3°) > Sekunder (2°) > Primer (1°) > Metil', distractorNote: 'Tepat: Efek induktif dan hiperkonjugasi tiga gugus alkil menstabilkan muatan positif.' },
          { label: 'C', text: 'Primer (1°) > Tersier (3°) > Sekunder (2°)', distractorNote: 'Keliru: Karbokation primer sangat tidak stabil.' },
          { label: 'D', text: 'Semua karbokation memiliki kestabilan identik', distractorNote: 'Keliru: Substituen alkil memengaruhi kestabilan secara signifikan.' },
        ],
        correctIndex: 1,
        hint: 'Semakin banyak gugus alkil pendonor elektron di sekitar C⁺, semakin stabil karbokationnya.',
        steps: [
          { title: 'Hiperkonjugasi', detail: 'Gugus alkil menyumbangkan kerapatan elektron ke orbital p kosong pada C⁺.' },
          { title: 'Kesimpulan', detail: 'Karbokation 3° paling mudah terbentuk pada reaksi SN1.' },
        ],
        quickTrick: 'SN1 suka 3° (karbokation stabil); SN2 suka metil / 1° (minim halangan sterik).',
        globalAccuracy: 91,
      },
      {
        id: 3,
        topic: 'Pelarut Reaksi Substitusi',
        difficulty: 'Menengah',
        prompt: 'Pelarut manakah yang paling optimal untuk mempercepat reaksi SN2?',
        formula: 'Pelarut Polar Aprotik (DMSO, Aseton, DMF)',
        options: [
          { label: 'A', text: 'Air (H₂O)', distractorNote: 'Keliru: Air adalah pelarut polar protik yang mensolvasi nukleofil dan menurunkan laju SN2.' },
          { label: 'B', text: 'Etanol (CH₃CH₂OH)', distractorNote: 'Keliru: Etanol memiliki ikatan O–H sehingga bersifat protik (cocok untuk SN1).' },
          { label: 'C', text: 'Dimetil sulfoksida (DMSO)', distractorNote: 'Tepat: DMSO bersifat polar aprotik sehingga tidak mengikat nukleofil melalui ikatan hidrogen.' },
          { label: 'D', text: 'Heksana (C₆H₁₄)', distractorNote: 'Keliru: Heksana nonpolar tidak dapat melarutkan nukleofil ionik.' },
        ],
        correctIndex: 2,
        hint: 'Cari pelarut polar yang TIDAK memiliki atom H terikat pada O atau N (aprotik).',
        steps: [
          { title: 'Identifikasi sifat pelarut', detail: 'DMSO tidak memiliki gugus -OH atau -NH.' },
          { title: 'Efek pada nukleofil', detail: 'Nukleofil tetap "telanjang" dan sangat reaktif untuk serangan SN2.' },
        ],
        quickTrick: 'SN2 → Polar Aprotik (Aseton, DMSO); SN1 → Polar Protik (H₂O, Alkohol).',
        globalAccuracy: 80,
      },
    ],
  },
];

export const FOCUS_TRACKS: FocusTrack[] = [
  {
    id: 'track-stargaze',
    title: 'Stargaze',
    badge: 'LO-FI',
    artist: 'Lo-Fi Study Beats • AI Synth Hub',
    playlist: 'Deep Focus & Study',
    coverUrl: '/src/assets/images/lofi_stargaze_cover_1796131074966.jpg',
    durationSeconds: 252, // 04:12
    baseFreqs: [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 349.23],
    ],
    lyrics: [
      'Midnight breezes sweep through neon glass',
      'Silent minds orbiting distant skies',
      'Focus locks in, leaving shadows behind',
      'Pages turning softly under starlight glow',
      'Every equation settles into quiet clarity',
    ],
  },
  {
    id: 'track-midnight-calculus',
    title: 'Midnight Calculus',
    badge: 'AMBIENT',
    artist: 'Rainy Library • Binaural 40Hz',
    playlist: 'Deep Focus & Study',
    coverUrl: '/src/assets/images/lofi_midnight_calculus_1796131075756.jpg',
    durationSeconds: 218, // 03:38
    baseFreqs: [
      [293.66, 349.23, 440.0, 523.25],
      [246.94, 293.66, 392.0, 440.0],
      [220.0, 261.63, 329.63, 440.0],
      [196.0, 246.94, 293.66, 392.0],
    ],
    lyrics: [
      'Soft rain tapping on the library pane',
      'Ink traces curves across the grid',
      'Deep alpha waves steady the breath',
      'Time slows down in the amber lamp glow',
    ],
  },
  {
    id: 'track-quantum-drift',
    title: 'Quantum Drift',
    badge: 'SYNTH',
    artist: 'Twilight Rooftop • Chillwave',
    playlist: 'Deep Focus & Study',
    coverUrl: '/src/assets/images/lofi_quantum_drift_1796131076218.jpg',
    durationSeconds: 234, // 03:54
    baseFreqs: [
      [246.94, 311.13, 369.99, 440.0],
      [220.0, 277.18, 329.63, 415.3],
      [196.0, 246.94, 293.66, 369.99],
      [164.81, 207.65, 246.94, 329.63],
    ],
    lyrics: [
      'City lights shimmer past the dusk horizon',
      'Wavefunctions settle into calm resonance',
      'One step further toward mastery tonight',
      'Breathe in, solve cleanly, drift forward',
    ],
  },
];

export const WEEKLY_DAYS = [
  { key: 'sen', label: 'Sen' },
  { key: 'sel', label: 'Sel' },
  { key: 'rab', label: 'Rab' },
  { key: 'kam', label: 'Kam' },
  { key: 'jum', label: 'Jum' },
  { key: 'sab', label: 'Sab' },
  { key: 'min', label: 'Min' },
] as const;
