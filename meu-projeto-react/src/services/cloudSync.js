import { DEFAULT_SET_METHOD, generateId, sanitizeWorkoutRecord } from '../domain/workout';
import { sanitizeRoutine } from '../domain/routine';
import { supabase } from './supabaseClient';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const WORKOUT_COLUMNS =
  'id, user_id, exercise, weight, sets, reps, set_method, workout_date, notes, created_at';

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

export function ensureUuid(id) {
  return isValidUuid(id) ? id : generateId();
}

export function mapRowToWorkout(row) {
  if (!row || typeof row !== 'object') return null;

  const createdAt = row.created_at ? Date.parse(row.created_at) : Date.now();
  return sanitizeWorkoutRecord({
    id: row.id,
    exercise: row.exercise,
    weight: Number(row.weight),
    sets: Number(row.sets ?? 1),
    reps: Number(row.reps),
    setMethod: row.set_method ?? DEFAULT_SET_METHOD,
    date: row.workout_date,
    notes: row.notes ?? '',
    createdAt: Number.isFinite(createdAt) ? createdAt : Date.now(),
  });
}

export function mapWorkoutToRow(userId, workout) {
  const createdMs = Number.isFinite(workout.createdAt) ? workout.createdAt : Date.now();
  return {
    id: ensureUuid(workout.id),
    user_id: userId,
    exercise: workout.exercise,
    weight: workout.weight,
    sets: workout.sets ?? 1,
    reps: workout.reps,
    set_method: workout.setMethod ?? DEFAULT_SET_METHOD,
    workout_date: workout.date,
    notes: workout.notes ?? '',
    created_at: new Date(createdMs).toISOString(),
  };
}

export async function fetchCloudWorkouts(userId, client = supabase) {
  if (!client || !userId) return { ok: false, workouts: [], error: 'Cliente indisponível.' };

  const { data, error } = await client
    .from('workouts')
    .select(WORKOUT_COLUMNS)
    .eq('user_id', userId)
    .order('workout_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    return { ok: false, workouts: [], error: error.message };
  }

  const workouts = (data ?? []).map(mapRowToWorkout).filter(Boolean);
  return { ok: true, workouts, error: null };
}

export async function upsertCloudWorkouts(userId, workouts, client = supabase) {
  if (!client || !userId) return { ok: false, error: 'Cliente indisponível.' };
  if (!Array.isArray(workouts) || workouts.length === 0) return { ok: true, error: null };

  const rows = workouts.map((w) => mapWorkoutToRow(userId, w));
  const { error } = await client
    .from('workouts')
    .upsert(rows, { onConflict: 'id' });

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function deleteCloudWorkout(userId, workoutId, client = supabase) {
  if (!client || !userId) return { ok: false, error: 'Cliente indisponível.' };
  if (!isValidUuid(workoutId)) return { ok: true, error: null };

  const { error } = await client
    .from('workouts')
    .delete()
    .eq('id', workoutId)
    .eq('user_id', userId);

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function fetchCloudRoutine(userId, client = supabase) {
  if (!client || !userId) return { ok: false, routine: null, error: 'Cliente indisponível.' };

  const { data, error } = await client
    .from('user_routines')
    .select('routine_json')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    return { ok: false, routine: null, error: error.message };
  }

  if (!data?.routine_json) {
    return { ok: true, routine: null, error: null };
  }

  return {
    ok: true,
    routine: sanitizeRoutine(data.routine_json),
    error: null,
  };
}

export async function saveCloudRoutine(userId, routine, client = supabase) {
  if (!client || !userId) return { ok: false, error: 'Cliente indisponível.' };

  const { error } = await client
    .from('user_routines')
    .upsert(
      {
        user_id: userId,
        routine_json: routine,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}
