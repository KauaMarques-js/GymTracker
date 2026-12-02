import { useState, useEffect, useCallback, useRef } from 'react';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { fetchProfile, upsertProfile } from '../services/coachingService';
import {
  USER_ROLES,
  generateTrainerInviteCode,
  validateProfileInput,
} from '../domain/coaching';

export function useProfile(user) {
  const userId = user?.id ?? null;
  const userRef = useRef(user);
  userRef.current = user;

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(Boolean(userId && isSupabaseConfigured));
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!userId || !isSupabaseConfigured) {
      setProfile(null);
      setLoading(false);
      setError(null);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    async function ensureProfile() {
      const res = await fetchProfile(userId);
      if (cancelled) return;

      if (!res.ok) {
        setError(res.error);
        setLoading(false);
        return;
      }

      if (res.profile) {
        if (res.profile.role === USER_ROLES.TRAINER && !res.profile.inviteCode) {
          const patched = await upsertProfile(userId, {
            role: res.profile.role,
            displayName: res.profile.displayName,
            inviteCode: generateTrainerInviteCode(),
          });
          if (!cancelled) {
            setProfile(patched.ok ? patched.profile : res.profile);
            setLoading(false);
          }
          return;
        }
        setProfile(res.profile);
        setLoading(false);
        return;
      }

      const currentUser = userRef.current;
      const metaRole =
        currentUser?.user_metadata?.role === USER_ROLES.TRAINER
          ? USER_ROLES.TRAINER
          : USER_ROLES.STUDENT;
      const metaName =
        String(currentUser?.user_metadata?.display_name ?? '').trim() ||
        currentUser?.email?.split('@')[0] ||
        'Usuário';

      const created = await upsertProfile(userId, {
        role: metaRole,
        displayName: metaName,
        inviteCode: metaRole === USER_ROLES.TRAINER ? generateTrainerInviteCode() : null,
      });

      if (cancelled) return;
      if (created.ok) {
        setProfile(created.profile);
      } else {
        setError(created.error);
      }
      setLoading(false);
    }

    ensureProfile();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const updateProfile = useCallback(
    async ({ displayName, role }) => {
      if (!userId) return { ok: false, error: 'Usuário não autenticado.' };

      const validation = validateProfileInput({
        displayName: displayName ?? profile?.displayName ?? '',
        role: role ?? profile?.role ?? USER_ROLES.STUDENT,
      });

      if (!validation.valid) {
        return {
          ok: false,
          errors: validation.errors,
          error: Object.values(validation.errors)[0],
        };
      }

      const nextRole = validation.data.role;
      const nextCode =
        nextRole === USER_ROLES.TRAINER
          ? profile?.inviteCode || generateTrainerInviteCode()
          : null;

      const res = await upsertProfile(userId, {
        role: nextRole,
        displayName: validation.data.displayName,
        inviteCode: nextCode,
      });

      if (res.ok) {
        setProfile(res.profile);
        setError(null);
      }
      return res;
    },
    [userId, profile]
  );

  const regenerateInviteCode = useCallback(async () => {
    if (!userId || !profile) {
      return { ok: false, error: 'Perfil indisponível.' };
    }

    const res = await upsertProfile(userId, {
      role: USER_ROLES.TRAINER,
      displayName: profile.displayName,
      inviteCode: generateTrainerInviteCode(),
    });

    if (res.ok) {
      setProfile(res.profile);
    }
    return res;
  }, [userId, profile]);

  return {
    profile,
    loading,
    error,
    updateProfile,
    regenerateInviteCode,
  };
}
