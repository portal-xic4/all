import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';

interface SignUpDetails {
  name: string;
  phone: string;
  email: string;
  password: string;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  recoveringPassword: boolean;
  configurationError: string | null;
  signIn(email: string, password: string): Promise<void>;
  signUp(details: SignUpDetails): Promise<boolean>;
  signOut(): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  finishPasswordRecovery(): void;
  updateProfile(name: string, className: string): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Terjadi kesalahan autentikasi.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [recoveringPassword, setRecoveringPassword] = useState(false);
  const [configurationError, setConfigurationError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    try {
      const { data } = getSupabaseClient().auth.onAuthStateChange((event, session) => {
        setUser(session?.user ?? null);
        setRecoveringPassword((recovering) =>
          event === 'PASSWORD_RECOVERY' || (recovering && event !== 'SIGNED_OUT'),
        );
        setLoading(false);
      });
      return () => data.subscription.unsubscribe();
    } catch (error: unknown) {
      setConfigurationError(getErrorMessage(error));
      setLoading(false);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      recoveringPassword,
      configurationError,
      async signIn(email, password) {
        const { error } = await getSupabaseClient().auth.signInWithPassword({ email, password });
        if (error) throw error;
      },
      async signUp({ name, phone, email, password }) {
        const { data, error } = await getSupabaseClient().auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              full_name: name,
              phone,
            },
          },
        });
        if (error) throw error;
        return !data.session;
      },
      async signOut() {
        const { error } = await getSupabaseClient().auth.signOut();
        if (error) throw error;
      },
      async sendPasswordReset(email) {
        const { error } = await getSupabaseClient().auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin,
        });
        if (error) throw error;
      },
      async updatePassword(password) {
        const { error } = await getSupabaseClient().auth.updateUser({ password });
        if (error) throw error;
      },
      finishPasswordRecovery() {
        setRecoveringPassword(false);
      },
      async updateProfile(name, className) {
        const currentUser = user;
        if (!currentUser) throw new Error('Sesi login berakhir. Silakan masuk kembali.');
        const { error } = await getSupabaseClient()
          .from('profiles')
          .update({ full_name: name, class_name: className || null })
          .eq('id', currentUser.id);
        if (error) throw error;
      },
    }),
    [user, loading, recoveringPassword, configurationError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  return context;
}
