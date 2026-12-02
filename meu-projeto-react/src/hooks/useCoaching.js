import { useState, useEffect, useCallback, useMemo } from 'react';
import { isSupabaseConfigured } from '../services/supabaseClient';
import {
  USER_ROLES,
  LINK_STATUS,
  ASSIGNMENT_STATUS,
  validateAssignmentInput,
  validateTemplateInput,
} from '../domain/coaching';
import {
  requestTrainerLinkByCode,
  fetchTrainerStudents,
  fetchStudentTrainers,
  updateLinkStatus,
  fetchStudentWorkoutsForTrainer,
  sendRoutineAssignment,
  updateRoutineAssignment,
  deleteRoutineAssignment,
  fetchAssignedRoutinesForStudent,
  fetchAllAssignedRoutinesByTrainer,
  fetchAssignedRoutinesByTrainer,
  updateAssignmentStatus,
  fetchRoutineTemplates,
  saveRoutineTemplate,
  deleteRoutineTemplate,
} from '../services/coachingService';

export function useCoaching(user, profile) {
  const userId = user?.id ?? null;
  const role = profile?.role ?? null;

  const [trainerLinks, setTrainerLinks] = useState([]);
  const [studentLinks, setStudentLinks] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [trainerAssignments, setTrainerAssignments] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const refreshCoaching = useCallback(async () => {
    if (!userId || !role || !isSupabaseConfigured) {
      setTrainerLinks([]);
      setStudentLinks([]);
      setAssignments([]);
      setTrainerAssignments([]);
      setTemplates([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (role === USER_ROLES.TRAINER) {
        const [linksRes, templatesRes, allAssignRes] = await Promise.all([
          fetchTrainerStudents(userId),
          fetchRoutineTemplates(userId),
          fetchAllAssignedRoutinesByTrainer(userId),
        ]);

        if (linksRes.ok) {
          setStudentLinks(linksRes.links);
        } else {
          setError(linksRes.error);
        }

        if (templatesRes.ok) {
          setTemplates(templatesRes.templates);
        }

        if (allAssignRes.ok) {
          setTrainerAssignments(allAssignRes.assignments);
        }
      } else {
        const [linksRes, assignRes] = await Promise.all([
          fetchStudentTrainers(userId),
          fetchAssignedRoutinesForStudent(userId),
        ]);

        if (linksRes.ok) {
          setTrainerLinks(linksRes.links);
        } else {
          setError(linksRes.error);
        }

        if (assignRes.ok) {
          setAssignments(assignRes.assignments);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [userId, role]);

  useEffect(() => {
    refreshCoaching();
  }, [refreshCoaching]);

  const activeStudents = useMemo(
    () => studentLinks.filter((l) => l.status === LINK_STATUS.ACTIVE),
    [studentLinks]
  );

  const pendingStudentRequests = useMemo(
    () => studentLinks.filter((l) => l.status === LINK_STATUS.PENDING),
    [studentLinks]
  );

  const pendingAssignments = useMemo(
    () => assignments.filter((a) => a.status === ASSIGNMENT_STATUS.PENDING),
    [assignments]
  );

  const requestLink = useCallback(
    async (inviteCode) => {
      const res = await requestTrainerLinkByCode(inviteCode);
      if (res.ok) {
        await refreshCoaching();
      }
      return res;
    },
    [refreshCoaching]
  );

  const approveStudent = useCallback(
    async (linkId) => {
      const res = await updateLinkStatus(linkId, LINK_STATUS.ACTIVE);
      if (res.ok) {
        setStudentLinks((prev) =>
          prev.map((l) => (l.id === linkId ? { ...l, status: LINK_STATUS.ACTIVE } : l))
        );
      }
      return res;
    },
    []
  );

  const revokeLink = useCallback(async (linkId) => {
    const res = await updateLinkStatus(linkId, LINK_STATUS.REVOKED);
    if (res.ok) {
      setStudentLinks((prev) => prev.filter((l) => l.id !== linkId));
      setTrainerLinks((prev) => prev.filter((l) => l.id !== linkId));
    }
    return res;
  }, []);

  const loadStudentDetail = useCallback(
    async (studentId) => {
      if (!userId || !studentId) {
        return { ok: false, workouts: [], assignments: [], error: 'Aluno inválido.' };
      }

      const [workoutsRes, assignRes] = await Promise.all([
        fetchStudentWorkoutsForTrainer(studentId),
        fetchAssignedRoutinesByTrainer(userId, studentId),
      ]);

      return {
        ok: workoutsRes.ok,
        workouts: workoutsRes.workouts ?? [],
        assignments: assignRes.assignments ?? [],
        error: workoutsRes.error || assignRes.error || null,
      };
    },
    [userId]
  );

  const sendAssignment = useCallback(
    async ({ studentId, title, notes, routine }) => {
      if (!userId) return { ok: false, error: 'Usuário não autenticado.' };

      const validation = validateAssignmentInput({ title, notes, routine });
      if (!validation.valid) {
        return {
          ok: false,
          errors: validation.errors,
          error: Object.values(validation.errors)[0],
        };
      }

      const res = await sendRoutineAssignment({
        trainerId: userId,
        studentId,
        ...validation.data,
      });
      if (res.ok && res.assignment) {
        setTrainerAssignments((prev) => [res.assignment, ...prev]);
      }
      return res;
    },
    [userId]
  );

  const updateAssignment = useCallback(
    async ({ assignmentId, title, notes, routine }) => {
      if (!userId || !assignmentId) {
        return { ok: false, error: 'Envio ou usuário inválido.' };
      }

      const validation = validateAssignmentInput({ title, notes, routine });
      if (!validation.valid) {
        return {
          ok: false,
          errors: validation.errors,
          error: Object.values(validation.errors)[0],
        };
      }

      const res = await updateRoutineAssignment({
        assignmentId,
        trainerId: userId,
        ...validation.data,
      });
      if (res.ok && res.assignment) {
        setTrainerAssignments((prev) =>
          prev.map((a) => (a.id === res.assignment.id ? res.assignment : a))
        );
      }
      return res;
    },
    [userId]
  );

  const cancelAssignment = useCallback(
    async (assignmentId) => {
      if (!userId || !assignmentId) {
        return { ok: false, error: 'Envio ou usuário inválido.' };
      }
      const res = await deleteRoutineAssignment(assignmentId, userId);
      if (res.ok) {
        setTrainerAssignments((prev) => prev.filter((a) => a.id !== assignmentId));
      }
      return res;
    },
    [userId]
  );

  const markAssignmentApplied = useCallback(async (assignmentId) => {
    const res = await updateAssignmentStatus(assignmentId, ASSIGNMENT_STATUS.APPLIED);
    if (res.ok) {
      const now = new Date().toISOString();
      setAssignments((prev) =>
        prev.map((a) =>
          a.id === assignmentId
            ? { ...a, status: ASSIGNMENT_STATUS.APPLIED, appliedAt: now }
            : a
        )
      );
    }
    return res;
  }, []);

  const archiveAssignment = useCallback(async (assignmentId) => {
    const res = await updateAssignmentStatus(assignmentId, ASSIGNMENT_STATUS.ARCHIVED);
    if (res.ok) {
      setAssignments((prev) => prev.filter((a) => a.id !== assignmentId));
    }
    return res;
  }, []);

  const saveTemplate = useCallback(
    async ({ id = null, name, description, routine }) => {
      if (!userId) return { ok: false, error: 'Usuário não autenticado.' };

      const validation = validateTemplateInput({ name, description, routine });
      if (!validation.valid) {
        return {
          ok: false,
          errors: validation.errors,
          error: Object.values(validation.errors)[0],
        };
      }

      const res = await saveRoutineTemplate({
        id,
        trainerId: userId,
        ...validation.data,
      });

      if (res.ok && res.template) {
        setTemplates((prev) => {
          const exists = prev.some((t) => t.id === res.template.id);
          if (exists) {
            return prev.map((t) => (t.id === res.template.id ? res.template : t));
          }
          return [res.template, ...prev];
        });
      }

      return res;
    },
    [userId]
  );

  const deleteTemplate = useCallback(
    async (templateId) => {
      if (!userId) return { ok: false, error: 'Usuário não autenticado.' };
      const res = await deleteRoutineTemplate(templateId, userId);
      if (res.ok) {
        setTemplates((prev) => prev.filter((t) => t.id !== templateId));
      }
      return res;
    },
    [userId]
  );

  return {
    trainerLinks,
    studentLinks,
    activeStudents,
    pendingStudentRequests,
    assignments,
    trainerAssignments,
    pendingAssignments,
    templates,
    loading,
    error,
    refreshCoaching,
    requestLink,
    approveStudent,
    revokeLink,
    loadStudentDetail,
    sendAssignment,
    updateAssignment,
    cancelAssignment,
    markAssignmentApplied,
    archiveAssignment,
    saveTemplate,
    deleteTemplate,
  };
}
