export const DEFAULT_EXERCISES = [
  // Peito
  'Supino Reto',
  'Supino Inclinado',
  'Supino Declinado',
  'Supino com Halteres',
  'Crucifixo',
  'Crossover',
  'Peck Deck (Voador)',
  'Flexão de Braço',
  'Paralelas (Mergulho)',
  // Costas
  'Puxada Frontal',
  'Puxada Triângulo',
  'Barra Fixa',
  'Remada Curvada',
  'Remada Baixa',
  'Remada Unilateral (Serrote)',
  'Remada Cavalinho',
  'Pulldown',
  'Levantamento Terra',
  // Ombros e Trapézio
  'Desenvolvimento',
  'Desenvolvimento com Halteres',
  'Elevação Lateral',
  'Elevação Frontal',
  'Crucifixo Inverso',
  'Face Pull',
  'Encolhimento de Ombros',
  // Bíceps e Antebraço
  'Rosca Direta',
  'Rosca Alternada',
  'Rosca Martelo',
  'Rosca Scott',
  'Rosca Concentrada',
  'Rosca Inversa',
  // Tríceps
  'Tríceps Pulley',
  'Tríceps Corda',
  'Tríceps Testa',
  'Tríceps Francês',
  'Tríceps Banco',
  // Pernas e Glúteos
  'Agachamento Livre',
  'Agachamento Búlgaro',
  'Agachamento Hack',
  'Agachamento Sumô',
  'Leg Press',
  'Cadeira Extensora',
  'Mesa Flexora',
  'Cadeira Flexora',
  'Stiff',
  'Afundo (Passada)',
  'Elevação Pélvica',
  'Cadeira Abdutora',
  'Cadeira Adutora',
  'Panturrilha em Pé',
  'Panturrilha Sentado',
  // Core / Peso Corporal
  'Abdominal Supra',
  'Abdominal Infra',
  'Abdominal Remador',
  'Abdominal na Polia',
  'Prancha',
  'Elevação de Pernas na Barra',
  'Hiperextensão Lombar',
];

export const DEFAULT_SET_METHOD = 'normal';

export const SET_METHODS = [
  {
    id: 'normal',
    label: 'Tradicional (Normal)',
    shortLabel: 'Normal',
    description: 'Séries contínuas com carga e repetições fixas e descanso padrão.',
  },
  {
    id: 'feeder',
    label: 'Feeder (Preparatória)',
    shortLabel: 'Feeder',
    description: 'Série preparatória com carga intermediária e poucas reps para ativação sem fadiga.',
  },
  {
    id: 'warmup',
    label: 'Aquecimento',
    shortLabel: 'Aquecimento',
    description: 'Série leve para lubrificação articular e aquecimento muscular antes das cargas principais.',
  },
  {
    id: 'working',
    label: 'Série de Trabalho',
    shortLabel: 'Trabalho',
    description: 'Série principal de estímulo com intensidade alta e proximidade da falha.',
  },
  {
    id: 'top_set',
    label: 'Top Set',
    shortLabel: 'Top Set',
    description: 'Série mais pesada do exercício, buscando máxima carga com boa execução.',
  },
  {
    id: 'back_off',
    label: 'Back-off Set',
    shortLabel: 'Back-off',
    description: 'Série após o Top Set com redução de carga (10–25%) para acumular volume.',
  },
  {
    id: 'rest_pause',
    label: 'Rest-Pause',
    shortLabel: 'Rest-Pause',
    description: 'Execução até próximo da falha, pausa curta de 10–20s e mais repetições na mesma série.',
  },
  {
    id: 'cluster',
    label: 'Cluster Set',
    shortLabel: 'Cluster',
    description: 'Série dividida em mini-blocos (ex.: 3+3+3 reps) com micro-pausas de 15–30s.',
  },
  {
    id: 'pyramid',
    label: 'Pirâmide',
    shortLabel: 'Pirâmide',
    description: 'Variação progressiva de carga e repetições entre as séries (crescente ou decrescente).',
  },
  {
    id: 'drop_set',
    label: 'Drop-Set',
    shortLabel: 'Drop-Set',
    description: 'Redução imediata da carga após a falha para continuar realizando repetições sem pausa.',
  },
  {
    id: 'bi_set',
    label: 'Bi-Set / Super-Set',
    shortLabel: 'Bi-Set',
    description: 'Dois exercícios executados em sequência sem descanso entre eles.',
  },
  {
    id: 'myo_reps',
    label: 'Myo-Reps',
    shortLabel: 'Myo-Reps',
    description: 'Série de ativação seguida de mini-séries de 3–5 reps com pausas curtas até queda de rendimento.',
  },
  {
    id: 'fst7',
    label: 'FST-7',
    shortLabel: 'FST-7',
    description: '7 séries com descansos curtos (30–45s) para alto estresse metabólico e pump.',
  },
  {
    id: 'isometric',
    label: 'Isometria',
    shortLabel: 'Isometria',
    description: 'Sustentação estática no ponto de maior tensão durante ou ao final da série.',
  },
];

