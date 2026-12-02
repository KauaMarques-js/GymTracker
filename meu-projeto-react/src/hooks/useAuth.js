import { useState, useEffect, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';

function translateAuthError(error) {
  const msg = error?.message ?? '';
  const lower = msg.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos.';
  }
  if (lower.includes('user already registered')) {
    return 'Este e-mail já está cadastrado.';
  }
  if (lower.includes('password should be at least')) {
    return 'A senha deve ter pelo menos 6 caracteres.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Confirme seu e-mail antes de entrar (verifique sua caixa de entrada).';
  }
  if (lower.includes('invalid email')) {
    return 'Informe um e-mail válido.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.';
  }
  return msg || 'Erro ao autenticar. Tente novamente.';
}

export function useAuth() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setUser(data?.session?.user ?? null);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email, password) => {
    if (!supabase) return { ok: false, error: 'Supabase não configurado.' };

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      return { ok: false, error: translateAuthError(error) };
    }
    return { ok: true, user: data.user };
  }, []);

  const signUp = useCallback(
    async (email, password, { role = 'student', displayName = '' } = {}) => {
      if (!supabase) return { ok: false, error: 'Supabase não configurado.' };

      const cleanName = String(displayName ?? '').trim().slice(0, 80);
      const safeRole = role === 'trainer' ? 'trainer' : 'student';

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            role: safeRole,
            display_name: cleanName,
          },
        },
      });

      if (error) {
        return { ok: false, error: translateAuthError(error) };
      }

      const needsConfirmation = !data.session;
      return {
        ok: true,
        user: data.user,
        needsConfirmation,
      };
    },
    []
  );

  const resetPassword = useCallback(async (email) => {
    if (!supabase) return { ok: false, error: 'Supabase não configurado.' };

    const redirectTo =
      typeof window !== 'undefined' ? window.location.origin : undefined;

    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    });

    if (error) {
      return { ok: false, error: translateAuthError(error) };
    }
    return { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  }, []);

  return {
    user,
    loading,
    isConfigured: isSupabaseConfigured,
    signIn,
    signUp,
    resetPassword,
    signOut,
  };
}
