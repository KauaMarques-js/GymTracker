import { describe, it, expect } from 'vitest';
import {
  STORAGE_KEY,
  loadWorkouts,
  saveWorkouts,
  exportWorkoutsJSON,
  parseImportedWorkoutsJSON,
} from './workoutStorage';

function createMemoryStorage(initial = {}) {
  const store = { ...initial };
  return {
    getItem: (key) => (key in store ? store[key] : null),
    setItem: (key, value) => {
      store[key] = String(value);
    },
  };
}

describe('workoutStorage', () => {
  it('handles corrupted JSON and non-array data safely', () => {
    const badJsonStorage = createMemoryStorage({ [STORAGE_KEY]: '{broken-json' });
    expect(loadWorkouts(badJsonStorage)).toEqual([]);

    const nonArrayStorage = createMemoryStorage({ [STORAGE_KEY]: '{"a":1}' });
    expect(loadWorkouts(nonArrayStorage)).toEqual([]);
  });

  it('loads and sanitizes legacy records', () => {
    const storage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify([
        { id: 101, exercise: 'Supino', weight: 60, reps: 10, date: '2026-11-01' },
        { id: 102, exercise: '', weight: -5, reps: 0, date: 'bad' },
      ]),
    });

    const loaded = loadWorkouts(storage);
    expect(loaded).toHaveLength(1);
    expect(loaded[0]).toMatchObject({
      id: '101',
      exercise: 'Supino',
      sets: 1,
      notes: '',
    });
  });

  it('returns error object when storage.setItem throws', () => {
    const failingStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };

    const res = saveWorkouts([], failingStorage);
    expect(res).toEqual({ ok: false, error: 'QuotaExceededError' });
  });

  it('exports and imports workouts JSON cleanly', () => {
    const workouts = [
      { id: 'w1', exercise: 'Agachamento Livre', weight: 100, reps: 5, sets: 4, date: '2026-11-20', notes: '' },
    ];
    const json = exportWorkoutsJSON(workouts);
    const parsed = parseImportedWorkoutsJSON(json);

    expect(parsed.ok).toBe(true);
    expect(parsed.skippedCount).toBe(0);
    expect(parsed.workouts).toHaveLength(1);
    expect(parsed.workouts[0].exercise).toBe('Agachamento Livre');
  });

  it('rejects invalid import JSON', () => {
    expect(parseImportedWorkoutsJSON('not-json').ok).toBe(false);
    expect(parseImportedWorkoutsJSON('{"foo": 123}').ok).toBe(false);
  });
});
