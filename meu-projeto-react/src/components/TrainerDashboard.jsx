import React, { useState, useMemo } from 'react';
import {
  Users,
  Copy,
  RefreshCw,
  Check,
  X,
  Send,
  Activity,
  Trash2,
  Plus,
  BookOpen,
  ArrowLeft,
  Search,
  Pencil,
  FileText,
} from 'lucide-react';
import { createEmptyRoutine } from '../domain/routine';
import { formatDateBR } from '../domain/workout';
import {
  ASSIGNMENT_STATUS,
  countRoutineExercises,
  summarizeStudentActivity,
} from '../domain/coaching';
import { exportRoutineToPdf } from '../services/pdfExport';
import RoutineBuilder from './RoutineBuilder';
import KpiGrid from './KpiGrid';
import ProgressChart from './ProgressChart';
import WorkoutHistory from './WorkoutHistory';

function TrainerDashboard({
  profile,
  activeStudents,
  pendingRequests,
  trainerAssignments = [],
  templates,
  loading,
  onRegenerateCode,
  onApproveStudent,
  onRevokeStudent,
  onLoadStudentDetail,
  onSendAssignment,
  onUpdateAssignment,
  onCancelAssignment,
  onSaveTemplate,
  onDeleteTemplate,
  onRefresh,
  onNotify,
}) {
  const [subTab, setSubTab] = useState('students'); // 'students' | 'templates'
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmRevokeId, setConfirmRevokeId] = useState(null);

  // Estado de envio/edição de treino para um aluno
  const [assignTarget, setAssignTarget] = useState(null); // { studentId, studentName }
  const [editingAssignmentId, setEditingAssignmentId] = useState(null);
  const [assignTitle, setAssignTitle] = useState('');
  const [assignNotes, setAssignNotes] = useState('');
  const [assignRoutine, setAssignRoutine] = useState(() => createEmptyRoutine());
  const [assignError, setAssignError] = useState('');
  const [sendingAssign, setSendingAssign] = useState(false);
  const [confirmCancelAssignId, setConfirmCancelAssignId] = useState(null);

  // Estado de acompanhamento (somente leitura) de um aluno
  const [detailTarget, setDetailTarget] = useState(null); // { studentId, studentName }
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState({ workouts: [], assignments: [] });

  // Estado de criação/edição de modelos
  const [editingTemplateId, setEditingTemplateId] = useState(null);
  const [templateEditorOpen, setTemplateEditorOpen] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [templateDesc, setTemplateDesc] = useState('');
  const [templateRoutine, setTemplateRoutine] = useState(() => createEmptyRoutine());
  const [templateError, setTemplateError] = useState('');
  const [savingTemplate, setSavingTemplate] = useState(false);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeStudents;
    return activeStudents.filter((s) => s.studentName.toLowerCase().includes(q));
  }, [activeStudents, searchQuery]);

  const handleCopyCode = async () => {
    if (!profile?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(profile.inviteCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
      onNotify?.('Código copiado!');
    } catch {
      onNotify?.('Copie o código manualmente.', 'error');
    }
  };

  const openAssignForm = (student, preset = null, editId = null) => {
    setAssignTarget({ studentId: student.studentId, studentName: student.studentName });
    setEditingAssignmentId(editId);
    setDetailTarget(null);
    setAssignTitle(preset?.title || '');
    setAssignNotes(preset?.notes || '');
    setAssignRoutine(preset?.routine || createEmptyRoutine());
    setAssignError('');
  };

  const handleExportPdf = ({ title, studentName, notes, routine }) => {
    const res = exportRoutineToPdf({
      title: title || 'Ficha de Treino',
      studentName,
      trainerName: profile?.displayName || 'Personal Trainer',
      notes,
      routine,
    });
    if (!res.ok) {
      onNotify?.(res.error, 'error');
    }
  };

  const openStudentDetail = async (student) => {
    setAssignTarget(null);
    setDetailTarget({ studentId: student.studentId, studentName: student.studentName });
    setDetailLoading(true);
    const res = await onLoadStudentDetail(student.studentId);
    setDetailData({
      workouts: res.workouts ?? [],
      assignments: res.assignments ?? [],
    });
    setDetailLoading(false);
  };

  const handleSendSubmit = async (e) => {
    e.preventDefault();
    if (!assignTarget) return;
    setAssignError('');
    setSendingAssign(true);
    try {
      const res = editingAssignmentId
        ? await onUpdateAssignment({
            assignmentId: editingAssignmentId,
            title: assignTitle,
            notes: assignNotes,
            routine: assignRoutine,
          })
        : await onSendAssignment({
            studentId: assignTarget.studentId,
            title: assignTitle,
            notes: assignNotes,
            routine: assignRoutine,
          });
      if (!res.ok) {
        setAssignError(res.error || 'Erro ao encaminhar ficha.');
        return;
      }
      onNotify?.(
        editingAssignmentId
          ? `Envio atualizado para ${assignTarget.studentName}!`
          : `Treino encaminhado para ${assignTarget.studentName}!`
      );
      setAssignTarget(null);
      setEditingAssignmentId(null);
    } finally {
      setSendingAssign(false);
    }
  };

  const openTemplateEditor = (tpl = null) => {
    setEditingTemplateId(tpl?.id ?? null);
    setTemplateName(tpl?.name ?? '');
    setTemplateDesc(tpl?.description ?? '');
    setTemplateRoutine(tpl?.routine ?? createEmptyRoutine());
    setTemplateError('');
    setTemplateEditorOpen(true);
  };

  const handleSaveTemplateSubmit = async (e) => {
    e.preventDefault();
    setTemplateError('');
    setSavingTemplate(true);
    try {
      const res = await onSaveTemplate({
        id: editingTemplateId,
        name: templateName,
        description: templateDesc,
        routine: templateRoutine,
      });
      if (!res.ok) {
        setTemplateError(res.error || 'Erro ao salvar modelo.');
        return;
      }
      onNotify?.('Modelo salvo na biblioteca!');
      setTemplateEditorOpen(false);
    } finally {
      setSavingTemplate(false);
    }
  };

  // Visualização de envio de treino para um aluno específico
  if (assignTarget) {
    const counts = countRoutineExercises(assignRoutine);
    return (
      <section className="panel" aria-label="Encaminhar treino para aluno">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              <Send size={20} className="panel-title-icon" aria-hidden="true" />
              {editingAssignmentId ? 'Editar Envio' : 'Encaminhar Treino'} · {assignTarget.studentName}
            </h2>
            <p className="routine-subtitle tabular-nums">
              {counts.activeDays} dia(s) ativo(s) · {counts.totalExercises} exercício(s)
            </p>
          </div>
          <div className="quick-repeat-actions">
            {counts.totalExercises > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  handleExportPdf({
                    title: assignTitle || `Ficha de ${assignTarget.studentName}`,
                    studentName: assignTarget.studentName,
                    notes: assignNotes,
                    routine: assignRoutine,
                  })
                }
              >
                <FileText size={15} aria-hidden="true" />
                PDF
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setAssignTarget(null);
                setEditingAssignmentId(null);
              }}
            >
              <ArrowLeft size={15} aria-hidden="true" />
              Voltar
            </button>
          </div>
        </div>

        <form className="form-stack" onSubmit={handleSendSubmit} noValidate>
          {templates.length > 0 && (
            <div className="field-group">
              <label className="field-label" htmlFor="assign-template-select">
                Carregar de um modelo pronto (opcional)
              </label>
              <select
                id="assign-template-select"
                className="input-control"
                defaultValue=""
                onChange={(e) => {
                  const found = templates.find((t) => t.id === e.target.value);
                  if (found) {
                    setAssignRoutine(found.routine);
                    if (!assignTitle.trim()) setAssignTitle(found.name);
                    if (!assignNotes.trim() && found.description) {
                      setAssignNotes(found.description);
                    }
                  }
                }}
              >
                <option value="">Selecionar modelo...</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="field-group">
            <label className="field-label" htmlFor="assign-title">
              Título da Ficha
            </label>
            <input
              id="assign-title"
              type="text"
              className="input-control"
              placeholder="Ex: Hipertrofia ABC — Dezembro"
              maxLength={80}
              value={assignTitle}
              onChange={(e) => setAssignTitle(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="assign-notes">
              Orientações do Personal (opcional)
            </label>
            <textarea
              id="assign-notes"
              className="input-control"
              rows={2}
              maxLength={500}
              placeholder="Ex: Cadência controlada, descanso de 90s nos compostos..."
              value={assignNotes}
              onChange={(e) => setAssignNotes(e.target.value)}
            />
          </div>

          <RoutineBuilder routine={assignRoutine} onChange={setAssignRoutine} />

          {assignError && <div className="alert-banner">{assignError}</div>}

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={sendingAssign}>
              <Send size={16} aria-hidden="true" />
              {sendingAssign
                ? 'Salvando...'
                : editingAssignmentId
                  ? 'Salvar Alterações no Envio'
                  : `Enviar para ${assignTarget.studentName}`}
            </button>
          </div>
        </form>
      </section>
    );
  }

  // Visualização somente leitura da evolução do aluno
  if (detailTarget) {
    const summary = summarizeStudentActivity(detailData.workouts);
    return (
      <div className="coaching-detail-stack">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">
                <Activity size={20} className="panel-title-icon" aria-hidden="true" />
                Evolução · {detailTarget.studentName}
              </h2>
              <p className="routine-subtitle tabular-nums">
                {summary.totalWorkouts} treino(s) no total · {summary.workoutsLast7Days} nos últimos 7 dias
                {summary.lastWorkoutDate ? ` · Último em ${formatDateBR(summary.lastWorkoutDate)}` : ''}
              </p>
            </div>
            <div className="header-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => openAssignForm(detailTarget)}
              >
                <Send size={14} aria-hidden="true" />
                Enviar Novo Treino
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setDetailTarget(null)}
              >
                <ArrowLeft size={15} aria-hidden="true" />
                Voltar
              </button>
            </div>
          </div>

          {detailData.assignments.length > 0 && (
            <div className="sent-assignments-strip">
              <span className="field-label">Fichas encaminhadas ({detailData.assignments.length})</span>
              <ul className="assignment-mini-list">
                {detailData.assignments.map((a) => {
                  const isConfirmingCancel = confirmCancelAssignId === a.id;
                  return (
                    <li key={a.id} className="assignment-mini-item">
                      <div>
                        <strong>{a.title}</strong>
                        <span
                          className={`status-pill-inline ${
                            a.status === ASSIGNMENT_STATUS.APPLIED ? 'is-applied' : 'is-pending'
                          }`}
                        >
                          {a.status === ASSIGNMENT_STATUS.APPLIED ? 'Aplicado pelo aluno' : 'Pendente'}
                        </span>
                      </div>
                      <div className="student-card-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            handleExportPdf({
                              title: a.title,
                              studentName: detailTarget.studentName,
                              notes: a.notes,
                              routine: a.routine,
                            })
                          }
                          title="Gerar PDF desta ficha"
                        >
                          <FileText size={14} aria-hidden="true" />
                          PDF
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            openAssignForm(
                              detailTarget,
                              {
                                title: a.title,
                                notes: a.notes,
                                routine: a.routine,
                              },
                              a.id
                            )
                          }
                        >
                          <Pencil size={14} aria-hidden="true" />
                          Editar Envio
                        </button>
                        {isConfirmingCancel ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={async () => {
                                const res = await onCancelAssignment(a.id);
                                setConfirmCancelAssignId(null);
                                if (res.ok) {
                                  setDetailData((prev) => ({
                                    ...prev,
                                    assignments: prev.assignments.filter((item) => item.id !== a.id),
                                  }));
                                  onNotify?.('Envio cancelado e removido.');
                                } else {
                                  onNotify?.(res.error || 'Erro ao cancelar envio.', 'error');
                                }
                              }}
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setConfirmCancelAssignId(null)}
                            >
                              Voltar
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setConfirmCancelAssignId(a.id)}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                            Cancelar Envio
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>

        {detailLoading ? (
          <section className="panel">
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '1.5rem 0' }}>
              Carregando treinos de {detailTarget.studentName}...
            </p>
          </section>
        ) : (
          <>
            <KpiGrid workouts={detailData.workouts} />
            <ProgressChart workouts={detailData.workouts} />
            <WorkoutHistory workouts={detailData.workouts} readOnly />
          </>
        )}
      </div>
    );
  }

  return (
    <div className="coaching-stack">
      {/* Cartão do Código de Convite do Personal */}
      <section className="panel invite-code-card" aria-label="Código de convite do Personal">
        <div className="invite-code-main">
          <div>
            <div className="routine-card-title-row">
              <h2 className="panel-title">Painel do Personal</h2>
              <span className="role-badge">Personal Trainer</span>
            </div>
            <p className="routine-subtitle">
              Compartilhe seu código com seus alunos para receber solicitações de vínculo.
            </p>
          </div>

          <div className="invite-code-box">
            <span className="invite-code-value tabular-nums">
              {profile?.inviteCode || '---'}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleCopyCode}
            >
              {copiedCode ? <Check size={14} /> : <Copy size={14} />}
              {copiedCode ? 'Copiado' : 'Copiar'}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={async () => {
                const res = await onRegenerateCode();
                if (res.ok) onNotify?.('Novo código gerado!');
              }}
              title="Gerar novo código de convite"
              aria-label="Gerar novo código de convite"
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </div>

        <div className="coaching-subtabs">
          <div className="segmented-control" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'students'}
              className={`segmented-btn ${subTab === 'students' ? 'is-active' : ''}`}
              onClick={() => setSubTab('students')}
            >
              Alunos ({activeStudents.length})
              {pendingRequests.length > 0 && (
                <span className="nav-badge-count" style={{ marginLeft: '0.4rem' }}>
                  {pendingRequests.length}
                </span>
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'templates'}
              className={`segmented-btn ${subTab === 'templates' ? 'is-active' : ''}`}
              onClick={() => setSubTab('templates')}
            >
              Modelos de Treino ({templates.length})
            </button>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onRefresh}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'spin-icon' : ''} />
            Atualizar
          </button>
        </div>
      </section>

      {subTab === 'students' ? (
        <>
          {pendingRequests.length > 0 && (
            <section className="panel" aria-label="Solicitações pendentes">
              <div className="panel-header" style={{ marginBottom: '0.85rem' }}>
                <h3 className="panel-title" style={{ fontSize: '1rem' }}>
                  Solicitações de Vínculo ({pendingRequests.length})
                </h3>
              </div>

              <ul className="coaching-list">
                {pendingRequests.map((req) => (
                  <li key={req.id} className="student-card">
                    <div>
                      <strong>{req.studentName}</strong>
                      <p className="routine-card-ref">Solicitou vínculo via seu código</p>
                    </div>
                    <div className="quick-repeat-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={async () => {
                          const res = await onApproveStudent(req.id);
                          if (res.ok) onNotify?.(`${req.studentName} aprovado!`);
                        }}
                      >
                        <Check size={14} />
                        Aprovar
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={async () => {
                          const res = await onRevokeStudent(req.id);
                          if (res.ok) onNotify?.('Solicitação recusada.');
                        }}
                      >
                        <X size={14} />
                        Recusar
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="panel" aria-label="Meus alunos">
            <div className="panel-header">
              <h3 className="panel-title">
                <Users size={19} className="panel-title-icon" aria-hidden="true" />
                Meus Alunos ({activeStudents.length})
              </h3>

              {activeStudents.length > 0 && (
                <div className="search-input-wrap">
                  <Search size={15} className="search-input-icon" aria-hidden="true" />
                  <input
                    type="search"
                    className="input-control"
                    style={{ paddingTop: '0.45rem', paddingBottom: '0.45rem', fontSize: '0.84rem' }}
                    placeholder="Buscar aluno..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Buscar aluno"
                  />
                </div>
              )}
            </div>

            {activeStudents.length === 0 ? (
              <div className="empty-state" style={{ minHeight: '160px' }}>
                <p>Nenhum aluno vinculado ainda.</p>
                <p style={{ fontSize: '0.85rem' }}>
                  Envie o código <strong>{profile?.inviteCode}</strong> para seus alunos inserirem em &ldquo;Meu Personal&rdquo;.
                </p>
              </div>
            ) : filteredStudents.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                Nenhum aluno encontrado para &ldquo;{searchQuery}&rdquo;.
              </p>
            ) : (
              <ul className="coaching-list">
                {filteredStudents.map((student) => {
                  const isConfirming = confirmRevokeId === student.id;
                  const latestAssign = trainerAssignments.find(
                    (a) => a.studentId === student.studentId
                  );
                  const isConfirmingLatestCancel =
                    latestAssign && confirmCancelAssignId === latestAssign.id;

                  return (
                    <li key={student.id} className="student-card student-card-column">
                      <div className="assignment-card-top">
                        <div>
                          <strong>{student.studentName}</strong>
                          <p className="routine-card-ref">Vínculo ativo</p>
                        </div>

                        <div className="student-card-actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => openAssignForm(student)}
                          >
                            <Send size={14} aria-hidden="true" />
                            Enviar Treino
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openStudentDetail(student)}
                          >
                            <Activity size={14} aria-hidden="true" />
                            Ver Evolução
                          </button>

                          {isConfirming ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={async () => {
                                  const res = await onRevokeStudent(student.id);
                                  setConfirmRevokeId(null);
                                  if (res.ok) onNotify?.(`${student.studentName} desvinculado.`);
                                }}
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => setConfirmRevokeId(null)}
                              >
                                Cancelar
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon"
                              onClick={() => setConfirmRevokeId(student.id)}
                              title="Desvincular aluno"
                              aria-label={`Desvincular ${student.studentName}`}
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </div>

                      {latestAssign && (
                        <div className="student-latest-assign">
                          <div>
                            <span className="routine-card-ref">Última ficha: </span>
                            <strong>{latestAssign.title}</strong>
                            <span
                              className={`status-pill-inline ${
                                latestAssign.status === ASSIGNMENT_STATUS.APPLIED
                                  ? 'is-applied'
                                  : 'is-pending'
                              }`}
                            >
                              {latestAssign.status === ASSIGNMENT_STATUS.APPLIED
                                ? 'Aplicado'
                                : 'Pendente'}
                            </span>
                          </div>
                          <div className="student-card-actions">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() =>
                                handleExportPdf({
                                  title: latestAssign.title,
                                  studentName: student.studentName,
                                  notes: latestAssign.notes,
                                  routine: latestAssign.routine,
                                })
                              }
                            >
                              <FileText size={13} aria-hidden="true" />
                              PDF
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() =>
                                openAssignForm(
                                  student,
                                  {
                                    title: latestAssign.title,
                                    notes: latestAssign.notes,
                                    routine: latestAssign.routine,
                                  },
                                  latestAssign.id
                                )
                              }
                            >
                              <Pencil size={13} aria-hidden="true" />
                              Editar Envio
                            </button>
                            {isConfirmingLatestCancel ? (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={async () => {
                                    const res = await onCancelAssignment(latestAssign.id);
                                    setConfirmCancelAssignId(null);
                                    if (res.ok) {
                                      onNotify?.('Envio cancelado e removido.');
                                    } else {
                                      onNotify?.(res.error || 'Erro ao cancelar envio.', 'error');
                                    }
                                  }}
                                >
                                  Confirmar
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => setConfirmCancelAssignId(null)}
                                >
                                  Voltar
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => setConfirmCancelAssignId(latestAssign.id)}
                              >
                                <Trash2 size={13} aria-hidden="true" />
                                Cancelar Envio
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      ) : (
        <section className="panel" aria-label="Biblioteca de modelos de treino">
          <div className="panel-header">
            <h3 className="panel-title">
              <BookOpen size={19} className="panel-title-icon" aria-hidden="true" />
              Modelos de Treino ({templates.length})
            </h3>
            {!templateEditorOpen && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => openTemplateEditor(null)}
              >
                <Plus size={15} aria-hidden="true" />
                Novo Modelo
              </button>
            )}
          </div>

          {templateEditorOpen ? (
            <form className="form-stack" onSubmit={handleSaveTemplateSubmit} noValidate>
              <div className="field-group">
                <label className="field-label" htmlFor="tpl-name">
                  Nome do Modelo
                </label>
                <input
                  id="tpl-name"
                  type="text"
                  className="input-control"
                  placeholder="Ex: ABC Hipertrofia Intermediário"
                  maxLength={80}
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  required
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="tpl-desc">
                  Descrição / Observações (opcional)
                </label>
                <input
                  id="tpl-desc"
                  type="text"
                  className="input-control"
                  placeholder="Ex: Divisão 5x na semana com foco em progressão"
                  maxLength={300}
                  value={templateDesc}
                  onChange={(e) => setTemplateDesc(e.target.value)}
                />
              </div>

              <RoutineBuilder routine={templateRoutine} onChange={setTemplateRoutine} />

              {templateError && <div className="alert-banner">{templateError}</div>}

              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={savingTemplate}>
                  <Check size={16} aria-hidden="true" />
                  {savingTemplate ? 'Salvando...' : 'Salvar Modelo'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setTemplateEditorOpen(false)}
                >
                  Cancelar
                </button>
              </div>
            </form>
          ) : templates.length === 0 ? (
            <div className="empty-state" style={{ minHeight: '160px' }}>
              <p>Nenhum modelo salvo ainda.</p>
              <p style={{ fontSize: '0.85rem' }}>
                Crie modelos reutilizáveis (ABC, Upper/Lower, Full Body) para encaminhar rapidamente aos alunos.
              </p>
            </div>
          ) : (
            <ul className="coaching-list">
              {templates.map((tpl) => {
                const counts = countRoutineExercises(tpl.routine);
                return (
                  <li key={tpl.id} className="template-card">
                    <div>
                      <strong>{tpl.name}</strong>
                      {tpl.description && (
                        <p className="routine-card-ref">{tpl.description}</p>
                      )}
                      <p className="routine-card-ref tabular-nums">
                        {counts.activeDays} dia(s) · {counts.totalExercises} exercício(s)
                      </p>
                    </div>
                    <div className="student-card-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openTemplateEditor(tpl)}
                      >
                        <Pencil size={14} aria-hidden="true" />
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={async () => {
                          const res = await onDeleteTemplate(tpl.id);
                          if (res.ok) onNotify?.('Modelo excluído.');
                        }}
                        aria-label={`Excluir modelo ${tpl.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

export default TrainerDashboard;
