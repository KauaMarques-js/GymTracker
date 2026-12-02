import {
  DEFAULT_SET_METHOD,
  SET_METHODS,
  formatWeightLabel,
  generateId,
  normalizeExerciseName,
  normalizeSetMethod,
} from './workout';

export const WEEKDAYS = [
  { id: 1, short: 'Seg', label: 'Segunda-feira' },
  { id: 2, short: 'Ter', label: 'Terça-feira' },
  { id: 3, short: 'Qua', label: 'Quarta-feira' },
  { id: 4, short: 'Qui', label: 'Quinta-feira' },
  { id: 5, short: 'Sex', label: 'Sexta-feira' },
  { id: 6, short: 'Sáb', label: 'Sábado' },
  { id: 0, short: 'Dom', label: 'Domingo' },
];

export function getTodayWeekday(date = new Date()) {
  return date.getDay();
}

export function createEmptyRoutine() {
  const routine = {};
  for (const day of WEEKDAYS) {
    routine[day.id] = {
      dayOfWeek: day.id,
      title: '',
      exercises: [],
    };
  }
  return routine;
}

export function createStarterRoutine() {
  const base = createEmptyRoutine();

  const makeExercise = (
    exercise,
    targetWeight,
    targetSets,
    targetReps,
    setMethod = DEFAULT_SET_METHOD
  ) => ({
    id: generateId(),
    exercise,
    targetWeight,
    targetSets,
    targetReps,
    setMethod,
  });

  const pushDay = [
    makeExercise('Supino Reto', 60, 4, 10),
    makeExercise('Desenvolvimento', 30, 3, 10),
    makeExercise('Tríceps Pulley', 25, 3, 12),
  ];

  const pullDay = [
    makeExercise('Puxada Frontal', 50, 4, 10),
    makeExercise('Remada Curvada', 50, 4, 10),
    makeExercise('Rosca Direta', 20, 3, 12),
  ];

  const legDay = [
    makeExercise('Agachamento Livre', 80, 4, 8),
    makeExercise('Leg Press', 140, 4, 12),
    makeExercise('Levantamento Terra', 80, 3, 6),
  ];

  base[1] = { dayOfWeek: 1, title: 'Peito e Tríceps', exercises: pushDay };
  base[2] = { dayOfWeek: 2, title: 'Costas e Bíceps', exercises: pullDay };
  base[3] = { dayOfWeek: 3, title: 'Pernas Completo', exercises: legDay };
  base[4] = {
    dayOfWeek: 4,
    title: 'Peito e Tríceps',
    exercises: pushDay.map((e) => ({ ...e, id: generateId() })),
  };
  base[5] = {
    dayOfWeek: 5,
    title: 'Costas e Bíceps',
    exercises: pullDay.map((e) => ({ ...e, id: generateId() })),
  };
  base[6] = { dayOfWeek: 6, title: 'Descanso', exercises: [] };
  base[0] = { dayOfWeek: 0, title: 'Descanso', exercises: [] };

  return base;
}

function validateSinglePlannedSet(rawSet) {
  if (!rawSet || typeof rawSet !== 'object') return null;

  const isBlankWeight =
    rawSet.weight === '' ||
    rawSet.weight === null ||
    rawSet.weight === undefined ||
    (typeof rawSet.weight === 'string' && rawSet.weight.trim() === '');
  const parsedWeight = isBlankWeight ? NaN : Number(rawSet.weight);
  if (!Number.isFinite(parsedWeight) || parsedWeight < 0 || parsedWeight > 1000) {
    return null;
  }

  const parsedReps = Number(rawSet.reps);
  if (!Number.isInteger(parsedReps) || parsedReps < 1 || parsedReps > 200) {
    return null;
  }

  const methodCandidate = rawSet.setMethod;
  if (
    methodCandidate !== undefined &&
    methodCandidate !== null &&
    methodCandidate !== '' &&
    !SET_METHODS.some((m) => m.id === methodCandidate)
  ) {
    return null;
  }

  const id =
    rawSet.id !== undefined && rawSet.id !== null && String(rawSet.id).trim() !== ''
      ? String(rawSet.id)
      : generateId();

  return {
    id,
    weight: Math.round(parsedWeight * 10) / 10,
    reps: parsedReps,
    setMethod: normalizeSetMethod(methodCandidate),
  };
}

