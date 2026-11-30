import { useState, useCallback, useEffect, useRef } from 'react';
import { generateId, validateWorkoutInput } from '../domain/workout';
import {
  loadWorkouts,
  saveWorkouts,
  parseImportedWorkoutsJSON,
} from '../services/workoutStorage';
import {
  ensureUuid,
  fetchCloudWorkouts,
  upsertCloudWorkouts,
  deleteCloudWorkout,
} from '../services/cloudSync';

export function useWorkouts(userId = null) {
  const [workouts, setWorkouts] = useState(() => loadWorkouts());
  const [storageError, setStorageError] = useState(null);
  const [syncStatus, setSyncStatus] = useState('idle');
  const workoutsRef = useRef(workouts);
  workoutsRef.current = workouts;

  const persistLocal = useCallback((nextWorkouts) => {
    const result = saveWorkouts(nextWorkouts);
    if (!result.ok) {
      setStorageError(result.error);
    } else {
      setStorageError(null);
    }
    return result;
  }, []);

  useEffect(() => {
    if (!userId) {
      setSyncStatus('idle');
      return undefined;
    }

    let cancelled = false;

    async function syncOnLogin() {
      setSyncStatus('syncing');
      const cloudRes = await fetchCloudWorkouts(userId);
      if (cancelled) return;

      if (!cloudRes.ok) {
        setSyncStatus('error');
        return;
      }

      const cloudItems = cloudRes.workouts;
      const localItems = workoutsRef.current;

      if (cloudItems.length === 0 && localItems.length > 0) {
        const normalizedLocal = localItems.map((item) => ({
          ...item,
          id: ensureUuid(item.id),
        }));
        const pushRes = await upsertCloudWorkouts(userId, normalizedLocal);
        if (cancelled) return;
        if (pushRes.ok) {
          setWorkouts(normalizedLocal);
          persistLocal(normalizedLocal);
          setSyncStatus('synced');
        } else {
          setSyncStatus('error');
        }
        return;
      }

      if (cloudItems.length > 0) {
        const cloudIds = new Set(cloudItems.map((w) => w.id));
        const localOnly = localItems
          .filter((w) => !cloudIds.has(w.id))
          .map((w) => ({ ...w, id: ensureUuid(w.id) }));

        if (localOnly.length > 0) {
          await upsertCloudWorkouts(userId, localOnly);
        }

        const merged = [...cloudItems, ...localOnly];
        if (!cancelled) {
          setWorkouts(merged);
          persistLocal(merged);
          setSyncStatus('synced');
        }
        return;
      }

      setSyncStatus('synced');
    }

    syncOnLogin();

    return () => {
      cancelled = true;
    };
  }, [userId, persistLocal]);

  const addWorkout = useCallback(
    (input) => {
      const validation = validateWorkoutInput(input);
      if (!validation.valid) {
        return { ok: false, errors: validation.errors };
      }

      const newWorkout = {
        id: generateId(),
        ...validation.data,
        createdAt: Date.now(),
      };

      setWorkouts((prev) => {
        const next = [...prev, newWorkout];
        persistLocal(next);
        return next;
      });

      if (userId) {
        setSyncStatus('syncing');
        upsertCloudWorkouts(userId, [newWorkout]).then((res) => {
          setSyncStatus(res.ok ? 'synced' : 'error');
        });
      }

      return { ok: true, workout: newWorkout };
    },
    [persistLocal, userId]
  );

  const updateWorkout = useCallback(
    (id, input) => {
      const validation = validateWorkoutInput(input);
      if (!validation.valid) {
        return { ok: false, errors: validation.errors };
      }

      let updatedItem = null;
      setWorkouts((prev) => {
        const next = prev.map((item) => {
          if (item.id === id) {
            updatedItem = { ...item, ...validation.data };
            return updatedItem;
          }
          return item;
        });
        persistLocal(next);
        return next;
      });

      if (userId && updatedItem) {
        setSyncStatus('syncing');
        upsertCloudWorkouts(userId, [updatedItem]).then((res) => {
          setSyncStatus(res.ok ? 'synced' : 'error');
        });
      }

      return { ok: true, workout: updatedItem };
    },
    [persistLocal, userId]
  );

  const deleteWorkout = useCallback(
    (id) => {
      setWorkouts((prev) => {
        const next = prev.filter((item) => item.id !== id);
        persistLocal(next);
        return next;
      });

      if (userId) {
        setSyncStatus('syncing');
        deleteCloudWorkout(userId, id).then((res) => {
          setSyncStatus(res.ok ? 'synced' : 'error');
        });
      }
    },
    [persistLocal, userId]
  );

  const importWorkouts = useCallback(
    (jsonText) => {
      const parsed = parseImportedWorkoutsJSON(jsonText);
      if (!parsed.ok) {
        return { ok: false, addedCount: 0, skippedCount: 0, error: parsed.error };
      }

      let addedItems = [];
      setWorkouts((prev) => {
        const existingIds = new Set(prev.map((w) => String(w.id)));
        const newItems = [];

        for (const item of parsed.workouts) {
          const safeItem = userId ? { ...item, id: ensureUuid(item.id) } : item;
          if (!existingIds.has(String(safeItem.id))) {
            existingIds.add(String(safeItem.id));
            newItems.push(safeItem);
          }
        }

        addedItems = newItems;
        const next = [...prev, ...newItems];
        persistLocal(next);
        return next;
      });

      if (userId && addedItems.length > 0) {
        setSyncStatus('syncing');
        upsertCloudWorkouts(userId, addedItems).then((res) => {
          setSyncStatus(res.ok ? 'synced' : 'error');
        });
      }

      return {
        ok: true,
        addedCount: addedItems.length,
        skippedCount: parsed.skippedCount,
        routine: parsed.routine,
        error: null,
      };
    },
    [persistLocal, userId]
  );

  return {
    workouts,
    storageError,
    syncStatus,
    addWorkout,
    updateWorkout,
    deleteWorkout,
    importWorkouts,
  };
}
