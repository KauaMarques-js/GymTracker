import { describe, it, expect } from 'vitest';
import {
  WEEKDAYS,
  createEmptyRoutine,
  createStarterRoutine,
  createSetPreset,
  formatExerciseSetsSummary,
  getExercisePlannedSets,
  validateRoutineExerciseInput,
  sanitizeRoutine,
  resolveExerciseDefaults,
  getDayCompletionStatus,
} from './routine';
import { getExercisePRMap } from './workout';

describe('Routine domain', () => {
  it('creates an empty routine with all 7 weekdays', () => {
    const routine = createEmptyRoutine();
    expect(Object.keys(routine)).toHaveLength(7);
    for (const day of WEEKDAYS) {
      expect(routine[day.id]).toEqual({
        dayOfWeek: day.id,
        title: '',
        exercises: [],
      });
    }
  });

  it('creates starter ABC routine with valid exercises on Mon-Fri', () => {
    const starter = createStarterRoutine();
    expect(starter[1].title).toBe('Peito e Tríceps');
    expect(starter[1].exercises.length).toBeGreaterThan(0);
    expect(starter[0].exercises).toEqual([]);
  });

  it('validates routine exercise inputs', () => {
    const ok = validateRoutineExerciseInput({
      exercise: '  Supino  Inclinado ',
      targetWeight: '55',
      targetSets: '4',
      targetReps: '10',
    });
    expect(ok.valid).toBe(true);
    expect(ok.data).toEqual({
      exercise: 'Supino Inclinado',
      targetWeight: 55,
      targetSets: 4,
      targetReps: 10,
      setMethod: 'normal',
    });

    const bad = validateRoutineExerciseInput({
      exercise: 'X',
      targetWeight: -5,
      targetSets: 0,
      targetReps: 201,
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.exercise).toBeDefined();
    expect(bad.errors.targetWeight).toBeDefined();
    expect(bad.errors.targetSets).toBeDefined();
    expect(bad.errors.targetReps).toBeDefined();

    const zeroOk = validateRoutineExerciseInput({
      exercise: 'Barra Fixa',
      targetWeight: 0,
      targetSets: 4,
      targetReps: 8,
    });
    expect(zeroOk.valid).toBe(true);
    expect(zeroOk.data?.targetWeight).toBe(0);

    const zeroStrOk = validateRoutineExerciseInput({
      exercise: 'Flexão de Braço',
      targetWeight: '0',
      targetSets: 3,
      targetReps: 15,
    });
    expect(zeroStrOk.valid).toBe(true);
    expect(zeroStrOk.data?.targetWeight).toBe(0);

    const blankBad = validateRoutineExerciseInput({
      exercise: 'Flexão de Braço',
      targetWeight: '',
      targetSets: 3,
      targetReps: 15,
    });
    expect(blankBad.valid).toBe(false);
    expect(blankBad.errors.targetWeight).toBeDefined();

    const methodOk = validateRoutineExerciseInput({
      exercise: 'Supino Reto',
      targetWeight: 60,
      targetSets: 3,
      targetReps: 8,
      setMethod: 'rest_pause',
    });
    expect(methodOk.valid).toBe(true);
    expect(methodOk.data?.setMethod).toBe('rest_pause');
  });

  it('sanitizes corrupted routine payloads safely', () => {
    const sanitized = sanitizeRoutine({
      1: {
        title: 'Peito',
        exercises: [
          { id: 'e1', exercise: 'Supino Reto', targetWeight: 60, targetSets: 4, targetReps: 10 },
          { id: 'bad', exercise: '', targetWeight: -1 },
        ],
      },
      99: { title: 'Inválido' },
    });

    expect(sanitized[1].title).toBe('Peito');
    expect(sanitized[1].exercises).toHaveLength(1);
    expect(sanitized[2].exercises).toEqual([]);
  });

  it('prioritizes last workout history over routine target in resolveExerciseDefaults', () => {
    const workouts = [
      { id: '1', exercise: 'Supino Reto', weight: 65, sets: 4, reps: 8, date: '2026-11-20', createdAt: 1 },
      { id: '2', exercise: 'Supino Reto', weight: 72.5, sets: 4, reps: 9, date: '2026-11-27', createdAt: 2 },
    ];
    const prMap = getExercisePRMap(workouts);

    const fromHistory = resolveExerciseDefaults(
      { id: 'r1', exercise: 'supino reto', targetWeight: 50, targetSets: 3, targetReps: 10 },
      prMap
    );
    expect(fromHistory).toEqual({
      weight: 72.5,
      sets: 4,
      reps: 9,
      setMethod: 'normal',
      source: 'history',
      lastDate: '2026-11-27',
    });

    const fromPlan = resolveExerciseDefaults(
      { id: 'r2', exercise: 'Desenvolvimento', targetWeight: 30, targetSets: 3, targetReps: 10 },
      prMap
    );
    expect(fromPlan).toEqual({
      weight: 30,
      sets: 3,
      reps: 10,
      setMethod: 'normal',
      source: 'plan',
      lastDate: null,
    });

    const fromPlannedMethod = resolveExerciseDefaults(
      {
        id: 'r3',
        exercise: 'supino reto',
        targetWeight: 50,
        targetSets: 2,
        targetReps: 5,
        setMethod: 'feeder',
      },
      prMap
    );
    expect(fromPlannedMethod.setMethod).toBe('feeder');
  });

  it('tracks daily completion status case-insensitively', () => {
    const dayExercises = [
      { id: '1', exercise: 'Supino Reto' },
      { id: '2', exercise: 'Desenvolvimento' },
    ];
    const todayWorkouts = [
      { id: 'w1', exercise: 'supino reto', weight: 70, sets: 4, reps: 10, date: '2026-11-30' },
    ];

    const status = getDayCompletionStatus(dayExercises, todayWorkouts);
    expect(status.completedCount).toBe(1);
    expect(status.totalCount).toBe(2);
    expect(status.completedByExercise.get('supino reto')?.id).toBe('w1');
  });

  it('validates, sanitizes and summarizes per-set plannedSets and presets', () => {
    const pyramid = createSetPreset('pyramid_asc', 100);
    expect(pyramid.map((s) => s.reps)).toEqual([8, 10, 12]);
    expect(pyramid.every((s) => s.setMethod === 'pyramid')).toBe(true);

    const feederTop = createSetPreset('feeder_top_backoff', 100);
    expect(feederTop.map((s) => s.setMethod)).toEqual([
      'feeder',
      'feeder',
      'top_set',
      'back_off',
    ]);

    const res = validateRoutineExerciseInput({
      exercise: 'Supino Reto',
      plannedSets: [
        { weight: 40, reps: 5, setMethod: 'feeder' },
        { weight: 80, reps: 8, setMethod: 'top_set' },
        { weight: 0, reps: 15, setMethod: 'rest_pause' },
      ],
    });
    expect(res.valid).toBe(true);
    expect(res.data?.targetWeight).toBe(80);
    expect(res.data?.targetSets).toBe(3);
    expect(res.data?.setMethod).toBe('feeder');
    expect(res.data?.plannedSets).toHaveLength(3);

    const sanitized = sanitizeRoutine({
      1: {
        title: 'Peito',
        exercises: [{ id: 'e1', exercise: 'Supino Reto', plannedSets: res.data.plannedSets }],
      },
    });
    expect(sanitized[1].exercises[0].plannedSets).toHaveLength(3);
    expect(formatExerciseSetsSummary(sanitized[1].exercises[0])).toBe('3 séries (5/8/15 reps)');
    expect(getExercisePlannedSets(sanitized[1].exercises[0])).toHaveLength(3);
  });

  it('validates restSeconds and counts completed sets per exercise', () => {
    const okRest = validateRoutineExerciseInput({
      exercise: 'Agachamento Livre',
      targetWeight: 100,
      targetSets: 4,
      targetReps: 8,
      restSeconds: 120,
    });
    expect(okRest.valid).toBe(true);
    expect(okRest.data?.restSeconds).toBe(120);

    const badRest = validateRoutineExerciseInput({
      exercise: 'Agachamento Livre',
      targetWeight: 100,
      targetSets: 4,
      targetReps: 8,
      restSeconds: 5,
    });
    expect(badRest.valid).toBe(false);
    expect(badRest.errors.restSeconds).toBeDefined();

    const status = getDayCompletionStatus(
      [{ id: '1', exercise: 'Supino Reto' }],
      [
        { id: 'w1', exercise: 'Supino Reto', sets: 1, reps: 8, weight: 40 },
        { id: 'w2', exercise: 'supino reto', sets: 2, reps: 10, weight: 60 },
      ]
    );
    expect(status.completedSetsByExercise.get('supino reto')).toBe(3);
  });
});