const SET_METHOD_MAP = new Map(SET_METHODS.map((m) => [m.id, m]));

export function normalizeSetMethod(value) {
  return typeof value === 'string' && SET_METHOD_MAP.has(value)
    ? value
    : DEFAULT_SET_METHOD;
}

export function getSetMethodLabel(methodId, { short = false } = {}) {
  const method = SET_METHOD_MAP.get(methodId);
  if (!method) {
    return short ? 'Normal' : 'Tradicional (Normal)';
  }
  return short ? method.shortLabel : method.label;
}

export function getSetMethodDescription(methodId) {
  return SET_METHOD_MAP.get(methodId)?.description ?? '';
}

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Gera um identificador único usando crypto.randomUUID com fallback seguro.
 */
export function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Retorna a data local no formato YYYY-MM-DD sem deslocamento de fuso UTC.
 */
export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseIsoDateParts(isoDate) {
  if (typeof isoDate !== 'string' || !ISO_DATE_REGEX.test(isoDate)) {
    return null;
  }
  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  // Valida calendário real (ex.: rejeita 2026-02-30)
  const check = new Date(year, month - 1, day);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return null;
  }

  return { yearStr, monthStr, dayStr };
}

/**
 * Formata YYYY-MM-DD para DD/MM/YYYY sem conversão UTC.
 */
export function formatDateBR(isoDate) {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return '';
  return `${parts.dayStr}/${parts.monthStr}/${parts.yearStr}`;
}

/**
 * Formata YYYY-MM-DD para DD/MM sem conversão UTC.
 */
export function formatShortDateBR(isoDate) {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return '';
  return `${parts.dayStr}/${parts.monthStr}`;
}

/**
 * Formata a carga para exibição, retornando "Sem carga" quando zerada.
 */
export function formatWeightLabel(weight) {
  const w = Number(weight);
  if (!Number.isFinite(w) || w <= 0) {
    return 'Sem carga';
  }
  return `${w} kg`;
}

/**
 * Normaliza espaços extras no nome do exercício.
 */
export function normalizeExerciseName(name) {
  return String(name ?? '').trim().replace(/\s+/g, ' ');
}

/**
 * Calcula 1RM estimado pela fórmula de Epley.
 */
export function calculateEstimated1RM(weight, reps) {
  const w = Number(weight);
  const r = Number(reps);
  if (!Number.isFinite(w) || !Number.isFinite(r) || w <= 0 || r <= 0) {
    return 0;
  }
  if (r <= 1) return Math.round(w * 10) / 10;
  return Math.round(w * (1 + r / 30) * 10) / 10;
}

/**
 * Calcula o volume total (carga * repetições * séries).
 */
