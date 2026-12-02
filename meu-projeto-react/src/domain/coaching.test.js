import { describe, it, expect } from 'vitest';
import {
  USER_ROLES,
  generateTrainerInviteCode,
  normalizeInviteCode,
  countRoutineExercises,
  validateProfileInput,
  validateAssignmentInput,
  validateTemplateInput,
  summarizeStudentActivity,
} from './coaching';
import { createEmptyRoutine, createStarterRoutine } from './routine';

describe('Coaching domain helpers', () => {
  it('generates and normalizes trainer invite codes', () => {
    const code = generateTrainerInviteCode();
    expect(code).toMatch(/^PT-[A-Z2-9]{6}$/);
    expect(normalizeInviteCode('  pt-ab23cd ')).toBe('PT-AB23CD');
  });

  it('counts routine exercises and active days', () => {
    expect(countRoutineExercises(createEmptyRoutine())).toEqual({
      totalExercises: 0,
      activeDays: 0,
    });

    const starter = createStarterRoutine();
    const counts = countRoutineExercises(starter);
    expect(counts.activeDays).toBe(5);
    expect(counts.totalExercises).toBeGreaterThan(10);
  });

  it('validates profile input', () => {
    const ok = validateProfileInput({
      displayName: '  Kauã   Marques ',
      role: USER_ROLES.TRAINER,
    });
    expect(ok.valid).toBe(true);
    expect(ok.data).toEqual({
      displayName: 'Kauã Marques',
      role: 'trainer',
    });

    const bad = validateProfileInput({ displayName: 'A', role: 'admin' });
    expect(bad.valid).toBe(false);
    expect(bad.errors.displayName).toBeDefined();
    expect(bad.errors.role).toBeDefined();
  });

  it('validates assignment and template payloads', () => {
    const starter = createStarterRoutine();

    const assignOk = validateAssignmentInput({
      title: 'Hipertrofia ABC',
      notes: 'Foco em execução controlada.',
      routine: starter,
    });
    expect(assignOk.valid).toBe(true);
    expect(assignOk.data?.title).toBe('Hipertrofia ABC');

    const assignEmpty = validateAssignmentInput({
      title: 'X',
      notes: 'x'.repeat(501),
      routine: createEmptyRoutine(),
    });
    expect(assignEmpty.valid).toBe(false);
    expect(assignEmpty.errors.title).toBeDefined();
    expect(assignEmpty.errors.notes).toBeDefined();
    expect(assignEmpty.errors.routine).toBeDefined();

    const tplOk = validateTemplateInput({
      name: 'ABC Intermediário',
      description: 'Treino 5x na semana',
      routine: starter,
    });
    expect(tplOk.valid).toBe(true);
  });

  it('summarizes student workout activity over the last 7 days', () => {
    const ref = new Date(2026, 11, 1, 12, 0, 0); // 2026-12-01
    const workouts = [
      { id: '1', date: '2026-12-01' },
      { id: '2', date: '2026-11-26' },
      { id: '3', date: '2026-11-10' },
    ];

    expect(summarizeStudentActivity(workouts, ref)).toEqual({
      totalWorkouts: 3,
      workoutsLast7Days: 2,
      lastWorkoutDate: '2026-12-01',
    });

    expect(summarizeStudentActivity([], ref)).toEqual({
      totalWorkouts: 0,
      workoutsLast7Days: 0,
      lastWorkoutDate: null,
    });
  });
});
