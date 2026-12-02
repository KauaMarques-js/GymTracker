import { describe, it, expect, vi } from 'vitest';
import {
  fetchProfile,
  upsertProfile,
  requestTrainerLinkByCode,
  sendRoutineAssignment,
  updateRoutineAssignment,
  deleteRoutineAssignment,
  fetchAssignedRoutinesForStudent,
  fetchAllAssignedRoutinesByTrainer,
  saveRoutineTemplate,
} from './coachingService';
import { createStarterRoutine } from '../domain/routine';

describe('coachingService', () => {
  const trainerId = '11111111-1111-1111-1111-111111111111';
  const studentId = '22222222-2222-2222-2222-222222222222';

  it('fetches and upserts user profile', async () => {
    const maybeSingleMock = vi.fn().mockResolvedValue({
      data: {
        user_id: trainerId,
        role: 'trainer',
        display_name: 'Personal Kauã',
        invite_code: 'PT-ABC123',
      },
      error: null,
    });
    const eqMock = vi.fn(() => ({ maybeSingle: maybeSingleMock }));
    const selectMock = vi.fn(() => ({ eq: eqMock }));

    const singleUpsertMock = vi.fn().mockResolvedValue({
      data: {
        user_id: trainerId,
        role: 'trainer',
        display_name: 'Personal Kauã',
        invite_code: 'PT-ABC123',
      },
      error: null,
    });
    const selectUpsertMock = vi.fn(() => ({ single: singleUpsertMock }));
    const upsertMock = vi.fn(() => ({ select: selectUpsertMock }));

    const client = {
      from: vi.fn(() => ({
        select: selectMock,
        upsert: upsertMock,
      })),
    };

    const fetched = await fetchProfile(trainerId, client);
    expect(fetched.ok).toBe(true);
    expect(fetched.profile).toMatchObject({
      userId: trainerId,
      role: 'trainer',
      displayName: 'Personal Kauã',
      inviteCode: 'PT-ABC123',
    });

    const saved = await upsertProfile(
      trainerId,
      { role: 'trainer', displayName: 'Personal Kauã', inviteCode: 'PT-ABC123' },
      client
    );
    expect(saved.ok).toBe(true);
    expect(saved.profile?.inviteCode).toBe('PT-ABC123');
  });

  it('calls request_trainer_link RPC with normalized code', async () => {
    const rpcMock = vi.fn().mockResolvedValue({
      data: [
        {
          link_id: 'link-1',
          trainer_id: trainerId,
          trainer_name: 'Personal Kauã',
          status: 'pending',
        },
      ],
      error: null,
    });

    const client = { rpc: rpcMock };
    const res = await requestTrainerLinkByCode('  pt-abc123 ', client);

    expect(rpcMock).toHaveBeenCalledWith('request_trainer_link', {
      p_invite_code: 'PT-ABC123',
    });
    expect(res).toEqual({
      ok: true,
      link: {
        id: 'link-1',
        trainerId,
        trainerName: 'Personal Kauã',
        status: 'pending',
      },
      error: null,
    });
  });

  it('sends and fetches assigned routines with trainer names', async () => {
    const starter = createStarterRoutine();

    const singleInsertMock = vi.fn().mockResolvedValue({
      data: {
        id: 'assign-1',
        trainer_id: trainerId,
        student_id: studentId,
        title: 'Ficha A/B',
        notes: 'Foco em técnica',
        routine_json: starter,
        status: 'pending',
        sent_at: '2026-12-01T12:00:00.000Z',
        applied_at: null,
      },
      error: null,
    });
    const insertSelectMock = vi.fn(() => ({ single: singleInsertMock }));
    const insertMock = vi.fn(() => ({ select: insertSelectMock }));

    const orderMock = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'assign-1',
          trainer_id: trainerId,
          student_id: studentId,
          title: 'Ficha A/B',
          notes: 'Foco em técnica',
          routine_json: starter,
          status: 'pending',
          sent_at: '2026-12-01T12:00:00.000Z',
          applied_at: null,
        },
      ],
      error: null,
    });
    const neqMock = vi.fn(() => ({ order: orderMock }));
    const eqStudentMock = vi.fn(() => ({ neq: neqMock }));
    const selectAssignMock = vi.fn(() => ({ eq: eqStudentMock }));

    const inMock = vi.fn().mockResolvedValue({
      data: [{ user_id: trainerId, display_name: 'Personal Kauã', role: 'trainer' }],
      error: null,
    });
    const selectProfilesMock = vi.fn(() => ({ in: inMock }));

    const client = {
      from: vi.fn((table) => {
        if (table === 'profiles') {
          return { select: selectProfilesMock };
        }
        return { insert: insertMock, select: selectAssignMock };
      }),
    };

    const sent = await sendRoutineAssignment(
      {
        trainerId,
        studentId,
        title: 'Ficha A/B',
        notes: 'Foco em técnica',
        routine: starter,
      },
      client
    );
    expect(sent.ok).toBe(true);
    expect(sent.assignment?.title).toBe('Ficha A/B');

    const fetched = await fetchAssignedRoutinesForStudent(studentId, client);
    expect(fetched.ok).toBe(true);
    expect(fetched.assignments).toHaveLength(1);
    expect(fetched.assignments[0].trainerName).toBe('Personal Kauã');
  });

  it('creates a reusable routine template', async () => {
    const starter = createStarterRoutine();
    const singleMock = vi.fn().mockResolvedValue({
      data: {
        id: 'tpl-1',
        trainer_id: trainerId,
        name: 'ABC Hipertrofia',
        description: '5x semana',
        routine_json: starter,
        created_at: '2026-12-01T10:00:00Z',
        updated_at: '2026-12-01T10:00:00Z',
      },
      error: null,
    });
    const selectMock = vi.fn(() => ({ single: singleMock }));
    const insertMock = vi.fn(() => ({ select: selectMock }));
    const client = {
      from: vi.fn(() => ({ insert: insertMock })),
    };

    const res = await saveRoutineTemplate(
      {
        trainerId,
        name: 'ABC Hipertrofia',
        description: '5x semana',
        routine: starter,
      },
      client
    );
    expect(res.ok).toBe(true);
    expect(res.template?.name).toBe('ABC Hipertrofia');
  });

  it('updates and cancels (deletes) an assigned routine', async () => {
    const starter = createStarterRoutine();
    const singleMock = vi.fn().mockResolvedValue({
      data: {
        id: 'assign-1',
        trainer_id: trainerId,
        student_id: studentId,
        title: 'Ficha Atualizada',
        notes: 'Ajustado',
        routine_json: starter,
        status: 'pending',
        sent_at: '2026-12-01T14:00:00Z',
        applied_at: null,
      },
      error: null,
    });
    const selectMock = vi.fn(() => ({ single: singleMock }));
    const eqTrainerUpdate = vi.fn(() => ({ select: selectMock }));
    const eqIdUpdate = vi.fn(() => ({ eq: eqTrainerUpdate }));
    const updateMock = vi.fn(() => ({ eq: eqIdUpdate }));

    const eqTrainerDel = vi.fn().mockResolvedValue({ error: null });
    const eqIdDel = vi.fn(() => ({ eq: eqTrainerDel }));
    const deleteMock = vi.fn(() => ({ eq: eqIdDel }));

    const client = {
      from: vi.fn(() => ({
        update: updateMock,
        delete: deleteMock,
      })),
    };

    const updated = await updateRoutineAssignment(
      {
        assignmentId: 'assign-1',
        trainerId,
        title: 'Ficha Atualizada',
        notes: 'Ajustado',
        routine: starter,
      },
      client
    );
    expect(updated.ok).toBe(true);
    expect(updated.assignment?.title).toBe('Ficha Atualizada');

    const cancelled = await deleteRoutineAssignment('assign-1', trainerId, client);
    expect(cancelled).toEqual({ ok: true, error: null });
  });

  it('fetches all assigned routines by trainer', async () => {
    const starter = createStarterRoutine();
    const orderMock = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'a1',
          trainer_id: trainerId,
          student_id: studentId,
          title: 'Ficha A',
          notes: '',
          routine_json: starter,
          status: 'pending',
          sent_at: '2026-12-01T14:00:00Z',
          applied_at: null,
        },
      ],
      error: null,
    });
    const eqMock = vi.fn(() => ({ order: orderMock }));
    const selectMock = vi.fn(() => ({ eq: eqMock }));
    const client = { from: vi.fn(() => ({ select: selectMock })) };

    const res = await fetchAllAssignedRoutinesByTrainer(trainerId, client);
    expect(res.ok).toBe(true);
    expect(res.assignments).toHaveLength(1);
    expect(res.assignments[0].title).toBe('Ficha A');
  });
});