/**
 * Sanitiza uma lista de séries planejadas individuais.
 */
export function sanitizePlannedSets(rawSets) {
  if (!Array.isArray(rawSets) || rawSets.length === 0) return [];
  return rawSets.slice(0, 50).map(validateSinglePlannedSet).filter(Boolean);
}

/**
 * Retorna a lista de séries planejadas de um exercício (expandindo caso seja uniforme).
 */
export function getExercisePlannedSets(exercise) {
  if (!exercise || typeof exercise !== 'object') return [];
  if (Array.isArray(exercise.plannedSets) && exercise.plannedSets.length > 0) {
    const cleaned = sanitizePlannedSets(exercise.plannedSets);
    if (cleaned.length > 0) return cleaned;
  }

  const count = Math.max(1, Math.min(50, Math.round(Number(exercise.targetSets) || 1)));
  const weight = Number.isFinite(Number(exercise.targetWeight))
    ? Math.round(Number(exercise.targetWeight) * 10) / 10
    : 0;
  const reps = Math.max(1, Math.min(200, Math.round(Number(exercise.targetReps) || 10)));
  const setMethod = normalizeSetMethod(exercise.setMethod);

  return Array.from({ length: count }, (_, idx) => ({
    id: `${exercise.id || 'set'}-${idx + 1}`,
    weight,
    reps,
    setMethod,
  }));
}

/**
 * Gera resumo legível das séries de um exercício (uniforme ou variado).
 */
export function formatExerciseSetsSummary(exercise) {
  const sets = getExercisePlannedSets(exercise);
  if (sets.length === 0) return '';

  const first = sets[0];
  const isUniform = sets.every(
    (s) =>
      s.weight === first.weight &&
      s.reps === first.reps &&
      s.setMethod === first.setMethod
  );

  if (isUniform) {
    return `${formatWeightLabel(first.weight)} · ${sets.length}×${first.reps}`;
  }

  const repsChain = sets.map((s) => s.reps).join('/');
  return `${sets.length} séries (${repsChain} reps)`;
}

/**
 * Cria presets rápidos de séries (pirâmide crescente/decrescente ou feeder + top + back-off).
 */
export function createSetPreset(presetType, baseWeight = 60) {
  const safeBase = Number.isFinite(Number(baseWeight))
    ? Math.max(0, Math.min(1000, Number(baseWeight)))
    : 60;
  const roundHalf = (val) => Math.round(val * 2) / 2;

  if (presetType === 'pyramid_asc') {
    return [
      { id: generateId(), weight: roundHalf(safeBase * 0.8), reps: 8, setMethod: 'pyramid' },
      { id: generateId(), weight: roundHalf(safeBase * 0.9), reps: 10, setMethod: 'pyramid' },
      { id: generateId(), weight: roundHalf(safeBase), reps: 12, setMethod: 'pyramid' },
    ];
  }

  if (presetType === 'pyramid_desc') {
    return [
      { id: generateId(), weight: roundHalf(safeBase * 0.75), reps: 12, setMethod: 'pyramid' },
      { id: generateId(), weight: roundHalf(safeBase * 0.9), reps: 10, setMethod: 'pyramid' },
      { id: generateId(), weight: roundHalf(safeBase), reps: 8, setMethod: 'pyramid' },
    ];
  }

  // 'feeder_top_backoff'
  return [
    { id: generateId(), weight: roundHalf(safeBase * 0.6), reps: 5, setMethod: 'feeder' },
    { id: generateId(), weight: roundHalf(safeBase * 0.8), reps: 3, setMethod: 'feeder' },
    { id: generateId(), weight: roundHalf(safeBase), reps: 8, setMethod: 'top_set' },
    { id: generateId(), weight: roundHalf(safeBase * 0.8), reps: 12, setMethod: 'back_off' },
  ];
}

export const REST_TIME_OPTIONS = [30, 45, 60, 90, 120, 150, 180, 240];

