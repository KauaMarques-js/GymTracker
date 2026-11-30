import { createEmptyRoutine, sanitizeRoutine } from '../domain/routine';

export const ROUTINE_STORAGE_KEY = 'gym-tracker-routine';

function getStorage(customStorage) {
  if (customStorage) return customStorage;
  if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return null;
}

export function getRoutineStorageKey(userId = null) {
  return userId ? `${ROUTINE_STORAGE_KEY}:${userId}` : ROUTINE_STORAGE_KEY;
}

export function loadRoutine(storage = undefined, userId = null) {
  const store = getStorage(storage);
  if (!store) return createEmptyRoutine();

  try {
    const raw = store.getItem(getRoutineStorageKey(userId));
    if (!raw) return createEmptyRoutine();
    const parsed = JSON.parse(raw);
    return sanitizeRoutine(parsed);
  } catch {
    return createEmptyRoutine();
  }
}

export function saveRoutine(routine, storage = undefined, userId = null) {
  const store = getStorage(storage);
  if (!store) {
    return { ok: false, error: 'Armazenamento local indisponível.' };
  }

  try {
    store.setItem(getRoutineStorageKey(userId), JSON.stringify(routine));
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Erro ao salvar rotina no armazenamento local.',
    };
  }
}

export function clearRoutineCache(userId = null, storage = undefined) {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.removeItem(getRoutineStorageKey(userId));
  } catch {
    // ignore
  }
}
