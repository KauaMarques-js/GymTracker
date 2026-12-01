import { describe, it, expect } from 'vitest';
import {
  DEFAULT_EXERCISES,
  DEFAULT_SET_METHOD,
  SET_METHODS,
  getLocalDateString,
  formatDateBR,
  formatShortDateBR,
  formatWeightLabel,
  getSetMethodLabel,
  calculateEstimated1RM,
  calculateVolume,
  validateWorkoutInput,
  sanitizeWorkoutRecord,
  computeExerciseProgress,
  computeDashboardMetrics,
  getExercisePRMap,
  formatTimer,
  getWorkoutsByDate,
} from './workout';

describe('Date helpers', () => {
  it('formats local date without UTC shift', () => {
    const localLateNight = new Date(2026, 10, 30, 23, 55, 0);
    expect(getLocalDateString(localLateNight)).toBe('2026-11-30');
  });

  it('formats YYYY-MM-DD to BR formats without off-by-one timezone bug', () => {
    expect(formatDateBR('2026-03-01')).toBe('01/03/2026');
    expect(formatShortDateBR('2026-03-01')).toBe('01/03');
    expect(formatDateBR('2026-02-30')).toBe('');
    expect(formatDateBR('invalid')).toBe('');
  });
});

describe('Calculations', () => {
  it('calculates Epley 1RM accurately', () => {
    expect(calculateEstimated1RM(100, 1)).toBe(100);
    expect(calculateEstimated1RM(100, 10)).toBe(133.3);
    expect(calculateEstimated1RM(0, 10)).toBe(0);
  });

  it('calculates total volume accurately', () => {
    expect(calculateVolume(80, 10, 3)).toBe(2400);
    expect(calculateVolume(62.5, 8, 4)).toBe(2000);
  });
});

