import { describe, it, expect } from 'vitest';
import {
  STORAGE_KEY,
  MAX_IMPORT_BYTES,
  loadWorkouts,
  saveWorkouts,
  clearWorkoutsCache,
  loadPendingSync,
  savePendingSync,
  clearPendingSync,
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
    removeItem: (key) => {
      delete store[key];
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

describe('multi-user cache isolation, pending queue, and import limits', () => {
  it('isolates workouts cache per userId and clears on logout', () => {
    const storage = createMemoryStorage();
    const wA = [{ id: 'a1', exercise: 'Supino', weight: 60, reps: 10, sets: 3, date: '2026-11-30', notes: '' }];
    const wB = [{ id: 'b1', exercise: 'Agachamento', weight: 100, reps: 5, sets: 4, date: '2026-11-30', notes: '' }];

    saveWorkouts(wA, storage, 'user-a');
    saveWorkouts(wB, storage, 'user-b');

    expect(loadWorkouts(storage, 'user-a')).toHaveLength(1);
    expect(loadWorkouts(storage, 'user-a')[0].id).toBe('a1');
    expect(loadWorkouts(storage, 'user-b')[0].id).toBe('b1');

    clearWorkoutsCache('user-a', storage);
    expect(loadWorkouts(storage, 'user-a')).toEqual([]);
    expect(loadWorkouts(storage, 'user-b')).toHaveLength(1);
  });

  it('persists and clears pending offline sync queue per userId', () => {
    const storage = createMemoryStorage();
    const item = { id: 'w1', exercise: 'Supino', weight: 70, reps: 8, sets: 3, date: '2026-11-30', notes: '' };
    savePendingSync('user-a', { upserts: [item], deletes: ['old-id'] }, storage);

    const loaded = loadPendingSync('user-a', storage);
    expect(loaded.upserts).toHaveLength(1);
    expect(loaded.deletes).toEqual(['old-id']);

    clearPendingSync('user-a', storage);
    expect(loadPendingSync('user-a', storage)).toEqual({ upserts: [], deletes: [] });
  });

  it('rejects oversized JSON imports', () => {
    const hugePayload = 'x'.repeat(MAX_IMPORT_BYTES + 1);
    const res = parseImportedWorkoutsJSON(hugePayload);
    expect(res.ok).toBe(false);
    expect(res.error).toContain('2 MB');
  });
});