export function calculateVolume(weight, reps, sets = 1) {
  const w = Number(weight);
  const r = Number(reps);
  const s = Number(sets);
  if (!Number.isFinite(w) || !Number.isFinite(r) || !Number.isFinite(s) || w <= 0 || r <= 0 || s <= 0) {
    return 0;
  }
  return Math.round(w * r * s * 10) / 10;
}

/**
 * Valida e normaliza os dados de entrada de um treino.
 */
export function validateWorkoutInput({
  exercise,
  weight,
  reps,
  sets = 1,
  setMethod = DEFAULT_SET_METHOD,
  date,
  notes = '',
}) {
  const errors = {};

  const normalizedExercise = normalizeExerciseName(exercise);
  if (normalizedExercise.length < 2 || normalizedExercise.length > 60) {
    errors.exercise = 'Informe um exercício entre 2 e 60 caracteres.';
  }

  const isBlankWeight =
    weight === '' ||
    weight === null ||
    weight === undefined ||
    (typeof weight === 'string' && weight.trim() === '');
  const parsedWeight = isBlankWeight ? NaN : Number(weight);
  if (!Number.isFinite(parsedWeight) || parsedWeight < 0 || parsedWeight > 1000) {
    errors.weight = 'A carga deve estar entre 0 e 1000 kg.';
  }

  const parsedReps = Number(reps);
  if (!Number.isInteger(parsedReps) || parsedReps < 1 || parsedReps > 200) {
    errors.reps = 'As repetições devem ser um número inteiro entre 1 e 200.';
  }

  const parsedSets = Number(sets);
  if (!Number.isInteger(parsedSets) || parsedSets < 1 || parsedSets > 50) {
    errors.sets = 'As séries devem ser um número inteiro entre 1 e 50.';
  }

  if (!parseIsoDateParts(date)) {
    errors.date = 'Informe uma data válida (AAAA-MM-DD).';
  }

  const normalizedNotes = String(notes ?? '').trim();
  if (normalizedNotes.length > 200) {
    errors.notes = 'As observações devem ter no máximo 200 caracteres.';
  }

  let normalizedSetMethod = DEFAULT_SET_METHOD;
  if (setMethod !== undefined && setMethod !== null && setMethod !== '') {
    if (typeof setMethod !== 'string' || !SET_METHOD_MAP.has(setMethod)) {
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
          weight: Math.round(parsedWeight * 10) / 10,
          reps: parsedReps,
          sets: parsedSets,
          setMethod: normalizedSetMethod,
          date,
          notes: normalizedNotes,
        }
      : null,
  };
}

/**
 * Sanitiza um registro bruto (incluindo registros legados sem sets/notes).
 * Retorna null se o registro for inválido.
 */
export function sanitizeWorkoutRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const setsValue = raw.sets === undefined || raw.sets === null || raw.sets === '' ? 1 : Number(raw.sets);
  const notesValue = typeof raw.notes === 'string' ? raw.notes : '';

  const validation = validateWorkoutInput({
    exercise: raw.exercise,
    weight: raw.weight,
    reps: raw.reps,
    sets: setsValue,
    setMethod: normalizeSetMethod(raw.setMethod),
    date: raw.date,
    notes: notesValue,
  });

  if (!validation.valid) return null;

  const id =
    raw.id !== undefined && raw.id !== null && String(raw.id).trim() !== ''
      ? String(raw.id)
      : generateId();

  const createdAt =
    typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
      ? raw.createdAt
      : Number.isFinite(Number(raw.id))
        ? Number(raw.id)
        : Date.now();

  return {
    id,
    ...validation.data,
    createdAt,
  };
}

/**
 * Retorna lista única de exercícios ordenada alfabeticamente, preservando o primeiro casing encontrado.
 */
