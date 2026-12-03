import { useEffect, useMemo, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { StudyMaterial, SubjectGrade } from '../types';
import { apiFetch } from '../utils/apiFetch';
import { downloadStudyGuideDocx, printStudyGuide } from '../utils/exportDocument';
import { Icon } from './Icon';

interface StudyAiPanelProps {
  subjects: SubjectGrade[];
  onMaterialsChange: Dispatch<SetStateAction<StudyMaterial[]>>;
}

interface OutlineSection {
  heading: string;
  focusPoints: string[];
}

interface StudyGuideOutline {
  title: string;
  sections: OutlineSection[];
  targetPages: number;
}

type BusyAction = 'idle' | 'outline' | 'sections' | 'transcription';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function postJson(path: string, payload: unknown, signal?: AbortSignal): Promise<unknown> {
  const response = await apiFetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new Error('Respons server tidak dapat dibaca. Coba lagi.');
  }
  if (!response.ok) {
    const message = isRecord(data) && typeof data.error === 'string'
      ? data.error
      : 'Permintaan AI gagal diproses.';
    throw new Error(message);
  }
  return data;
}

function isOutline(value: unknown): value is StudyGuideOutline {
  return (
    isRecord(value) &&
    typeof value.title === 'string' &&
    typeof value.targetPages === 'number' &&
    Array.isArray(value.sections) &&
    value.sections.every((section) =>
      isRecord(section) &&
      typeof section.heading === 'string' &&
      Array.isArray(section.focusPoints) &&
      section.focusPoints.every((point) => typeof point === 'string'),
    )
  );
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('File tidak dapat dibaca di perangkat ini.'));
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Format file tidak dapat dibaca.'));
        return;
      }
      const separator = reader.result.indexOf(',');
      if (separator < 0) {
        reject(new Error('Data file tidak valid.'));
        return;
      }
      resolve(reader.result.slice(separator + 1));
    };
    reader.readAsDataURL(file);
  });
}

const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_MATERIAL_CHARS = 180_000;

