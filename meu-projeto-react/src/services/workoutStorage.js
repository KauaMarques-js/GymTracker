import { sanitizeWorkoutRecord } from '../domain/workout';
import { sanitizeRoutine } from '../domain/routine';

export const STORAGE_KEY = 'gym-tracker-data';
export const PENDING_SYNC_KEY = 'gym-tracker-pending-sync';
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export const MAX_IMPORT_ITEMS = 5000;

function getStorage(customStorage) {
  if (customStorage) return customStorage;
  if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return null;
}

export function getWorkoutsStorageKey(userId = null) {
  return userId ? `${STORAGE_KEY}:${userId}` : STORAGE_KEY;
}

export function getPendingSyncKey(userId = null) {
  return userId ? `${PENDING_SYNC_KEY}:${userId}` : PENDING_SYNC_KEY;
}

/**
 * Carrega e sanitiza os treinos salvos no localStorage, tolerando dados legados ou corrompidos.
 */
export function loadWorkouts(storage = undefined, userId = null) {
  const store = getStorage(storage);
  if (!store) return [];

  try {
    const raw = store.getItem(getWorkoutsStorageKey(userId));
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
export function saveWorkouts(workouts, storage = undefined, userId = null) {
  const store = getStorage(storage);
  if (!store) {
    return { ok: false, error: 'Armazenamento local indisponível.' };
  }

  try {
    store.setItem(getWorkoutsStorageKey(userId), JSON.stringify(workouts));
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Erro ao salvar treinos no armazenamento local.',
    };
  }
}

export function clearWorkoutsCache(userId = null, storage = undefined) {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.removeItem(getWorkoutsStorageKey(userId));
  } catch {
    // ignore
  }
}

export function loadPendingSync(userId = null, storage = undefined) {
  const store = getStorage(storage);
  if (!store) return { upserts: [], deletes: [] };

  try {
    const raw = store.getItem(getPendingSyncKey(userId));
    if (!raw) return { upserts: [], deletes: [] };
    const parsed = JSON.parse(raw);
    const upserts = Array.isArray(parsed?.upserts)
      ? parsed.upserts.map(sanitizeWorkoutRecord).filter(Boolean)
      : [];
    const deletes = Array.isArray(parsed?.deletes)
      ? parsed.deletes.map(String).filter(Boolean)
      : [];
    return { upserts, deletes };
  } catch {
    return { upserts: [], deletes: [] };
  }
}

export function savePendingSync(userId = null, queue, storage = undefined) {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.setItem(getPendingSyncKey(userId), JSON.stringify(queue));
  } catch {
    // ignore
  }
}

export function clearPendingSync(userId = null, storage = undefined) {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.removeItem(getPendingSyncKey(userId));
  } catch {
    // ignore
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
  if (typeof jsonText !== 'string' || jsonText.length > MAX_IMPORT_BYTES) {
    return {
      ok: false,
      workouts: [],
      routine: null,
      skippedCount: 0,
      error: 'Arquivo muito grande (máximo permitido: 2 MB).',
    };
  }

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

    if (list.length > MAX_IMPORT_ITEMS) {
      return {
        ok: false,
        workouts: [],
        routine: null,
        skippedCount: 0,
        error: `Limite máximo de ${MAX_IMPORT_ITEMS} treinos por importação excedido.`,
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
