import { describe, it, expect } from 'vitest';
import {
  ROUTINE_STORAGE_KEY,
  loadRoutine,
  saveRoutine,
} from './routineStorage';
import {
  exportWorkoutsJSON,
  parseImportedWorkoutsJSON,
} from './workoutStorage';
import { createStarterRoutine } from '../domain/routine';

function createMemoryStorage(initial = {}) {
  const store = { ...initial };
  return {
    getItem: (key) => (key in store ? store[key] : null),
    setItem: (key, value) => {
      store[key] = String(value);
    },
  };
}

describe('routineStorage and backup v2', () => {
  it('loads empty routine on missing or corrupted JSON', () => {
    expect(loadRoutine(createMemoryStorage())[1].exercises).toEqual([]);
    expect(
      loadRoutine(createMemoryStorage({ [ROUTINE_STORAGE_KEY]: '{broken' }))[1].exercises
    ).toEqual([]);
  });

  it('saves and reloads routine safely', () => {
    const storage = createMemoryStorage();
    const starter = createStarterRoutine();
    expect(saveRoutine(starter, storage)).toEqual({ ok: true });

    const loaded = loadRoutine(storage);
    expect(loaded[1].title).toBe('Peito e Tríceps');
    expect(loaded[1].exercises.length).toBeGreaterThan(0);
  });

  it('returns error on storage write failure', () => {
    const failingStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(saveRoutine(createStarterRoutine(), failingStorage)).toEqual({
      ok: false,
      error: 'QuotaExceededError',
    });
  });

  it('exports and imports workouts + routine together while preserving v1 compatibility', () => {
    const workouts = [
      { id: 'w1', exercise: 'Supino Reto', weight: 70, reps: 10, sets: 4, date: '2026-11-30', notes: '' },
    ];
    const starter = createStarterRoutine();

    const jsonV2 = exportWorkoutsJSON(workouts, starter);
    const parsedV2 = parseImportedWorkoutsJSON(jsonV2);
    expect(parsedV2.ok).toBe(true);
    expect(parsedV2.workouts).toHaveLength(1);
    expect(parsedV2.routine?.[1].title).toBe('Peito e Tríceps');

    const jsonV1 = exportWorkoutsJSON(workouts);
    const parsedV1 = parseImportedWorkoutsJSON(jsonV1);
    expect(parsedV1.ok).toBe(true);
    expect(parsedV1.routine).toBeNull();
  });
});
