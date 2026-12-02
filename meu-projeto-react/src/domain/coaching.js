import { sanitizeRoutine, WEEKDAYS } from './routine';
import { getLocalDateString } from './workout';

export const USER_ROLES = {
  STUDENT: 'student',
  TRAINER: 'trainer',
};

export const LINK_STATUS = {
  PENDING: 'pending',
  ACTIVE: 'active',
  REVOKED: 'revoked',
};

export const ASSIGNMENT_STATUS = {
  PENDING: 'pending',
  APPLIED: 'applied',
  ARCHIVED: 'archived',
};

const INVITE_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Gera código único de convite para Personal Trainer no formato PT-XXXXXX.
 */
export function generateTrainerInviteCode(length = 6) {
  let suffix = '';
  for (let i = 0; i < length; i += 1) {
    const idx = Math.floor(Math.random() * INVITE_CODE_CHARS.length);
    suffix += INVITE_CODE_CHARS[idx];
  }
  return `PT-${suffix}`;
}

/**
 * Normaliza código de convite digitado pelo aluno.
 */
export function normalizeInviteCode(value) {
  return String(value ?? '').trim().toUpperCase();
}

/**
 * Conta total de exercícios e dias ativos de uma rotina semanal.
 */
export function countRoutineExercises(routine) {
  const safe = sanitizeRoutine(routine);
  let totalExercises = 0;
  let activeDays = 0;

  for (const day of WEEKDAYS) {
    const count = safe[day.id]?.exercises?.length ?? 0;
    if (count > 0) {
      activeDays += 1;
      totalExercises += count;
    }
  }

  return { totalExercises, activeDays };
}

/**
 * Valida dados de perfil do usuário.
 */
export function validateProfileInput({ displayName, role }) {
  const errors = {};
  const cleanName = String(displayName ?? '').trim().replace(/\s+/g, ' ');

  if (cleanName.length < 2 || cleanName.length > 80) {
    errors.displayName = 'Informe um nome entre 2 e 80 caracteres.';
  }

  if (role !== USER_ROLES.STUDENT && role !== USER_ROLES.TRAINER) {
    errors.role = 'Selecione um perfil válido (Aluno ou Personal).';
  }

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    errors,
    data: valid ? { displayName: cleanName, role } : null,
  };
}

/**
 * Valida o encaminhamento de uma ficha de treino para o aluno.
 */
export function validateAssignmentInput({ title, notes = '', routine }) {
  const errors = {};
  const cleanTitle = String(title ?? '').trim().replace(/\s+/g, ' ');
  const cleanNotes = String(notes ?? '').trim();

  if (cleanTitle.length < 2 || cleanTitle.length > 80) {
    errors.title = 'Informe um título para a ficha (2 a 80 caracteres).';
  }

  if (cleanNotes.length > 500) {
    errors.notes = 'As orientações devem ter no máximo 500 caracteres.';
  }

  const sanitizedRoutine = sanitizeRoutine(routine);
  const { totalExercises } = countRoutineExercises(sanitizedRoutine);
  if (totalExercises < 1) {
    errors.routine = 'Adicione pelo menos 1 exercício na ficha antes de enviar.';
  }

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    errors,
    data: valid
      ? {
          title: cleanTitle,
          notes: cleanNotes,
          routine: sanitizedRoutine,
        }
      : null,
  };
}

/**
 * Valida um modelo reutilizável de ficha do Personal.
 */
export function validateTemplateInput({ name, description = '', routine }) {
  const errors = {};
  const cleanName = String(name ?? '').trim().replace(/\s+/g, ' ');
  const cleanDescription = String(description ?? '').trim();

  if (cleanName.length < 2 || cleanName.length > 80) {
    errors.name = 'Informe um nome para o modelo (2 a 80 caracteres).';
  }

  if (cleanDescription.length > 300) {
    errors.description = 'A descrição deve ter no máximo 300 caracteres.';
  }

  const sanitizedRoutine = sanitizeRoutine(routine);
  const { totalExercises } = countRoutineExercises(sanitizedRoutine);
  if (totalExercises < 1) {
    errors.routine = 'Adicione pelo menos 1 exercício ao modelo.';
  }

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    errors,
    data: valid
      ? {
          name: cleanName,
          description: cleanDescription,
          routine: sanitizedRoutine,
        }
      : null,
  };
}

/**
 * Resume a atividade recente de treinos de um aluno.
 */
export function summarizeStudentActivity(workouts, referenceDate = new Date()) {
  if (!Array.isArray(workouts) || workouts.length === 0) {
    return {
      totalWorkouts: 0,
      workoutsLast7Days: 0,
      lastWorkoutDate: null,
    };
  }

  const cutoff = new Date(referenceDate);
  cutoff.setDate(cutoff.getDate() - 6);
  const cutoffIso = getLocalDateString(cutoff);
  const todayIso = getLocalDateString(referenceDate);

  let workoutsLast7Days = 0;
  let lastWorkoutDate = null;

  for (const w of workouts) {
    if (!w?.date) continue;
    if (!lastWorkoutDate || w.date > lastWorkoutDate) {
      lastWorkoutDate = w.date;
    }
    if (w.date >= cutoffIso && w.date <= todayIso) {
      workoutsLast7Days += 1;
    }
  }

  return {
    totalWorkouts: workouts.length,
    workoutsLast7Days,
    lastWorkoutDate,
  };
}
