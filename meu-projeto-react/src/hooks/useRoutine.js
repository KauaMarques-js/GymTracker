import { useState, useCallback, useEffect, useRef } from 'react';
import { generateId } from '../domain/workout';
import {
  WEEKDAYS,
  createStarterRoutine,
  sanitizeRoutine,
  validateRoutineExerciseInput,
} from '../domain/routine';
import {
  loadRoutine,
  saveRoutine,
  clearRoutineCache,
} from '../services/routineStorage';
import { fetchCloudRoutine, saveCloudRoutine } from '../services/cloudSync';

function hasAnyExercise(routineObj) {
  return WEEKDAYS.some((d) => (routineObj?.[d.id]?.exercises?.length ?? 0) > 0);
}

export function useRoutine(userId = null) {
  const [routine, setRoutine] = useState(() => loadRoutine(undefined, userId));
  const [routineStorageError, setRoutineStorageError] = useState(null);
  const prevUserIdRef = useRef(userId);
  const pendingCloudSaveRef = useRef(false);
  const routineRef = useRef(routine);
  routineRef.current = routine;

  const persist = useCallback(
    (nextRoutine) => {
      const res = saveRoutine(nextRoutine, undefined, userId);
      if (!res.ok) {
        setRoutineStorageError(res.error);
      } else {
        setRoutineStorageError(null);
      }

      if (userId) {
        saveCloudRoutine(userId, nextRoutine).then((cloudRes) => {
          pendingCloudSaveRef.current = !cloudRes.ok;
        });
      }

      return res;
    },
    [userId]
  );

  useEffect(() => {
    const prevUid = prevUserIdRef.current;
    if (prevUid && prevUid !== userId) {
      clearRoutineCache(prevUid);
      pendingCloudSaveRef.current = false;
    }
    prevUserIdRef.current = userId;

    if (!userId) {
      setRoutine(loadRoutine(undefined, null));
      return undefined;
    }

    setRoutine(loadRoutine(undefined, userId));
    let cancelled = false;

    async function syncRoutineOnLogin() {
      const cloudRes = await fetchCloudRoutine(userId);
      if (cancelled || !cloudRes.ok) return;

      const userCached = loadRoutine(undefined, userId);
      const legacyCached = loadRoutine(undefined, null);

      if (cloudRes.routine && hasAnyExercise(cloudRes.routine)) {
        setRoutine(cloudRes.routine);
        saveRoutine(cloudRes.routine, undefined, userId);
      } else if (hasAnyExercise(userCached)) {
        await saveCloudRoutine(userId, userCached);
      } else if (hasAnyExercise(legacyCached)) {
        const saveRes = await saveCloudRoutine(userId, legacyCached);
        if (saveRes.ok) {
          clearRoutineCache(null);
        }
        setRoutine(legacyCached);
        saveRoutine(legacyCached, undefined, userId);
      }
    }

    syncRoutineOnLogin();

    const handleOnline = () => {
      if (pendingCloudSaveRef.current) {
        saveCloudRoutine(userId, routineRef.current).then((res) => {
          pendingCloudSaveRef.current = !res.ok;
        });
      }
    };

    window.addEventListener('online', handleOnline);
    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
    };
  }, [userId]);

  const setDayTitle = useCallback(
    (dayOfWeek, title) => {
      const cleanTitle = String(title ?? '').slice(0, 60);
      setRoutine((prev) => {
        const currentDay = prev[dayOfWeek] ?? { dayOfWeek, title: '', exercises: [] };
        const next = {
          ...prev,
          [dayOfWeek]: {
            ...currentDay,
            title: cleanTitle,
          },
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const addRoutineExercise = useCallback(
    (dayOfWeek, input) => {
      const validation = validateRoutineExerciseInput(input);
      if (!validation.valid) {
        return { ok: false, errors: validation.errors };
      }

      const newExercise = {
        id: generateId(),
        ...validation.data,
      };

      setRoutine((prev) => {
        const currentDay = prev[dayOfWeek] ?? { dayOfWeek, title: '', exercises: [] };
        const next = {
          ...prev,
          [dayOfWeek]: {
            ...currentDay,
            exercises: [...currentDay.exercises, newExercise],
          },
        };
        persist(next);
        return next;
      });

      return { ok: true, exercise: newExercise };
    },
    [persist]
  );

  const updateRoutineExercise = useCallback(
    (dayOfWeek, exerciseId, input) => {
      const validation = validateRoutineExerciseInput(input);
      if (!validation.valid) {
        return { ok: false, errors: validation.errors };
      }

      setRoutine((prev) => {
        const currentDay = prev[dayOfWeek];
        if (!currentDay) return prev;
        const next = {
          ...prev,
          [dayOfWeek]: {
            ...currentDay,
            exercises: currentDay.exercises.map((e) =>
              e.id === exerciseId ? { ...e, ...validation.data } : e
            ),
          },
        };
        persist(next);
        return next;
      });

      return { ok: true };
    },
    [persist]
  );

  const removeRoutineExercise = useCallback(
    (dayOfWeek, exerciseId) => {
      setRoutine((prev) => {
        const currentDay = prev[dayOfWeek];
        if (!currentDay) return prev;
        const next = {
          ...prev,
          [dayOfWeek]: {
            ...currentDay,
            exercises: currentDay.exercises.filter((e) => e.id !== exerciseId),
          },
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const moveRoutineExercise = useCallback(
    (dayOfWeek, exerciseId, direction) => {
      setRoutine((prev) => {
        const currentDay = prev[dayOfWeek];
        if (!currentDay) return prev;
        const index = currentDay.exercises.findIndex((e) => e.id === exerciseId);
        const targetIndex = index + direction;
        if (index < 0 || targetIndex < 0 || targetIndex >= currentDay.exercises.length) {
          return prev;
        }
        const reordered = [...currentDay.exercises];
        const [moved] = reordered.splice(index, 1);
        reordered.splice(targetIndex, 0, moved);

        const next = {
          ...prev,
          [dayOfWeek]: {
            ...currentDay,
            exercises: reordered,
          },
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const copyDayRoutine = useCallback(
    (fromDay, toDay) => {
      if (fromDay === toDay) return;
      setRoutine((prev) => {
        const source = prev[fromDay];
        if (!source) return prev;
        const next = {
          ...prev,
          [toDay]: {
            dayOfWeek: toDay,
            title: source.title,
            exercises: source.exercises.map((e) => ({ ...e, id: generateId() })),
          },
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const loadStarterTemplate = useCallback(() => {
    const starter = createStarterRoutine();
    setRoutine(starter);
    persist(starter);
  }, [persist]);

  const replaceRoutine = useCallback(
    (rawRoutine) => {
      const sanitized = sanitizeRoutine(rawRoutine);
      setRoutine(sanitized);
      persist(sanitized);
    },
    [persist]
  );

  return {
    routine,
    routineStorageError,
    setDayTitle,
    addRoutineExercise,
    updateRoutineExercise,
    removeRoutineExercise,
    moveRoutineExercise,
    copyDayRoutine,
    loadStarterTemplate,
    replaceRoutine,
  };
}