describe('Validation and sanitization', () => {
  it('validates correct workout input', () => {
    const res = validateWorkoutInput({
      exercise: '  Supino   Reto ',
      weight: '80.5',
      reps: '8',
      sets: '4',
      date: '2026-11-30',
      notes: '  Última série até a falha  ',
    });

    expect(res.valid).toBe(true);
    expect(res.errors).toEqual({});
    expect(res.data).toEqual({
      exercise: 'Supino Reto',
      weight: 80.5,
      reps: 8,
      sets: 4,
      setMethod: DEFAULT_SET_METHOD,
      date: '2026-11-30',
      notes: 'Última série até a falha',
    });
  });

  it('formats weight labels including zero-load workouts', () => {
    expect(formatWeightLabel(0)).toBe('Sem carga');
    expect(formatWeightLabel('0')).toBe('Sem carga');
    expect(formatWeightLabel(60)).toBe('60 kg');
    expect(formatWeightLabel(62.5)).toBe('62.5 kg');
  });

  it('rejects invalid fields with specific errors', () => {
    const res = validateWorkoutInput({
      exercise: 'A',
      weight: -10,
      reps: 1.5,
      sets: 0,
      date: '2026-02-30',
      notes: 'x'.repeat(201),
    });

    expect(res.valid).toBe(false);
    expect(res.errors.exercise).toBeDefined();
    expect(res.errors.weight).toBeDefined();
    expect(res.errors.reps).toBeDefined();
    expect(res.errors.sets).toBeDefined();
    expect(res.errors.date).toBeDefined();
    expect(res.errors.notes).toBeDefined();
  });

  it('accepts zero weight and rejects blank weight', () => {
    const zeroNumeric = validateWorkoutInput({
      exercise: 'Flexão de Braço',
      weight: 0,
      reps: 15,
      sets: 3,
      date: '2026-11-30',
    });
    expect(zeroNumeric.valid).toBe(true);
    expect(zeroNumeric.data?.weight).toBe(0);

    const zeroString = validateWorkoutInput({
      exercise: 'Barra Fixa',
      weight: '0',
      reps: 10,
      sets: 4,
      date: '2026-11-30',
    });
    expect(zeroString.valid).toBe(true);
    expect(zeroString.data?.weight).toBe(0);

    for (const blank of ['', '   ', null, undefined]) {
      const blankRes = validateWorkoutInput({
        exercise: 'Barra Fixa',
        weight: blank,
        reps: 10,
        sets: 3,
        date: '2026-11-30',
      });
      expect(blankRes.valid).toBe(false);
      expect(blankRes.errors.weight).toBeDefined();
    }
  });

  it('migrates legacy records missing sets and notes', () => {
    const legacy = sanitizeWorkoutRecord({
      id: 1700000000000,
      exercise: 'Supino',
      weight: 60,
      reps: 10,
      date: '2026-10-15',
    });

    expect(legacy).toMatchObject({
      id: '1700000000000',
      exercise: 'Supino',
      weight: 60,
      reps: 10,
      sets: 1,
      date: '2026-10-15',
      notes: '',
    });

    expect(sanitizeWorkoutRecord(null)).toBeNull();
    expect(sanitizeWorkoutRecord({ exercise: 'X', weight: 'bad' })).toBeNull();
  });

  it('validates, formats and sanitizes setMethod options', () => {
    expect(SET_METHODS.map((m) => m.id)).toEqual(
      expect.arrayContaining(['rest_pause', 'cluster', 'feeder', 'pyramid', 'drop_set'])
    );

    expect(getSetMethodLabel('rest_pause')).toBe('Rest-Pause');
    expect(getSetMethodLabel('cluster', { short: true })).toBe('Cluster');
    expect(getSetMethodLabel('unknown')).toBe('Tradicional (Normal)');

    const ok = validateWorkoutInput({
      exercise: 'Supino Reto',
      weight: 70,
      reps: 10,
      sets: 3,
      setMethod: 'rest_pause',
      date: '2026-11-30',
    });
    expect(ok.valid).toBe(true);
    expect(ok.data?.setMethod).toBe('rest_pause');

    const bad = validateWorkoutInput({
      exercise: 'Supino Reto',
      weight: 70,
      reps: 10,
      sets: 3,
      setMethod: 'metodo_inexistente',
      date: '2026-11-30',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.setMethod).toBeDefined();

    const sanitizedUnknown = sanitizeWorkoutRecord({
      id: '1',
      exercise: 'Supino Reto',
      weight: 70,
      reps: 10,
      sets: 3,
      setMethod: 'legacy_invalid',
      date: '2026-11-30',
    });
    expect(sanitizedUnknown?.setMethod).toBe('normal');
  });
});

describe('Progress, PRs and KPI metrics', () => {
  const sampleWorkouts = [
    { id: '2', exercise: 'Supino Reto', weight: 70, reps: 8, sets: 3, date: '2026-11-10', notes: '', createdAt: 2 },
    { id: '1', exercise: 'supino reto', weight: 65, reps: 10, sets: 3, date: '2026-11-01', notes: '', createdAt: 1 },
    { id: '3', exercise: 'Supino Reto', weight: 70, reps: 10, sets: 3, date: '2026-11-20', notes: '', createdAt: 3 },
    { id: '4', exercise: 'Agachamento Livre', weight: 100, reps: 5, sets: 4, date: '2026-11-15', notes: '', createdAt: 4 },
  ];

  it('sorts exercise progress chronologically and flags weight PRs', () => {
    const progress = computeExerciseProgress(sampleWorkouts, 'Supino Reto');
    expect(progress).toHaveLength(3);
    expect(progress.map((p) => p.date)).toEqual(['2026-11-01', '2026-11-10', '2026-11-20']);
    expect(progress.map((p) => p.isPR)).toEqual([true, true, false]);
    expect(progress[0].dateLabel).toBe('01/11');
  });

  it('computes dashboard KPIs and PR map', () => {
    const metrics = computeDashboardMetrics(sampleWorkouts);
    expect(metrics.totalWorkouts).toBe(4);
    expect(metrics.uniqueExerciseCount).toBe(2);
    // (70*8*3) + (65*10*3) + (70*10*3) + (100*5*4) = 1680 + 1950 + 2100 + 2000 = 7730
    expect(metrics.totalVolume).toBe(7730);
    // 100*(1+5/30) = 116.7
    expect(metrics.best1RM).toEqual({ value: 116.7, exercise: 'Agachamento Livre' });

    const prMap = getExercisePRMap(sampleWorkouts);
    expect(prMap.get('supino reto')?.maxWeight).toBe(70);
    expect(prMap.get('supino reto')?.lastWorkout.id).toBe('3');
  });

  it('handles zero-weight-only workouts without fake PRs or 0 kg best1RM', () => {
    const bodyweightWorkouts = [
      { id: '1', exercise: 'Flexão de Braço', weight: 0, reps: 15, sets: 3, date: '2026-11-10', notes: '', createdAt: 1 },
      { id: '2', exercise: 'Flexão de Braço', weight: 0, reps: 20, sets: 4, date: '2026-11-12', notes: '', createdAt: 2 },
    ];

    const metrics = computeDashboardMetrics(bodyweightWorkouts);
    expect(metrics.totalVolume).toBe(0);
    expect(metrics.best1RM).toBeNull();

    const progress = computeExerciseProgress(bodyweightWorkouts, 'Flexão de Braço');
    expect(progress.every((p) => p.isPR === false)).toBe(true);
  });

  it('provides a deduplicated expanded DEFAULT_EXERCISES catalog including bodyweight moves', () => {
    const lowerSet = new Set(DEFAULT_EXERCISES.map((ex) => ex.toLowerCase()));
    expect(lowerSet.size).toBe(DEFAULT_EXERCISES.length);
    expect(DEFAULT_EXERCISES).toContain('Flexão de Braço');
    expect(DEFAULT_EXERCISES).toContain('Barra Fixa');
    expect(DEFAULT_EXERCISES).toContain('Supino Reto');
  });
});

describe('Timer and daily session helpers', () => {
  it('formats seconds as MM:SS', () => {
    expect(formatTimer(0)).toBe('00:00');
    expect(formatTimer(90)).toBe('01:30');
    expect(formatTimer(185)).toBe('03:05');
    expect(formatTimer(-10)).toBe('00:00');
  });

  it('filters and sorts workouts for a given date', () => {
    const items = [
      { id: 'a', date: '2026-11-30', createdAt: 10 },
      { id: 'b', date: '2026-11-29', createdAt: 20 },
      { id: 'c', date: '2026-11-30', createdAt: 30 },
    ];
    expect(getWorkoutsByDate(items, '2026-11-30').map((w) => w.id)).toEqual(['c', 'a']);
    expect(getWorkoutsByDate(items, '2026-11-28')).toEqual([]);
  });
});