export function validateRoutineExerciseInput({
  exercise,
  targetWeight,
  targetSets = 3,
  targetReps = 10,
  setMethod = DEFAULT_SET_METHOD,
  plannedSets = undefined,
  restSeconds = undefined,
}) {
  const errors = {};

  const normalizedExercise = normalizeExerciseName(exercise);
  if (normalizedExercise.length < 2 || normalizedExercise.length > 60) {
    errors.exercise = 'Informe um exercício entre 2 e 60 caracteres.';
  }

  let normalizedRestSeconds;
  if (restSeconds !== undefined && restSeconds !== null && restSeconds !== '') {
    const parsedRest = Number(restSeconds);
    if (!Number.isInteger(parsedRest) || parsedRest < 10 || parsedRest > 600) {
      errors.restSeconds = 'O descanso deve ser um inteiro entre 10 e 600 segundos.';
    } else {
      normalizedRestSeconds = parsedRest;
    }
  }

  if (Array.isArray(plannedSets)) {
    if (plannedSets.length < 1 || plannedSets.length > 50) {
      errors.plannedSets = 'Informe entre 1 e 50 séries planejadas.';
    } else {
      const cleanedSets = plannedSets.map(validateSinglePlannedSet);
      if (cleanedSets.some((s) => s === null)) {
        errors.plannedSets =
          'Cada série precisa de carga (0–1000 kg), repetições inteiras (1–200) e método válido.';
      } else {
        const valid = Object.keys(errors).length === 0;
        const maxWeight = Math.max(...cleanedSets.map((s) => s.weight));
        const primaryNonNormal =
          cleanedSets.find((s) => s.setMethod !== DEFAULT_SET_METHOD)?.setMethod ??
          DEFAULT_SET_METHOD;

        return {
          valid,
          errors,
          data: valid
            ? {
                exercise: normalizedExercise,
                targetWeight: maxWeight,
                targetSets: cleanedSets.length,
                targetReps: cleanedSets[0].reps,
                setMethod: primaryNonNormal,
                plannedSets: cleanedSets,
                ...(normalizedRestSeconds !== undefined
                  ? { restSeconds: normalizedRestSeconds }
                  : {}),
              }
            : null,
        };
      }
    }

    return {
      valid: false,
      errors,
      data: null,
    };
  }

  const isBlankWeight =
    targetWeight === '' ||
    targetWeight === null ||
    targetWeight === undefined ||
    (typeof targetWeight === 'string' && targetWeight.trim() === '');
  const parsedWeight = isBlankWeight ? NaN : Number(targetWeight);
  if (!Number.isFinite(parsedWeight) || parsedWeight < 0 || parsedWeight > 1000) {
    errors.targetWeight = 'A carga deve estar entre 0 e 1000 kg.';
  }

  const parsedSets = Number(targetSets);
  if (!Number.isInteger(parsedSets) || parsedSets < 1 || parsedSets > 50) {
    errors.targetSets = 'As séries devem ser um inteiro entre 1 e 50.';
  }

  const parsedReps = Number(targetReps);
  if (!Number.isInteger(parsedReps) || parsedReps < 1 || parsedReps > 200) {
    errors.targetReps = 'As repetições devem ser um inteiro entre 1 e 200.';
  }

  let normalizedSetMethod = DEFAULT_SET_METHOD;
  if (setMethod !== undefined && setMethod !== null && setMethod !== '') {
    const isKnownMethod = SET_METHODS.some((m) => m.id === setMethod);
    if (!isKnownMethod) {
      errors.setMethod = 'Selecione um método de série válido.';
    } else {
      normalizedSetMethod = setMethod;
    }
  }

  const valid = Object.keys(errors).length === 0;

  return {
    valid,
    errors,
    data: valid
      ? {
          exercise: normalizedExercise,
          targetWeight: Math.round(parsedWeight * 10) / 10,
          targetSets: parsedSets,
          targetReps: parsedReps,
          setMethod: normalizedSetMethod,
          ...(normalizedRestSeconds !== undefined
            ? { restSeconds: normalizedRestSeconds }
            : {}),
        }
      : null,
  };
}

