import { useState, useCallback, useEffect, useRef } from 'react';
import { generateId, validateWorkoutInput } from '../domain/workout';
import {
  loadWorkouts,
  saveWorkouts,
  clearWorkoutsCache,
  loadPendingSync,
  savePendingSync,
  clearPendingSync,
  parseImportedWorkoutsJSON,
} from '../services/workoutStorage';
import {
  ensureUuid,
  fetchCloudWorkouts,
  upsertCloudWorkouts,
  deleteCloudWorkout,
} from '../services/cloudSync';

export function useWorkouts(userId = null) {
  const [workouts, setWorkouts] = useState(() => loadWorkouts(undefined, userId));
  const [storageError, setStorageError] = useState(null);
  const [syncStatus, setSyncStatus] = useState('idle');
  const [initialLoading, setInitialLoading] = useState(Boolean(userId));

  const prevUserIdRef = useRef(userId);
  const workoutsRef = useRef(workouts);
  workoutsRef.current = workouts;

  const persistLocal = useCallback(
    (nextWorkouts) => {
      const result = saveWorkouts(nextWorkouts, undefined, userId);
      if (!result.ok) {
        setStorageError(result.error);
      } else {
        setStorageError(null);
      }
      return result;
    },
    [userId]
  );

  const queueUpsert = useCallback(
    (item) => {
      if (!userId) return;
      const q = loadPendingSync(userId);
      const filteredUpserts = q.upserts.filter((u) => u.id !== item.id);
      const filteredDeletes = q.deletes.filter((d) => d !== item.id);
      savePendingSync(userId, {
        upserts: [...filteredUpserts, item],
        deletes: filteredDeletes,
      });
    },
    [userId]
  );

  const queueDelete = useCallback(
    (id) => {
      if (!userId) return;
      const q = loadPendingSync(userId);
      const filteredUpserts = q.upserts.filter((u) => u.id !== id);
      const deletes = q.deletes.includes(id) ? q.deletes : [...q.deletes, id];
      savePendingSync(userId, { upserts: filteredUpserts, deletes });
    },
    [userId]
  );

  const flushAndSync = useCallback(async (uid) => {
    if (!uid) return;
    setSyncStatus('syncing');

    const pending = loadPendingSync(uid);
    let flushOk = true;

    if (pending.upserts.length > 0) {
      const normalized = pending.upserts.map((w) => ({ ...w, id: ensureUuid(w.id) }));
      const upRes = await upsertCloudWorkouts(uid, normalized);
      if (!upRes.ok) flushOk = false;
    }

    for (const delId of pending.deletes) {
      const delRes = await deleteCloudWorkout(uid, delId);
      if (!delRes.ok) flushOk = false;
    }

    if (flushOk && (pending.upserts.length > 0 || pending.deletes.length > 0)) {
      clearPendingSync(uid);
    }

    const cloudRes = await fetchCloudWorkouts(uid);
    if (!cloudRes.ok) {
      setSyncStatus('error');
      setInitialLoading(false);
      return;
    }

    const deletedSet = new Set(flushOk ? [] : pending.deletes);
    const cloudItems = cloudRes.workouts.filter((w) => !deletedSet.has(w.id));
    const localItems = loadWorkouts(undefined, uid);

    // Migração única de dados legados sem userId (apenas se nuvem e cache do usuário estiverem vazios)
    const legacyItems = cloudItems.length === 0 && localItems.length === 0
      ? loadWorkouts(undefined, null)
      : [];

    if (legacyItems.length > 0) {
      const normalizedLegacy = legacyItems.map((item) => ({
        ...item,
        id: ensureUuid(item.id),
      }));
      const pushRes = await upsertCloudWorkouts(uid, normalizedLegacy);
      if (pushRes.ok) {
        clearWorkoutsCache(null);
        setWorkouts(normalizedLegacy);
        saveWorkouts(normalizedLegacy, undefined, uid);
        setSyncStatus('synced');
        setInitialLoading(false);
        return;
      }
    }

    const cloudIds = new Set(cloudItems.map((w) => w.id));
    const localOnly = localItems
      .filter((w) => !cloudIds.has(w.id) && !deletedSet.has(w.id))
      .map((w) => ({ ...w, id: ensureUuid(w.id) }));

    if (localOnly.length > 0) {
      await upsertCloudWorkouts(uid, localOnly);
    }

    const merged = [...cloudItems, ...localOnly];
    setWorkouts(merged);
    saveWorkouts(merged, undefined, uid);
    setSyncStatus(flushOk ? 'synced' : 'error');
    setInitialLoading(false);
  }, []);

  useEffect(() => {
    const prevUid = prevUserIdRef.current;
    if (prevUid && prevUid !== userId) {
      clearWorkoutsCache(prevUid);
      clearPendingSync(prevUid);
    }
    prevUserIdRef.current = userId;

    if (!userId) {
      setWorkouts(loadWorkouts(undefined, null));
      setSyncStatus('idle');
      setInitialLoading(false);
      return undefined;
    }

    setWorkouts(loadWorkouts(undefined, userId));
    setInitialLoading(true);
    let cancelled = false;

    flushAndSync(userId).catch(() => {
      if (!cancelled) {
        setSyncStatus('error');
        setInitialLoading(false);
      }
    });

    const handleOnline = () => {
      flushAndSync(userId).catch(() => {});
    };

    window.addEventListener('online', handleOnline);
    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
    };
  }, [userId, flushAndSync]);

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
          if (!res.ok) {
            queueUpsert(newWorkout);
            setSyncStatus('error');
          } else {
            setSyncStatus('synced');
          }
        });
      }

      return { ok: true, workout: newWorkout };
    },
    [persistLocal, userId, queueUpsert]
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
          if (!res.ok) {
            queueUpsert(updatedItem);
            setSyncStatus('error');
          } else {
            setSyncStatus('synced');
          }
        });
      }

      return { ok: true, workout: updatedItem };
    },
    [persistLocal, userId, queueUpsert]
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
          if (!res.ok) {
            queueDelete(id);
            setSyncStatus('error');
          } else {
            setSyncStatus('synced');
          }
        });
      }
    },
    [persistLocal, userId, queueDelete]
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
          if (!res.ok) {
            addedItems.forEach(queueUpsert);
            setSyncStatus('error');
          } else {
            setSyncStatus('synced');
          }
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
    [persistLocal, userId, queueUpsert]
  );

  return {
    workouts,
    storageError,
    syncStatus,
    initialLoading,
    addWorkout,
    updateWorkout,
    deleteWorkout,
    importWorkouts,
  };
}
