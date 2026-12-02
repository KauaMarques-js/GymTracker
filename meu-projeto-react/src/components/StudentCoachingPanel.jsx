import React, { useState } from 'react';
import {
  UserCheck,
  Send,
  Check,
  ChevronDown,
  ChevronUp,
  Trash2,
  Sparkles,
  FileText,
} from 'lucide-react';
import {
  WEEKDAYS,
  formatExerciseSetsSummary,
  getExercisePlannedSets,
} from '../domain/routine';
import { DEFAULT_SET_METHOD, formatWeightLabel, getSetMethodLabel } from '../domain/workout';
import { ASSIGNMENT_STATUS, LINK_STATUS, countRoutineExercises } from '../domain/coaching';
import { exportRoutineToPdf } from '../services/pdfExport';

export function PendingAssignmentBanner({ pendingAssignments, onOpenCoaching, onApply }) {
  if (!pendingAssignments || pendingAssignments.length === 0) return null;
  const latest = pendingAssignments[0];

  return (
    <section className="assignment-banner" aria-label="Novo treino recebido do Personal">
      <div className="assignment-banner-info">
        <Sparkles size={18} className="panel-title-icon" aria-hidden="true" />
        <div>
          <strong>Novo treino de {latest.trainerName}:</strong>{' '}
          <span>{latest.title}</span>
        </div>
      </div>

      <div className="quick-repeat-actions">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => onApply(latest)}
        >
          <Check size={14} aria-hidden="true" />
          Aplicar na Rotina
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onOpenCoaching}
        >
          Ver Detalhes
        </button>
      </div>
    </section>
  );
}

