import { supabase } from './supabaseClient';
import { mapRowToWorkout } from './cloudSync';
import { sanitizeRoutine } from '../domain/routine';
import {
  USER_ROLES,
  normalizeInviteCode,
  generateTrainerInviteCode,
} from '../domain/coaching';

const PROFILE_COLUMNS = 'user_id, role, display_name, invite_code, created_at, updated_at';
const WORKOUT_COLUMNS =
  'id, user_id, exercise, weight, sets, reps, set_method, workout_date, notes, created_at';

function mapProfileRow(row) {
  if (!row) return null;
  return {
    userId: row.user_id,
    role: row.role === USER_ROLES.TRAINER ? USER_ROLES.TRAINER : USER_ROLES.STUDENT,
    displayName: row.display_name ?? '',
    inviteCode: row.invite_code ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function fetchProfile(userId, client = supabase) {
  if (!client || !userId) return { ok: false, profile: null, error: 'Cliente indisponível.' };

  const { data, error } = await client
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    return { ok: false, profile: null, error: error.message };
  }

  return { ok: true, profile: mapProfileRow(data), error: null };
}

export async function upsertProfile(
  userId,
  { role = USER_ROLES.STUDENT, displayName = '', inviteCode = null },
  client = supabase
) {
  if (!client || !userId) return { ok: false, profile: null, error: 'Cliente indisponível.' };

  const safeRole = role === USER_ROLES.TRAINER ? USER_ROLES.TRAINER : USER_ROLES.STUDENT;
  const resolvedCode =
    safeRole === USER_ROLES.TRAINER
      ? normalizeInviteCode(inviteCode) || generateTrainerInviteCode()
      : null;

  const { data, error } = await client
    .from('profiles')
    .upsert(
      {
        user_id: userId,
        role: safeRole,
        display_name: String(displayName ?? '').trim().slice(0, 80),
        invite_code: resolvedCode,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    )
    .select(PROFILE_COLUMNS)
    .single();

  if (error) {
    return { ok: false, profile: null, error: error.message };
  }

  return { ok: true, profile: mapProfileRow(data), error: null };
}

export async function requestTrainerLinkByCode(inviteCode, client = supabase) {
  if (!client) return { ok: false, link: null, error: 'Cliente indisponível.' };

  const cleanCode = normalizeInviteCode(inviteCode);
  if (!cleanCode) {
    return { ok: false, link: null, error: 'Informe o código do Personal.' };
  }

  const { data, error } = await client.rpc('request_trainer_link', {
    p_invite_code: cleanCode,
  });

  if (error) {
    return { ok: false, link: null, error: error.message };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    return { ok: false, link: null, error: 'Não foi possível solicitar vínculo.' };
  }

  return {
    ok: true,
    link: {
      id: row.link_id,
      trainerId: row.trainer_id,
      trainerName: row.trainer_name,
      status: row.status,
    },
    error: null,
  };
}

async function fetchProfilesMap(userIds, client) {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueIds.length === 0) return new Map();

  const { data, error } = await client
    .from('profiles')
    .select('user_id, display_name, role')
    .in('user_id', uniqueIds);

  if (error || !Array.isArray(data)) return new Map();

  const map = new Map();
  for (const row of data) {
    map.set(row.user_id, {
      displayName: row.display_name?.trim() || 'Usuário',
      role: row.role,
    });
  }
  return map;
}

export async function fetchTrainerStudents(trainerId, client = supabase) {
  if (!client || !trainerId) return { ok: false, links: [], error: 'Cliente indisponível.' };

  const { data, error } = await client
    .from('trainer_students')
    .select('id, trainer_id, student_id, status, created_at, updated_at')
    .eq('trainer_id', trainerId)
    .in('status', ['pending', 'active'])
    .order('created_at', { ascending: false });

  if (error) {
    return { ok: false, links: [], error: error.message };
  }

  const rows = data ?? [];
  const profileMap = await fetchProfilesMap(
    rows.map((r) => r.student_id),
    client
  );

  const links = rows.map((r) => ({
    id: r.id,
    trainerId: r.trainer_id,
    studentId: r.student_id,
    studentName: profileMap.get(r.student_id)?.displayName || 'Aluno',
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  return { ok: true, links, error: null };
}

export async function fetchStudentTrainers(studentId, client = supabase) {
  if (!client || !studentId) return { ok: false, links: [], error: 'Cliente indisponível.' };

  const { data, error } = await client
    .from('trainer_students')
    .select('id, trainer_id, student_id, status, created_at, updated_at')
    .eq('student_id', studentId)
    .in('status', ['pending', 'active'])
    .order('created_at', { ascending: false });

  if (error) {
    return { ok: false, links: [], error: error.message };
  }

  const rows = data ?? [];
  const profileMap = await fetchProfilesMap(
    rows.map((r) => r.trainer_id),
    client
  );

  const links = rows.map((r) => ({
    id: r.id,
    trainerId: r.trainer_id,
    studentId: r.student_id,
    trainerName: profileMap.get(r.trainer_id)?.displayName || 'Personal Trainer',
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  return { ok: true, links, error: null };
}

export async function updateLinkStatus(linkId, status, client = supabase) {
  if (!client || !linkId) return { ok: false, error: 'Cliente indisponível.' };

  const { error } = await client
    .from('trainer_students')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', linkId);

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function fetchStudentWorkoutsForTrainer(studentId, client = supabase) {
  if (!client || !studentId) return { ok: false, workouts: [], error: 'Cliente indisponível.' };

  const { data, error } = await client
    .from('workouts')
    .select(WORKOUT_COLUMNS)
    .eq('user_id', studentId)
    .order('workout_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    return { ok: false, workouts: [], error: error.message };
  }

  const workouts = (data ?? []).map(mapRowToWorkout).filter(Boolean);
  return { ok: true, workouts, error: null };
}

export async function sendRoutineAssignment(
  { trainerId, studentId, title, notes = '', routine },
  client = supabase
) {
  if (!client || !trainerId || !studentId) {
    return { ok: false, assignment: null, error: 'Dados incompletos.' };
  }

  const { data, error } = await client
    .from('assigned_routines')
    .insert({
      trainer_id: trainerId,
      student_id: studentId,
      title: String(title ?? '').trim(),
      notes: String(notes ?? '').trim(),
      routine_json: sanitizeRoutine(routine),
      status: 'pending',
    })
    .select('id, trainer_id, student_id, title, notes, routine_json, status, sent_at, applied_at')
    .single();

  if (error) {
    return { ok: false, assignment: null, error: error.message };
  }

  return {
    ok: true,
    assignment: {
      id: data.id,
      trainerId: data.trainer_id,
      studentId: data.student_id,
      title: data.title,
      notes: data.notes ?? '',
      routine: sanitizeRoutine(data.routine_json),
      status: data.status,
      sentAt: data.sent_at,
      appliedAt: data.applied_at,
    },
    error: null,
  };
}

export async function fetchAssignedRoutinesForStudent(studentId, client = supabase) {
  if (!client || !studentId) return { ok: false, assignments: [], error: 'Cliente indisponível.' };

  const { data, error } = await client
    .from('assigned_routines')
    .select('id, trainer_id, student_id, title, notes, routine_json, status, sent_at, applied_at')
    .eq('student_id', studentId)
    .neq('status', 'archived')
    .order('sent_at', { ascending: false });

  if (error) {
    return { ok: false, assignments: [], error: error.message };
  }

  const rows = data ?? [];
  const profileMap = await fetchProfilesMap(
    rows.map((r) => r.trainer_id),
    client
  );

  const assignments = rows.map((r) => ({
    id: r.id,
    trainerId: r.trainer_id,
    trainerName: profileMap.get(r.trainer_id)?.displayName || 'Personal Trainer',
    studentId: r.student_id,
    title: r.title,
    notes: r.notes ?? '',
    routine: sanitizeRoutine(r.routine_json),
    status: r.status,
    sentAt: r.sent_at,
    appliedAt: r.applied_at,
  }));

  return { ok: true, assignments, error: null };
}

export async function fetchAllAssignedRoutinesByTrainer(trainerId, client = supabase) {
  if (!client || !trainerId) {
    return { ok: false, assignments: [], error: 'Cliente indisponível.' };
  }

  const { data, error } = await client
    .from('assigned_routines')
    .select('id, trainer_id, student_id, title, notes, routine_json, status, sent_at, applied_at')
    .eq('trainer_id', trainerId)
    .order('sent_at', { ascending: false });

  if (error) {
    return { ok: false, assignments: [], error: error.message };
  }

  const assignments = (data ?? []).map((r) => ({
    id: r.id,
    trainerId: r.trainer_id,
    studentId: r.student_id,
    title: r.title,
    notes: r.notes ?? '',
    routine: sanitizeRoutine(r.routine_json),
    status: r.status,
    sentAt: r.sent_at,
    appliedAt: r.applied_at,
  }));

  return { ok: true, assignments, error: null };
}

export async function fetchAssignedRoutinesByTrainer(trainerId, studentId, client = supabase) {
  if (!client || !trainerId || !studentId) {
    return { ok: false, assignments: [], error: 'Cliente indisponível.' };
  }

  const { data, error } = await client
    .from('assigned_routines')
    .select('id, trainer_id, student_id, title, notes, routine_json, status, sent_at, applied_at')
    .eq('trainer_id', trainerId)
    .eq('student_id', studentId)
    .order('sent_at', { ascending: false });

  if (error) {
    return { ok: false, assignments: [], error: error.message };
  }

  const assignments = (data ?? []).map((r) => ({
    id: r.id,
    trainerId: r.trainer_id,
    studentId: r.student_id,
    title: r.title,
    notes: r.notes ?? '',
    routine: sanitizeRoutine(r.routine_json),
    status: r.status,
    sentAt: r.sent_at,
    appliedAt: r.applied_at,
  }));

  return { ok: true, assignments, error: null };
}

export async function updateAssignmentStatus(assignmentId, status, client = supabase) {
  if (!client || !assignmentId) return { ok: false, error: 'Cliente indisponível.' };

  const patch = {
    status,
    ...(status === 'applied' ? { applied_at: new Date().toISOString() } : {}),
  };

  const { error } = await client
    .from('assigned_routines')
    .update(patch)
    .eq('id', assignmentId);

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function updateRoutineAssignment(
  { assignmentId, trainerId, title, notes = '', routine },
  client = supabase
) {
  if (!client || !assignmentId || !trainerId) {
    return { ok: false, assignment: null, error: 'Dados incompletos.' };
  }

  const { data, error } = await client
    .from('assigned_routines')
    .update({
      title: String(title ?? '').trim(),
      notes: String(notes ?? '').trim(),
      routine_json: sanitizeRoutine(routine),
      status: 'pending',
      sent_at: new Date().toISOString(),
      applied_at: null,
    })
    .eq('id', assignmentId)
    .eq('trainer_id', trainerId)
    .select('id, trainer_id, student_id, title, notes, routine_json, status, sent_at, applied_at')
    .single();

  if (error) {
    return { ok: false, assignment: null, error: error.message };
  }

  return {
    ok: true,
    assignment: {
      id: data.id,
      trainerId: data.trainer_id,
      studentId: data.student_id,
      title: data.title,
      notes: data.notes ?? '',
      routine: sanitizeRoutine(data.routine_json),
      status: data.status,
      sentAt: data.sent_at,
      appliedAt: data.applied_at,
    },
    error: null,
  };
}

export async function deleteRoutineAssignment(assignmentId, trainerId, client = supabase) {
  if (!client || !assignmentId || !trainerId) {
    return { ok: false, error: 'Cliente indisponível.' };
  }

  const { error } = await client
    .from('assigned_routines')
    .delete()
    .eq('id', assignmentId)
    .eq('trainer_id', trainerId);

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function fetchRoutineTemplates(trainerId, client = supabase) {
  if (!client || !trainerId) return { ok: false, templates: [], error: 'Cliente indisponível.' };

  const { data, error } = await client
    .from('routine_templates')
    .select('id, trainer_id, name, description, routine_json, created_at, updated_at')
    .eq('trainer_id', trainerId)
    .order('updated_at', { ascending: false });

  if (error) {
    return { ok: false, templates: [], error: error.message };
  }

  const templates = (data ?? []).map((r) => ({
    id: r.id,
    trainerId: r.trainer_id,
    name: r.name,
    description: r.description ?? '',
    routine: sanitizeRoutine(r.routine_json),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  return { ok: true, templates, error: null };
}

export async function saveRoutineTemplate(
  { id = null, trainerId, name, description = '', routine },
  client = supabase
) {
  if (!client || !trainerId) {
    return { ok: false, template: null, error: 'Cliente indisponível.' };
  }

  const payload = {
    trainer_id: trainerId,
    name: String(name ?? '').trim(),
    description: String(description ?? '').trim(),
    routine_json: sanitizeRoutine(routine),
    updated_at: new Date().toISOString(),
  };

  const query = id
    ? client
        .from('routine_templates')
        .update(payload)
        .eq('id', id)
        .eq('trainer_id', trainerId)
    : client.from('routine_templates').insert(payload);

  const { data, error } = await query
    .select('id, trainer_id, name, description, routine_json, created_at, updated_at')
    .single();

  if (error) {
    return { ok: false, template: null, error: error.message };
  }

  return {
    ok: true,
    template: {
      id: data.id,
      trainerId: data.trainer_id,
      name: data.name,
      description: data.description ?? '',
      routine: sanitizeRoutine(data.routine_json),
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    },
    error: null,
  };
}

export async function deleteRoutineTemplate(templateId, trainerId, client = supabase) {
  if (!client || !templateId || !trainerId) {
    return { ok: false, error: 'Cliente indisponível.' };
  }

  const { error } = await client
    .from('routine_templates')
    .delete()
    .eq('id', templateId)
    .eq('trainer_id', trainerId);

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}
