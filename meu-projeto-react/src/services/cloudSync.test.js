import { describe, it, expect, vi } from 'vitest';
import {
  isValidUuid,
  ensureUuid,
  mapRowToWorkout,
  mapWorkoutToRow,
  fetchCloudWorkouts,
  upsertCloudWorkouts,
  deleteCloudWorkout,
  fetchCloudRoutine,
  saveCloudRoutine,
} from './cloudSync';
import { createStarterRoutine } from '../domain/routine';

describe('cloudSync helpers', () => {
  const validUuid = '123e4567-e89b-12d3-a456-426614174000';
  const userId = '987e6543-e21b-12d3-a456-426614174000';

  it('validates and normalizes UUIDs', () => {
    expect(isValidUuid(validUuid)).toBe(true);
    expect(isValidUuid('1700000000000')).toBe(false);

    expect(ensureUuid(validUuid)).toBe(validUuid);
    const converted = ensureUuid('1700000000000');
    expect(isValidUuid(converted)).toBe(true);
  });

  it('maps between Supabase rows and domain workouts', () => {
    const workout = {
      id: validUuid,
      exercise: 'Supino Reto',
      weight: 80,
      sets: 4,
      reps: 8,
      setMethod: 'cluster',
      date: '2026-11-30',
      notes: 'Boa série',
      createdAt: 1700000000000,
    };

    const row = mapWorkoutToRow(userId, workout);
    expect(row).toMatchObject({
      id: validUuid,
      user_id: userId,
      exercise: 'Supino Reto',
      weight: 80,
      sets: 4,
      reps: 8,
      set_method: 'cluster',
      workout_date: '2026-11-30',
      notes: 'Boa série',
    });

    const roundTrip = mapRowToWorkout(row);
    expect(roundTrip).toMatchObject({
      id: validUuid,
      exercise: 'Supino Reto',
      weight: 80,
      sets: 4,
      reps: 8,
      setMethod: 'cluster',
      date: '2026-11-30',
      notes: 'Boa série',
    });
  });

  it('fetches, upserts and deletes workouts using Supabase client', async () => {
    const sampleRow = {
      id: validUuid,
      user_id: userId,
      exercise: 'Agachamento Livre',
      weight: 100,
      sets: 4,
      reps: 6,
      workout_date: '2026-11-30',
      notes: '',
      created_at: '2026-11-30T10:00:00.000Z',
    };

    const orderMock2 = vi.fn().mockResolvedValue({ data: [sampleRow], error: null });
    const orderMock1 = vi.fn(() => ({ order: orderMock2 }));
    const eqSelectMock = vi.fn(() => ({ order: orderMock1 }));
    const selectMock = vi.fn(() => ({ eq: eqSelectMock }));

    const upsertMock = vi.fn().mockResolvedValue({ error: null });

    const eqDelete2 = vi.fn().mockResolvedValue({ error: null });
    const eqDelete1 = vi.fn(() => ({ eq: eqDelete2 }));
    const deleteMock = vi.fn(() => ({ eq: eqDelete1 }));

    const mockClient = {
      from: vi.fn(() => ({
        select: selectMock,
        upsert: upsertMock,
        delete: deleteMock,
      })),
    };

    const fetched = await fetchCloudWorkouts(userId, mockClient);
    expect(fetched.ok).toBe(true);
    expect(fetched.workouts).toHaveLength(1);
    expect(fetched.workouts[0].exercise).toBe('Agachamento Livre');

    const upserted = await upsertCloudWorkouts(userId, fetched.workouts, mockClient);
    expect(upserted).toEqual({ ok: true, error: null });
    expect(upsertMock).toHaveBeenCalledTimes(1);

    const deleted = await deleteCloudWorkout(userId, validUuid, mockClient);
    expect(deleted).toEqual({ ok: true, error: null });
  });

  it('fetches and saves cloud routine', async () => {
    const starter = createStarterRoutine();

    const maybeSingleMock = vi
      .fn()
      .mockResolvedValue({ data: { routine_json: starter }, error: null });
    const eqMock = vi.fn(() => ({ maybeSingle: maybeSingleMock }));
    const selectMock = vi.fn(() => ({ eq: eqMock }));
    const upsertMock = vi.fn().mockResolvedValue({ error: null });

    const mockClient = {
      from: vi.fn(() => ({
        select: selectMock,
        upsert: upsertMock,
      })),
    };

    const fetched = await fetchCloudRoutine(userId, mockClient);
    expect(fetched.ok).toBe(true);
    expect(fetched.routine?.[1].title).toBe('Peito e Tríceps');

    const saved = await saveCloudRoutine(userId, starter, mockClient);
    expect(saved).toEqual({ ok: true, error: null });
    expect(upsertMock).toHaveBeenCalledTimes(1);
  });
});
