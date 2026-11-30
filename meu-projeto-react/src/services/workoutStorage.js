import { sanitizeWorkoutRecord } from '../domain/workout';
import { sanitizeRoutine } from '../domain/routine';

export const STORAGE_KEY = 'gym-tracker-data';

function getStorage(customStorage) {
  if (customStorage) return customStorage;
  if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return null;
}

/**
 * Carrega e sanitiza os treinos salvos no localStorage, tolerando dados legados ou corrompidos.
 */
export function loadWorkouts(storage = undefined) {
  const store = getStorage(storage);
  if (!store) return [];

  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeWorkoutRecord).filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Salva os treinos no localStorage com tratamento de erro (ex.: QuotaExceededError).
 */
export function saveWorkouts(workouts, storage = undefined) {
  const store = getStorage(storage);
  if (!store) {
    return { ok: false, error: 'Armazenamento local indisponível.' };
  }

  try {
    store.setItem(STORAGE_KEY, JSON.stringify(workouts));
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Erro ao salvar treinos no armazenamento local.',
    };
  }
}

/**
 * Serializa os treinos (e opcionalmente a rotina semanal) em JSON estruturado para backup.
 */
export function exportWorkoutsJSON(workouts, routine = null) {
  const payload = {
    version: routine ? 2 : 1,
    exportedAt: new Date().toISOString(),
    workouts,
  };
  if (routine) {
    payload.routine = routine;
  }
  return JSON.stringify(payload, null, 2);
}

/**
 * Faz o parse e validação de um arquivo JSON de backup.
 * Aceita tanto { workouts: [...], routine?: {...} } quanto um array [...] direto.
 */
export function parseImportedWorkoutsJSON(jsonText) {
  try {
    const parsed = JSON.parse(jsonText);
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray(parsed.workouts)
        ? parsed.workouts
        : null;

    if (!list) {
      return {
        ok: false,
        workouts: [],
        routine: null,
        skippedCount: 0,
        error: 'Formato inválido. Esperado um array de treinos ou objeto com propriedade "workouts".',
      };
    }

    const workouts = [];
    let skippedCount = 0;

    for (const item of list) {
      const sanitized = sanitizeWorkoutRecord(item);
      if (sanitized) {
        workouts.push(sanitized);
      } else {
        skippedCount += 1;
      }
    }

    const routine =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.routine
        ? sanitizeRoutine(parsed.routine)
        : null;

    return {
      ok: true,
      workouts,
      routine,
      skippedCount,
      error: null,
    };
  } catch {
    return {
      ok: false,
      workouts: [],
      routine: null,
      skippedCount: 0,
      error: 'Arquivo JSON inválido ou corrompido.',
    };
  }
}
