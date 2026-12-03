import { useMemo, useState } from 'react';
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import type { StudyMaterial, SubjectGrade } from '../types';
import { isGoogleDocsConfigured, syncStudyMaterialToGoogleDocs } from '../utils/googleDocs';
import { Icon } from './Icon';
import { StudyAiPanel } from './StudyAiPanel';

interface MateriTabProps {
  materials: StudyMaterial[];
  subjects: SubjectGrade[];
  onMaterialsChange: Dispatch<SetStateAction<StudyMaterial[]>>;
}

interface MaterialDraft {
  subject: string;
  chapter: string;
  title: string;
  summary: string;
}

const EMPTY_DRAFT: MaterialDraft = { subject: '', chapter: '', title: '', summary: '' };

export function MateriTab({ materials, subjects, onMaterialsChange }: MateriTabProps) {
  const [draft, setDraft] = useState<MaterialDraft>(EMPTY_DRAFT);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [subjectFilter, setSubjectFilter] = useState('Semua mapel');
  const [search, setSearch] = useState('');
  const [busyMaterialId, setBusyMaterialId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const subjectNames = useMemo(
    () => [...new Set([...subjects.map((subject) => subject.name), ...materials.map((material) => material.subject)])]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'id')),
    [materials, subjects],
  );
  const visibleMaterials = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('id-ID');
    return [...materials]
      .filter((material) => subjectFilter === 'Semua mapel' || material.subject === subjectFilter)
      .filter((material) => !query || [
        material.subject,
        material.chapter,
        material.title,
        material.summary,
      ].some((value) => value.toLocaleLowerCase('id-ID').includes(query)))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [materials, search, subjectFilter]);

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanDraft = {
      subject: draft.subject.trim(),
      chapter: draft.chapter.trim(),
      title: draft.title.trim(),
      summary: draft.summary.trim(),
    };
    if (!cleanDraft.subject || !cleanDraft.chapter || !cleanDraft.title || !cleanDraft.summary) {
      setErrorMessage('Lengkapi mata pelajaran, bab, judul, dan rangkuman.');
      return;
    }

    const updatedAt = new Date().toISOString();
    if (editingId) {
      onMaterialsChange((previous) => previous.map((material) =>
        material.id === editingId
          ? { ...material, ...cleanDraft, updatedAt }
          : material,
      ));
    } else {
      onMaterialsChange((previous) => [{
        id: crypto.randomUUID(),
        ...cleanDraft,
        updatedAt,
      }, ...previous]);
    }
    setDraft(EMPTY_DRAFT);
    setEditingId(null);
    setErrorMessage(null);
  };

  const handleEdit = (material: StudyMaterial) => {
    setEditingId(material.id);
    setDraft({
      subject: material.subject,
      chapter: material.chapter,
      title: material.title,
      summary: material.summary,
    });
    setErrorMessage(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = (material: StudyMaterial) => {
    if (!window.confirm(`Hapus materi "${material.title}" dari Light? Dokumen Google Docs tidak ikut dihapus.`)) return;
    onMaterialsChange((previous) => previous.filter((item) => item.id !== material.id));
  };

  const handleGoogleDocsSync = async (material: StudyMaterial) => {
    setBusyMaterialId(material.id);
    setErrorMessage(null);
    try {
      const doc = await syncStudyMaterialToGoogleDocs(material);
      onMaterialsChange((previous) => previous.map((item) =>
        item.id === material.id
          ? { ...item, googleDocId: doc.id, googleDocUrl: doc.url, updatedAt: new Date().toISOString() }
          : item,
      ));
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : 'Google Docs gagal disinkronkan.');
    } finally {
      setBusyMaterialId(null);
    }
  };

  return (
    <div className="flex w-full flex-col gap-5">
      <header className="light-tab-heading rounded-3xl bg-gradient-to-br from-primary-fixed via-surface-container-lowest to-secondary-container/70 p-5 shadow-sm sm:p-7">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-on-primary shadow-sm">
            <Icon name="auto_stories" className="text-[25px]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Pusat belajar</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-on-surface sm:text-3xl">Materi tersusun rapi</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-on-surface-variant">
              Simpan rangkuman per mata pelajaran dan bab, lalu buat atau perbarui dokumennya di Google Docs.
            </p>
          </div>
        </div>
      </header>

      <StudyAiPanel subjects={subjects} onMaterialsChange={onMaterialsChange} />

      <form onSubmit={handleSave} className="light-material-card rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-on-surface">{editingId ? 'Edit materi' : 'Tambah materi'}</h2>
            <p className="mt-1 text-xs text-on-surface-variant">Materi disimpan pribadi pada akunmu.</p>
          </div>
          {editingId && (
            <button type="button" onClick={() => { setEditingId(null); setDraft(EMPTY_DRAFT); }} className="min-h-11 rounded-xl px-3 text-sm font-semibold text-on-surface-variant hover:bg-surface-container-low">
              Batal
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-on-surface-variant">
            Mata pelajaran
            <input
              list="light-subjects"
              maxLength={100}
              value={draft.subject}
              onChange={(event) => setDraft((previous) => ({ ...previous, subject: event.target.value }))}
              placeholder="Contoh: Biologi"
              className="min-h-11 rounded-xl border border-outline-variant bg-surface px-3 text-base text-on-surface outline-none focus:border-primary"
              required
            />
            <datalist id="light-subjects">
              {subjectNames.map((subject) => <option key={subject} value={subject} />)}
            </datalist>
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-on-surface-variant">
            Bab / topik
            <input
              maxLength={120}
              value={draft.chapter}
              onChange={(event) => setDraft((previous) => ({ ...previous, chapter: event.target.value }))}
              placeholder="Contoh: Bab 4 — Genetika"
              className="min-h-11 rounded-xl border border-outline-variant bg-surface px-3 text-base text-on-surface outline-none focus:border-primary"
              required
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-on-surface-variant sm:col-span-2">
            Judul materi
            <input
              maxLength={160}
              value={draft.title}
              onChange={(event) => setDraft((previous) => ({ ...previous, title: event.target.value }))}
              placeholder="Contoh: Ringkasan pewarisan sifat"
              className="min-h-11 rounded-xl border border-outline-variant bg-surface px-3 text-base text-on-surface outline-none focus:border-primary"
              required
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-on-surface-variant sm:col-span-2">
            Rangkuman
            <textarea
              maxLength={180000}
              rows={6}
              value={draft.summary}
              onChange={(event) => setDraft((previous) => ({ ...previous, summary: event.target.value }))}
              placeholder="Tulis atau tempel rangkuman materi di sini…"
              className="min-h-36 resize-y rounded-xl border border-outline-variant bg-surface px-3 py-3 text-base leading-6 text-on-surface outline-none focus:border-primary"
              required
            />
          </label>
        </div>
        {errorMessage && <p role="alert" className="mt-3 rounded-xl bg-error-container px-3 py-2.5 text-sm text-on-error-container">{errorMessage}</p>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-on-surface-variant">
            {isGoogleDocsConfigured() ? 'Google Docs siap dihubungkan saat membuat dokumen.' : 'Google Docs perlu VITE_GOOGLE_CLIENT_ID dari Google Cloud.'}
          </p>
          <button type="submit" className="min-h-11 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary shadow-sm transition hover:bg-primary-container active:scale-[0.98]">
            <span className="inline-flex items-center gap-2"><Icon name="save" />{editingId ? 'Simpan perubahan' : 'Simpan materi'}</span>
          </button>
        </div>
      </form>

      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Cari materi</span>
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari mapel, bab, atau rangkuman"
              className="min-h-11 w-full rounded-xl border border-outline-variant bg-surface-container-lowest pl-10 pr-3 text-base text-on-surface outline-none focus:border-primary"
            />
          </label>
          <label className="sm:w-56">
            <span className="sr-only">Filter mata pelajaran</span>
            <select
              value={subjectFilter}
              onChange={(event) => setSubjectFilter(event.target.value)}
              className="min-h-11 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-base text-on-surface outline-none focus:border-primary"
            >
              <option>Semua mapel</option>
              {subjectNames.map((subject) => <option key={subject}>{subject}</option>)}
            </select>
          </label>
        </div>

        {visibleMaterials.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-lowest p-8 text-center">
            <Icon name="menu_book" className="text-3xl text-primary" />
            <h2 className="mt-2 text-base font-bold text-on-surface">{materials.length ? 'Materi tidak ditemukan' : 'Belum ada materi tersimpan'}</h2>
            <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-on-surface-variant">
              Tambahkan mapel, bab, dan rangkuman. Setelah dihubungkan, setiap materi bisa dibuat sebagai Google Doc.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {visibleMaterials.map((material) => (
              <article key={material.id} className="light-material-card rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-4 shadow-sm sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wide text-primary">{material.subject} <span className="text-on-surface-variant">· {material.chapter}</span></p>
                    <h2 className="mt-1 text-lg font-bold leading-snug text-on-surface">{material.title}</h2>
                  </div>
                  <span className="shrink-0 rounded-full bg-primary-fixed px-2.5 py-1 text-[11px] font-semibold text-primary">
                    {new Date(material.updatedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                  </span>
                </div>
                <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-on-surface-variant line-clamp-5">{material.summary}</p>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-outline-variant/50 pt-3">
                  <button type="button" onClick={() => handleEdit(material)} className="min-h-10 rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-on-surface transition hover:bg-surface-container-high">
                    <span className="inline-flex items-center gap-1.5"><Icon name="edit" />Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleGoogleDocsSync(material)}
                    disabled={busyMaterialId === material.id || !isGoogleDocsConfigured()}
                    className="min-h-10 rounded-xl bg-primary-fixed px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary-fixed-dim disabled:cursor-not-allowed disabled:opacity-50"
                    title={isGoogleDocsConfigured() ? undefined : 'Konfigurasikan VITE_GOOGLE_CLIENT_ID terlebih dahulu'}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Icon name={busyMaterialId === material.id ? 'progress_activity' : 'description'} />
                      {busyMaterialId === material.id ? 'Menyinkronkan…' : material.googleDocUrl ? 'Sinkronkan Google Doc' : 'Buat Google Doc'}
                    </span>
                  </button>
                  {material.googleDocUrl && (
                    <a href={material.googleDocUrl} target="_blank" rel="noreferrer" className="min-h-10 rounded-xl px-3 py-2 text-xs font-semibold text-primary hover:bg-primary-fixed">
                      <span className="inline-flex items-center gap-1.5"><Icon name="open_in_new" />Buka Docs</span>
                    </a>
                  )}
                  <button type="button" onClick={() => handleDelete(material)} aria-label={`Hapus ${material.title}`} className="ml-auto min-h-10 rounded-xl px-3 py-2 text-xs font-semibold text-error hover:bg-error-container">
                    <span className="inline-flex items-center gap-1.5"><Icon name="delete" />Hapus</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
