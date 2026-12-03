import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { Icon } from './Icon';

type FormMode = 'signin' | 'signup' | 'forgot';

export function AuthScreen() {
  const {
    configurationError,
    recoveringPassword,
    signIn,
    signUp,
    sendPasswordReset,
    updatePassword,
    finishPasswordRecovery,
  } = useAuth();
  const [mode, setMode] = useState<FormMode>('signin');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [passwordUpdated, setPasswordUpdated] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const configured = isSupabaseConfigured() && !configurationError;
  const isRecovery = recoveringPassword;
  const showSignup = mode === 'signup' && !isRecovery;
  const showForgot = mode === 'forgot' && !isRecovery;

  const changeMode = (nextMode: FormMode) => {
    setMode(nextMode);
    setErrorMessage(null);
    setNotice(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setNotice(null);

    if (!configured) {
      setErrorMessage(configurationError || 'Konfigurasi Supabase belum tersedia.');
      return;
    }

    if (showSignup) {
      const cleanName = name.trim();
      const cleanPhone = phone.trim();
      if (!cleanName || cleanName.length > 80) {
        setErrorMessage('Masukkan nama lengkap (maksimal 80 karakter).');
        return;
      }
      if (!/^\+?[0-9 ()-]{8,20}$/.test(cleanPhone)) {
        setErrorMessage('Masukkan nomor telepon yang valid, termasuk kode negara bila ada.');
        return;
      }
      if (password.length < 12) {
        setErrorMessage('Kata sandi harus memiliki minimal 12 karakter.');
        return;
      }
      if (password !== passwordConfirm) {
        setErrorMessage('Konfirmasi kata sandi tidak cocok.');
        return;
      }
      if (!privacyAccepted) {
        setErrorMessage('Konfirmasi penyimpanan data akun dan belajar terlebih dahulu.');
        return;
      }
    } else if (isRecovery) {
      if (password.length < 12) {
        setErrorMessage('Kata sandi baru harus memiliki minimal 12 karakter.');
        return;
      }
      if (password !== passwordConfirm) {
        setErrorMessage('Konfirmasi kata sandi tidak cocok.');
        return;
      }
    }

    setBusy(true);
    try {
      if (showSignup) {
        const needsEmailConfirmation = await signUp({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          password,
        });
        if (needsEmailConfirmation) {
          setNotice('Akun dibuat. Periksa email untuk verifikasi sebelum masuk.');
          setMode('signin');
          setPassword('');
          setPasswordConfirm('');
        }
      } else if (isRecovery) {
        await updatePassword(password);
        setPasswordUpdated(true);
        setNotice('Kata sandi berhasil diperbarui.');
        setPassword('');
        setPasswordConfirm('');
      } else if (showForgot) {
        await sendPasswordReset(email.trim());
        setNotice('Jika email terdaftar, tautan untuk mengatur ulang kata sandi akan dikirim.');
      } else {
        await signIn(email.trim(), password);
      }
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : 'Permintaan gagal. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const title = isRecovery
    ? passwordUpdated ? 'Kata sandi diperbarui' : 'Buat kata sandi baru'
    : showSignup
      ? 'Buat akun Light'
      : showForgot
        ? 'Atur ulang kata sandi'
        : 'Selamat datang kembali';

  return (
    <main className="auth-screen min-h-screen bg-surface px-4 py-6 sm:py-8 flex items-start sm:items-center justify-center">
      <section className="w-full max-w-md rounded-xl bg-surface-container-lowest p-6 sm:p-8 shadow-sm border border-outline-variant">
          <div className="mb-7 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary text-on-primary">
              <Icon name="school" filled className="text-[23px]" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-wide text-on-surface">Light</p>
              <p className="mt-0.5 text-xs text-on-surface-variant">Ruang belajar pribadimu</p>
            </div>
          </div>
          <h2 className="text-2xl font-bold text-on-surface">{title}</h2>
          <p className="mt-2 text-sm text-on-surface-variant">
            {isRecovery
              ? passwordUpdated ? 'Perubahan berhasil disimpan.' : 'Gunakan kata sandi yang kuat dan belum pernah dipakai.'
              : showSignup
                ? 'Daftar untuk menyimpan data belajarmu secara pribadi.'
                : showForgot
                  ? 'Kami akan mengirim petunjuk pemulihan ke email.'
                  : 'Masuk untuk melanjutkan progres belajarmu.'}
          </p>

          {!configured && (
            <div className="mt-6 rounded-xl border border-secondary/30 bg-secondary-container/20 p-4 text-sm text-on-surface">
              <p className="font-semibold">Hubungkan proyek Supabase untuk mengaktifkan akun.</p>
              <p className="mt-2 text-on-surface-variant">
                Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> di
                <code> .env.local</code>, jalankan migrasi SQL, lalu mulai ulang server.
              </p>
              {configurationError && <p className="mt-2 text-error">{configurationError}</p>}
            </div>
          )}

          {configured && (
            <>
              {notice && (
                <p role="status" className="mt-5 rounded-lg bg-tertiary-fixed px-4 py-3 text-sm text-tertiary">
                  {notice}
                </p>
              )}
              {errorMessage && (
                <p role="alert" className="mt-5 rounded-xl bg-error-container px-4 py-3 text-sm text-on-error-container">
                  {errorMessage}
                </p>
              )}

              {isRecovery && passwordUpdated ? (
                <button
                  type="button"
                  onClick={finishPasswordRecovery}
                  className="mt-6 min-h-12 w-full rounded-md bg-primary px-4 py-3 font-semibold text-on-primary transition-opacity hover:opacity-90"
                >
                  Lanjut ke Light
                </button>
              ) : (
              <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
                {showSignup && (
                  <>
                    <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface">
                      Nama lengkap
                      <input
                        autoComplete="name"
                        maxLength={80}
                        required
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        className="min-h-12 rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-3 outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/10"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface">
                      Nomor telepon
                      <input
                        autoComplete="tel"
                        inputMode="tel"
                        maxLength={20}
                        required
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                        placeholder="+62 812 3456 7890"
                        className="min-h-12 rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-3 outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/10"
                      />
                    </label>
                  </>
                )}

                {!isRecovery && (
                  <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface">
                    Email
                    <input
                      autoComplete="email"
                      maxLength={254}
                      required
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className="min-h-12 rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-3 outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/10"
                    />
                  </label>
                )}

                {!showForgot && (
                  <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface">
                    {isRecovery ? 'Kata sandi baru' : 'Kata sandi'}
                    <input
                      autoComplete={isRecovery ? 'new-password' : showSignup ? 'new-password' : 'current-password'}
                      minLength={12}
                      required
                      type="password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="min-h-12 rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-3 outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/10"
                    />
                  </label>
                )}

                {(showSignup || isRecovery) && (
                  <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface">
                    Konfirmasi kata sandi
                    <input
                      autoComplete="new-password"
                      minLength={12}
                      required
                      type="password"
                      value={passwordConfirm}
                      onChange={(event) => setPasswordConfirm(event.target.value)}
                      className="min-h-12 rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-3 outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/10"
                    />
                  </label>
                )}

                {showSignup && (
                  <label className="flex items-start gap-3 text-xs leading-relaxed text-on-surface-variant">
                    <input
                      type="checkbox"
                      checked={privacyAccepted}
                      onChange={(event) => setPrivacyAccepted(event.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-primary"
                    />
                    <span>
                      Saya memahami data profil dan belajar saya disimpan di akun Light dan hanya dapat
                      diakses oleh akun saya.
                    </span>
                  </label>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="mt-1 min-h-12 rounded-md bg-primary px-4 py-3 font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {busy ? 'Mohon tunggu…' : isRecovery ? 'Simpan kata sandi' : showSignup ? 'Buat akun' : showForgot ? 'Kirim tautan' : 'Masuk'}
                </button>
              </form>
              )}

              {!isRecovery && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
                  {mode === 'signin' ? (
                    <>
                      <button type="button" onClick={() => changeMode('signup')} className="font-semibold text-primary">
                        Buat akun baru
                      </button>
                      <button type="button" onClick={() => changeMode('forgot')} className="text-on-surface-variant hover:text-primary">
                        Lupa kata sandi?
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={() => changeMode('signin')} className="font-semibold text-primary">
                      Kembali ke masuk
                    </button>
                  )}
                </div>
              )}
            </>
          )}
      </section>
    </main>
  );
}