function StudentCoachingPanel({
  profile,
  trainerLinks,
  assignments,
  loading,
  onRequestLink,
  onRevokeLink,
  onApplyAssignment,
  onArchiveAssignment,
  onSwitchToTrainer,
  onNotify,
}) {
  const [inviteCode, setInviteCode] = useState('');
  const [linkError, setLinkError] = useState('');
  const [submittingCode, setSubmittingCode] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const activeLink = trainerLinks.find((l) => l.status === LINK_STATUS.ACTIVE);
  const pendingLink = trainerLinks.find((l) => l.status === LINK_STATUS.PENDING);

  const handleLinkSubmit = async (e) => {
    e.preventDefault();
    setLinkError('');
    setSubmittingCode(true);
    try {
      const res = await onRequestLink(inviteCode);
      if (!res.ok) {
        setLinkError(res.error || 'Não foi possível solicitar vínculo.');
        return;
      }
      setInviteCode('');
      onNotify?.(
        res.link?.status === LINK_STATUS.ACTIVE
          ? `Vinculado a ${res.link.trainerName}!`
          : `Solicitação enviada para ${res.link?.trainerName}! Aguarde a aprovação.`
      );
    } finally {
      setSubmittingCode(false);
    }
  };

  return (
    <div className="coaching-stack">
      <section className="panel" aria-label="Vínculo com Personal Trainer">
        <div className="panel-header">
          <div>
            <div className="routine-card-title-row">
              <h2 className="panel-title">
                <UserCheck size={20} className="panel-title-icon" aria-hidden="true" />
                Meu Personal
              </h2>
              <span className="role-badge">Aluno</span>
            </div>
            <p className="routine-subtitle">
              Conecte-se ao seu Personal para receber fichas de treino e compartilhar sua evolução.
            </p>
          </div>

          {profile?.role === 'student' && onSwitchToTrainer && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onSwitchToTrainer}
            >
              Sou Personal Trainer
            </button>
          )}
        </div>

        {activeLink ? (
          <div className="student-card">
            <div>
              <strong>{activeLink.trainerName}</strong>
              <p className="routine-card-ref">Vínculo ativo · Seu histórico é visível para este personal</p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={async () => {
                const res = await onRevokeLink(activeLink.id);
                if (res.ok) onNotify?.('Vínculo encerrado.');
              }}
            >
              Desvincular
            </button>
          </div>
        ) : pendingLink ? (
          <div className="student-card">
            <div>
              <strong>{pendingLink.trainerName}</strong>
              <p className="routine-card-ref">Aguardando aprovação do Personal</p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={async () => {
                const res = await onRevokeLink(pendingLink.id);
                if (res.ok) onNotify?.('Solicitação cancelada.');
              }}
            >
              Cancelar Solicitação
            </button>
          </div>
        ) : (
          <form className="form-stack" onSubmit={handleLinkSubmit} noValidate>
            <div className="field-group">
              <label className="field-label" htmlFor="student-invite-code">
                Código do Personal Trainer
              </label>
              <div className="invite-input-row">
                <input
                  id="student-invite-code"
                  type="text"
                  className="input-control"
                  placeholder="Ex: PT-7K9M2X"
                  maxLength={20}
                  value={inviteCode}
                  onChange={(e) => {
                    setInviteCode(e.target.value.toUpperCase());
                    setLinkError('');
                  }}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submittingCode}
                >
                  <Send size={15} aria-hidden="true" />
                  {submittingCode ? 'Enviando...' : 'Solicitar Vínculo'}
                </button>
              </div>
              {linkError && <span className="field-error">{linkError}</span>}
            </div>
          </form>
        )}
      </section>

      <section className="panel" aria-label="Treinos recebidos do Personal">
        <div className="panel-header">
          <h3 className="panel-title">Treinos Recebidos ({assignments.length})</h3>
        </div>

        {loading && assignments.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Carregando fichas recebidas...
          </p>
        ) : assignments.length === 0 ? (
          <div className="empty-state" style={{ minHeight: '150px' }}>
            <p>Nenhuma ficha recebida ainda.</p>
            <p style={{ fontSize: '0.85rem' }}>
              Quando seu Personal encaminhar um treino, ele aparecerá aqui para você aplicar na sua rotina.
            </p>
          </div>
        ) : (
          <ul className="coaching-list">
            {assignments.map((assign) => {
              const counts = countRoutineExercises(assign.routine);
              const isExpanded = expandedId === assign.id;
              const isPending = assign.status === ASSIGNMENT_STATUS.PENDING;

              return (
                <li key={assign.id} className="assignment-card">
                  <div className="assignment-card-top">
                    <div>
                      <div className="routine-card-title-row">
                        <strong>{assign.title}</strong>
                        <span
                          className={`status-pill-inline ${
                            isPending ? 'is-pending' : 'is-applied'
                          }`}
                        >
                          {isPending ? 'Novo' : 'Aplicado'}
                        </span>
                      </div>
                      <p className="routine-card-ref tabular-nums">
                        De {assign.trainerName} · {counts.activeDays} dia(s) ·{' '}
                        {counts.totalExercises} exercício(s)
                      </p>
                      {assign.notes && (
                        <p className="history-item-notes" style={{ marginTop: '0.35rem' }}>
                          &ldquo;{assign.notes}&rdquo;
                        </p>
                      )}
                    </div>

                    <div className="student-card-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => onApplyAssignment(assign)}
                      >
                        <Check size={14} aria-hidden="true" />
                        {isPending ? 'Aplicar na Minha Rotina' : 'Reaplicar Rotina'}
                      </button>

                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          const res = exportRoutineToPdf({
                            title: assign.title,
                            studentName: profile?.displayName || 'Aluno',
                            trainerName: assign.trainerName,
                            notes: assign.notes,
                            routine: assign.routine,
                          });
                          if (!res.ok) onNotify?.(res.error, 'error');
                        }}
                      >
                        <FileText size={14} aria-hidden="true" />
                        PDF
                      </button>

                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setExpandedId(isExpanded ? null : assign.id)}
                      >
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        {isExpanded ? 'Ocultar' : 'Ver Ficha'}
                      </button>

                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() => onArchiveAssignment(assign.id)}
                        title="Arquivar ficha"
                        aria-label={`Arquivar ${assign.title}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="assignment-preview">
                      {WEEKDAYS.map((day) => {
                        const dayData = assign.routine[day.id];
                        if (!dayData || dayData.exercises.length === 0) return null;
                        return (
                          <div key={day.id} className="assignment-preview-day">
                            <div className="assignment-preview-day-title">
                              {day.label}
                              {dayData.title ? ` · ${dayData.title}` : ''}
                            </div>
                            <ul className="assignment-preview-exercises">
                              {dayData.exercises.map((ex) => {
                                const sets = getExercisePlannedSets(ex);
                                const hasCustom =
                                  Array.isArray(ex.plannedSets) && ex.plannedSets.length > 0;
                                return (
                                  <li key={ex.id} className="tabular-nums">
                                    <span>{ex.exercise}</span>
                                    <span>
                                      {hasCustom
                                        ? sets
                                            .map(
                                              (s, idx) =>
                                                `S${idx + 1}: ${formatWeightLabel(s.weight)}×${s.reps}${
                                                  s.setMethod !== DEFAULT_SET_METHOD
                                                    ? ` (${getSetMethodLabel(s.setMethod, { short: true })})`
                                                    : ''
                                                }`
                                            )
                                            .join(' · ')
                                        : `${formatExerciseSetsSummary(ex)}${
                                            ex.setMethod && ex.setMethod !== DEFAULT_SET_METHOD
                                              ? ` (${getSetMethodLabel(ex.setMethod, { short: true })})`
                                              : ''
                                          }`}
                                      {ex.restSeconds ? ` · Descanso ${ex.restSeconds}s` : ''}
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

export default StudentCoachingPanel;