function sanitizeRoutineExercise(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const rawPlannedSets =
    Array.isArray(raw.plannedSets) && raw.plannedSets.length > 0
      ? raw.plannedSets
      : undefined;

  const parsedRest = Number(raw.restSeconds);
  const safeRest =
    Number.isInteger(parsedRest) && parsedRest >= 10 && parsedRest <= 600
      ? parsedRest
      : undefined;

  const validation = validateRoutineExerciseInput({
    exercise: raw.exercise,
    targetWeight: raw.targetWeight ?? raw.weight,
    targetSets: raw.targetSets ?? raw.sets ?? 3,
    targetReps: raw.targetReps ?? raw.reps ?? 10,
    setMethod: normalizeSetMethod(raw.setMethod),
    plannedSets: rawPlannedSets,
    restSeconds: safeRest,
  });

  if (!validation.valid) return null;

  const id =
    raw.id !== undefined && raw.id !== null && String(raw.id).trim() !== ''
      ? String(raw.id)
      : generateId();

  return {
    id,
    ...validation.data,
  };
}

export function sanitizeRoutine(raw) {
  const empty = createEmptyRoutine();
  if (!raw || typeof raw !== 'object') return empty;

  for (const day of WEEKDAYS) {
    const rawDay = raw[day.id] ?? raw[String(day.id)];
    if (!rawDay || typeof rawDay !== 'object') continue;

    const title = String(rawDay.title ?? '').trim().slice(0, 60);
    const rawExercises = Array.isArray(rawDay.exercises) ? rawDay.exercises : [];
    const exercises = rawExercises.map(sanitizeRoutineExercise).filter(Boolean);

    empty[day.id] = {
      dayOfWeek: day.id,
      title,
      exercises,
    };
  }

  return empty;
}

/**
 * Resolve os valores sugeridos para um exercício da rotina priorizando
 * o último registro do histórico real do usuário sobre a meta inicial.
 */
export function resolveExerciseDefaults(routineExercise, prMap) {
  const key = normalizeExerciseName(routineExercise.exercise).toLowerCase();
  const historyInfo = prMap instanceof Map ? prMap.get(key) : null;
  const plannedMethod = normalizeSetMethod(routineExercise.setMethod);

  if (historyInfo?.lastWorkout) {
    return {
      weight: historyInfo.lastWorkout.weight,
      sets: historyInfo.lastWorkout.sets ?? 1,
      reps: historyInfo.lastWorkout.reps,
      setMethod:
        plannedMethod !== DEFAULT_SET_METHOD
          ? plannedMethod
          : normalizeSetMethod(historyInfo.lastWorkout.setMethod),
      source: 'history',
      lastDate: historyInfo.lastWorkout.date,
    };
  }

  return {
    weight: routineExercise.targetWeight,
    sets: routineExercise.targetSets,
    reps: routineExercise.targetReps,
    setMethod: plannedMethod,
    source: 'plan',
    lastDate: null,
  };
}

/**
 * Cruza os exercícios planejados do dia com os treinos já registrados hoje.
 */
export function getDayCompletionStatus(dayExercises, todayWorkouts) {
  const completedByExercise = new Map();
  const completedSetsByExercise = new Map();

  if (Array.isArray(todayWorkouts)) {
    for (const workout of todayWorkouts) {
      const key = normalizeExerciseName(workout.exercise).toLowerCase();
      if (!key) continue;
      if (!completedByExercise.has(key)) {
        completedByExercise.set(key, workout);
      }
      const prevSets = completedSetsByExercise.get(key) ?? 0;
      completedSetsByExercise.set(key, prevSets + (Number(workout.sets) || 1));
    }
  }

  const list = Array.isArray(dayExercises) ? dayExercises : [];
  let completedCount = 0;

  for (const item of list) {
    const key = normalizeExerciseName(item.exercise).toLowerCase();
    if (completedByExercise.has(key)) {
      completedCount += 1;
    }
  }

  return {
    completedCount,
    totalCount: list.length,
    completedByExercise,
    completedSetsByExercise,
  };
}