export function getUniqueExercises(workouts) {
  const seen = new Map();
  for (const w of workouts) {
    const key = normalizeExerciseName(w.exercise).toLowerCase();
    if (key && !seen.has(key)) {
      seen.set(key, normalizeExerciseName(w.exercise));
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

function compareWorkoutsChronological(a, b) {
  if (a.date !== b.date) {
    return a.date < b.date ? -1 : 1;
  }
  const aCreated = a.createdAt ?? 0;
  const bCreated = b.createdAt ?? 0;
  if (aCreated !== bCreated) {
    return aCreated - bCreated;
  }
  return String(a.id).localeCompare(String(b.id));
}

/**
 * Mapa por exercício (chave lowercase) com maior carga, maior 1RM e último treino.
 */
export function getExercisePRMap(workouts) {
  const map = new Map();
  const sorted = [...workouts].sort(compareWorkoutsChronological);

  for (const w of sorted) {
    const key = normalizeExerciseName(w.exercise).toLowerCase();
    const est1RM = calculateEstimated1RM(w.weight, w.reps);
    const existing = map.get(key);

    if (!existing) {
      map.set(key, {
        exercise: w.exercise,
        maxWeight: w.weight,
        max1RM: est1RM,
        lastWorkout: w,
      });
    } else {
      map.set(key, {
        exercise: existing.exercise,
        maxWeight: Math.max(existing.maxWeight, w.weight),
        max1RM: Math.max(existing.max1RM, est1RM),
        lastWorkout: w,
      });
    }
  }

  return map;
}

/**
 * Calcula métricas globais para os cartões de KPI do dashboard.
 */
export function computeDashboardMetrics(workouts) {
  if (!Array.isArray(workouts) || workouts.length === 0) {
    return {
      totalWorkouts: 0,
      totalVolume: 0,
      uniqueExerciseCount: 0,
      best1RM: null,
    };
  }

  let totalVolume = 0;
  let best1RM = null;

  for (const w of workouts) {
    totalVolume += calculateVolume(w.weight, w.reps, w.sets);
    const est1RM = calculateEstimated1RM(w.weight, w.reps);
    if (est1RM > 0 && (!best1RM || est1RM > best1RM.value)) {
      best1RM = { value: est1RM, exercise: w.exercise };
    }
  }

  return {
    totalWorkouts: workouts.length,
    totalVolume: Math.round(totalVolume * 10) / 10,
    uniqueExerciseCount: getUniqueExercises(workouts).length,
    best1RM,
  };
}

/**
 * Retorna a série temporal de progresso de um exercício, ordenada cronologicamente,
 * com volume, 1RM estimado, labels formatados e flag isPR quando bate recorde de carga.
 */
export function computeExerciseProgress(workouts, exerciseName) {
  const targetKey = normalizeExerciseName(exerciseName).toLowerCase();
  if (!targetKey) return [];

  const filtered = workouts
    .filter((w) => normalizeExerciseName(w.exercise).toLowerCase() === targetKey)
    .sort(compareWorkoutsChronological);

  let runningMaxWeight = 0;

  return filtered.map((w) => {
    const isPR = w.weight > 0 && w.weight > runningMaxWeight;
    if (isPR) {
      runningMaxWeight = w.weight;
    }

    return {
      ...w,
      volume: calculateVolume(w.weight, w.reps, w.sets),
      estimated1RM: calculateEstimated1RM(w.weight, w.reps),
      dateLabel: formatShortDateBR(w.date),
      fullDate: formatDateBR(w.date),
      isPR,
    };
  });
}

/**
 * Formata segundos totais no padrão MM:SS para o cronômetro de descanso.
 */
export function formatTimer(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const minutes = String(Math.floor(safe / 60)).padStart(2, '0');
  const seconds = String(safe % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

/**
 * Filtra os treinos de uma data específica (YYYY-MM-DD), ordenados do mais recente ao mais antigo.
 */
export function getWorkoutsByDate(workouts, isoDate) {
  if (!Array.isArray(workouts) || !isoDate) return [];
  return workouts
    .filter((w) => w.date === isoDate)
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}