export function StudyAiPanel({ subjects, onMaterialsChange }: StudyAiPanelProps) {
  const [subject, setSubject] = useState('');
  const [blueprint, setBlueprint] = useState('');
  const [targetPages, setTargetPages] = useState(12);
  const [outline, setOutline] = useState<StudyGuideOutline | null>(null);
  const [completedSections, setCompletedSections] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<BusyAction>('idle');
  const [activeSection, setActiveSection] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const generatedContent = useMemo(() => {
    if (!outline) return '';
    return outline.sections
      .map((section, index) => {
        const content = completedSections[index];
        return content ? `## ${section.heading}\n\n${content}` : '';
      })
      .filter(Boolean)
      .join('\n\n');
  }, [completedSections, outline]);

  const handleCreateOutline = async () => {
    setErrorMessage(null);
    if (!subject.trim() || blueprint.trim().length < 20) {
      setErrorMessage('Isi mata pelajaran dan kisi-kisi minimal 20 karakter.');
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy('outline');
    setOutline(null);
    setCompletedSections({});
    try {
      const data = await postJson('/api/study-guide/outline', {
        subject: subject.trim(),
        blueprint: blueprint.trim(),
        targetPages,
      }, controller.signal);
      if (!isOutline(data)) throw new Error('Format kerangka AI tidak valid. Coba buat kerangka lagi.');
      setOutline(data);
    } catch (error: unknown) {
      setErrorMessage(controller.signal.aborted
        ? 'Pembuatan kerangka dibatalkan.'
        : error instanceof Error ? error.message : 'Kerangka tidak dapat dibuat.');
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
      setBusy('idle');
    }
  };

  const handleGenerateSections = async () => {
    if (!outline) return;
    setErrorMessage(null);
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy('sections');

    const missingSections = outline.sections
      .map((section, index) => ({ section, index }))
      .filter(({ index }) => !completedSections[index]);
    const targetWords = Math.max(100, Math.min(1500, Math.round((outline.targetPages * 250) / outline.sections.length)));
    let completedCount = Object.keys(completedSections).length;

    try {
      for (const { section, index } of missingSections) {
        if (controller.signal.aborted) break;
        setActiveSection(index + 1);
        const data = await postJson('/api/study-guide/section', {
          subject: subject.trim(),
          blueprint: blueprint.trim(),
          heading: section.heading,
          focusPoints: section.focusPoints,
          targetWords,
        }, controller.signal);
        if (!isRecord(data) || typeof data.content !== 'string' || !data.content.trim()) {
          throw new Error(`Bagian "${section.heading}" tidak menghasilkan materi yang valid.`);
        }
        const sectionContent = data.content;
        setCompletedSections((previous) => ({ ...previous, [index]: sectionContent }));
        completedCount += 1;
      }
      if (controller.signal.aborted) {
        setErrorMessage(`Pembuatan dihentikan. ${completedCount} dari ${outline.sections.length} bagian sudah tersimpan.`);
      }
    } catch (error: unknown) {
      setErrorMessage(controller.signal.aborted
        ? `Pembuatan dihentikan. ${completedCount} dari ${outline.sections.length} bagian sudah tersimpan.`
        : error instanceof Error ? error.message : 'Materi tidak dapat dibuat.');
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
      setBusy('idle');
    }
  };

  const handleTranscribe = async () => {
    setErrorMessage(null);
    setTranscript('');
    if (!selectedFile) {
      setErrorMessage('Pilih PDF atau gambar terlebih dahulu.');
      return;
    }
    if (!ACCEPTED_TYPES.includes(selectedFile.type)) {
      setErrorMessage('Format yang didukung: PDF, JPG, PNG, atau WEBP.');
      return;
    }
    if (selectedFile.size > MAX_FILE_BYTES) {
      setErrorMessage('Ukuran file maksimal 5 MB.');
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy('transcription');
    try {
      const fileBase64 = await readFileAsBase64(selectedFile);
      const data = await postJson('/api/pdf/transcribe', {
        fileBase64,
        mimeType: selectedFile.type,
      }, controller.signal);
      if (!isRecord(data) || typeof data.transcript !== 'string' || !data.transcript.trim()) {
        throw new Error('AI tidak menghasilkan transkrip yang valid.');
      }
      setTranscript(data.transcript);
    } catch (error: unknown) {
      setErrorMessage(controller.signal.aborted
        ? 'Transkripsi dibatalkan.'
        : error instanceof Error ? error.message : 'File tidak dapat ditranskripsikan.');
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
      setBusy('idle');
    }
  };

  const handleSaveMaterial = () => {
    if (!outline || !generatedContent) return;
    if (generatedContent.length > MAX_MATERIAL_CHARS) {
      setErrorMessage('Modul terlalu besar untuk disimpan sebagai satu materi. Unduh DOCX/PDF atau buat modul dengan target lebih kecil.');
      return;
    }
    onMaterialsChange((previous) => [{
      id: crypto.randomUUID(),
      subject: subject.trim(),
      chapter: 'Modul kisi-kisi',
      title: outline.title,
      summary: generatedContent,
      updatedAt: new Date().toISOString(),
    }, ...previous]);
    setErrorMessage(null);
  };

  const handleSaveTranscript = () => {
    if (!transcript) return;
    if (transcript.length > MAX_MATERIAL_CHARS) {
      setErrorMessage('Transkrip terlalu besar untuk disimpan sebagai satu materi. Unduh DOCX/PDF untuk menyimpannya.');
      return;
    }
    const fileLabel = selectedFile?.name.replace(/\.[^.]+$/, '') || 'Dokumen';
    onMaterialsChange((previous) => [{
      id: crypto.randomUUID(),
      subject: subject.trim() || 'Transkrip',
      chapter: 'Transkrip dokumen',
      title: `Transkrip — ${fileLabel}`.slice(0, 160),
      summary: transcript,
      updatedAt: new Date().toISOString(),
    }, ...previous]);
    setErrorMessage(null);
  };

  const cancelCurrentAction = () => controllerRef.current?.abort();

  return (
    <section className="light-material-card rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-4 shadow-sm sm:p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-primary">
          <Icon name="auto_awesome" />
        </div>
        <div>
          <h2 className="text-base font-bold text-on-surface">AI belajar</h2>
          <p className="mt-1 text-sm leading-6 text-on-surface-variant">
            Susun modul bertahap dari kisi-kisi atau transkripsikan PDF/gambar soal. Hasil AI tetap perlu diperiksa ulang.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <div className="rounded-2xl bg-surface-container-low p-4">
          <h3 className="font-bold text-on-surface">Buat modul dari kisi-kisi</h3>
          <div className="mt-3 grid gap-3">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-on-surface-variant">
              Mata pelajaran
              <input
                list="light-ai-subjects"
                maxLength={120}
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                placeholder="Contoh: Biologi"
                className="min-h-11 rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-base text-on-surface outline-none focus:border-primary"
              />
              <datalist id="light-ai-subjects">
                {subjects.map((item) => <option key={item.id} value={item.name} />)}
              </datalist>
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-on-surface-variant">
              Kisi-kisi / cakupan materi
              <textarea
                rows={5}
                maxLength={20_000}
                value={blueprint}
                onChange={(event) => setBlueprint(event.target.value)}
                placeholder="Tempel kisi-kisi, tujuan pembelajaran, atau daftar topik…"
                className="min-h-32 resize-y rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-3 text-base leading-6 text-on-surface outline-none focus:border-primary"
              />
              <span className="font-normal">{blueprint.length.toLocaleString('id-ID')} / 20.000 karakter</span>
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-on-surface-variant">
              Target panjang modul
              <select
                value={targetPages}
                onChange={(event) => setTargetPages(Number(event.target.value))}
                className="min-h-11 rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-base text-on-surface outline-none focus:border-primary"
              >
                {[6, 12, 24, 36, 54].map((pageCount) => <option key={pageCount} value={pageCount}>Sekitar {pageCount} halaman</option>)}
              </select>
              <span className="font-normal">Dibuat per bagian; panjang akhir bergantung pada model AI dan perlu ditinjau.</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCreateOutline()}
                disabled={busy !== 'idle'}
                className="min-h-11 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-on-primary disabled:opacity-50"
              >
                {busy === 'outline' ? 'Membuat kerangka…' : 'Buat kerangka'}
              </button>
              {outline && (
                <button
                  type="button"
                  onClick={() => void handleGenerateSections()}
                  disabled={busy !== 'idle' || Object.keys(completedSections).length === outline.sections.length}
                  className="min-h-11 rounded-xl bg-primary-fixed px-4 py-2 text-sm font-bold text-primary disabled:opacity-50"
                >
                  {busy === 'sections'
                    ? `Menyusun bagian ${activeSection}…`
                    : Object.keys(completedSections).length ? 'Lanjutkan modul' : `Susun ${outline.sections.length} bagian`}
                </button>
              )}
              {busy !== 'idle' && (
                <button type="button" onClick={cancelCurrentAction} className="min-h-11 rounded-xl px-3 py-2 text-sm font-semibold text-error hover:bg-error-container">
                  Batalkan
                </button>
              )}
            </div>
            {outline && (
              <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-3">
                <p className="font-bold text-on-surface">{outline.title}</p>
                <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-on-surface-variant">
                  {outline.sections.map((section, index) => (
                    <li key={`${section.heading}-${index}`}>
                      {section.heading}{completedSections[index] ? ' · selesai' : ''}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-surface-container-low p-4">
          <h3 className="font-bold text-on-surface">Transkrip PDF / gambar soal</h3>
          <p className="mt-1 text-sm leading-6 text-on-surface-variant">
            OCR akan mempertahankan urutan dan menandai bagian yang tidak terbaca, bukan menjawab soal.
          </p>
          <div className="mt-3 flex flex-col gap-3">
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
              onChange={(event) => {
                setSelectedFile(event.target.files?.[0] ?? null);
                setTranscript('');
                setErrorMessage(null);
              }}
              className="min-h-11 w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-2 text-sm text-on-surface file:mr-3 file:rounded-lg file:border-0 file:bg-primary-fixed file:px-3 file:py-2 file:text-xs file:font-bold file:text-primary"
            />
            <p className="text-xs text-on-surface-variant">
              {selectedFile ? `${selectedFile.name} · ${(selectedFile.size / 1024 / 1024).toFixed(2)} MB` : 'Maksimal 5 MB. PDF maksimal 10 halaman per proses.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleTranscribe()}
                disabled={busy !== 'idle'}
                className="min-h-11 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-on-primary disabled:opacity-50"
              >
                {busy === 'transcription' ? 'Mentranskripsikan…' : 'Transkripsikan'}
              </button>
              {busy === 'transcription' && (
                <button type="button" onClick={cancelCurrentAction} className="min-h-11 rounded-xl px-3 py-2 text-sm font-semibold text-error hover:bg-error-container">
                  Batalkan
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {errorMessage && (
        <p role="alert" className="mt-4 rounded-xl bg-error-container px-3 py-2.5 text-sm text-on-error-container">{errorMessage}</p>
      )}

      {generatedContent && (
        <section className="mt-5 rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-on-surface">Pratinjau modul</h3>
              <p className="mt-1 text-xs text-on-surface-variant">
                {Object.keys(completedSections).length} dari {outline?.sections.length} bagian · {(generatedContent.length).toLocaleString('id-ID')} karakter
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void downloadStudyGuideDocx(outline?.title ?? 'Modul belajar', generatedContent).catch((error: unknown) => setErrorMessage(error instanceof Error ? error.message : 'DOCX gagal dibuat.'))} className="min-h-10 rounded-xl bg-primary-fixed px-3 py-2 text-xs font-bold text-primary">
                Unduh DOCX
              </button>
              <button type="button" onClick={() => { try { printStudyGuide(outline?.title ?? 'Modul belajar', generatedContent); } catch (error: unknown) { setErrorMessage(error instanceof Error ? error.message : 'PDF gagal disiapkan.'); } }} className="min-h-10 rounded-xl bg-surface-container-low px-3 py-2 text-xs font-bold text-on-surface">
                Cetak / simpan PDF
              </button>
              <button type="button" onClick={handleSaveMaterial} className="min-h-10 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-on-primary">
                Simpan ke Materi
              </button>
            </div>
          </div>
          <pre className="mt-4 max-h-[34rem] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-surface-container-low p-4 text-sm leading-6 text-on-surface">{generatedContent}</pre>
        </section>
      )}

      {transcript && (
        <section className="mt-5 rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-on-surface">Hasil transkrip</h3>
              <p className="mt-1 text-xs text-on-surface-variant">Periksa kembali nama, rumus, simbol, dan bagian bertanda [tidak terbaca].</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void downloadStudyGuideDocx('Transkrip soal', transcript).catch((error: unknown) => setErrorMessage(error instanceof Error ? error.message : 'DOCX gagal dibuat.'))} className="min-h-10 rounded-xl bg-primary-fixed px-3 py-2 text-xs font-bold text-primary">
                Unduh DOCX
              </button>
              <button type="button" onClick={() => { try { printStudyGuide('Transkrip soal', transcript); } catch (error: unknown) { setErrorMessage(error instanceof Error ? error.message : 'PDF gagal disiapkan.'); } }} className="min-h-10 rounded-xl bg-surface-container-low px-3 py-2 text-xs font-bold text-on-surface">
                Cetak / simpan PDF
              </button>
              <button type="button" onClick={handleSaveTranscript} className="min-h-10 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-on-primary">
                Simpan ke Materi
              </button>
            </div>
          </div>
          <pre className="mt-4 max-h-[34rem] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-surface-container-low p-4 text-sm leading-6 text-on-surface">{transcript}</pre>
        </section>
      )}
    </section>
  );
}
