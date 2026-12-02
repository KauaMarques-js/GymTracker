import React, { useMemo, useState } from 'react';
import { History, Search, Pencil, Trash2, Trophy } from 'lucide-react';
import {
  DEFAULT_SET_METHOD,
  formatDateBR,
  formatWeightLabel,
  getSetMethodLabel,
  calculateVolume,
  calculateEstimated1RM,
  getUniqueExercises,
  getExercisePRMap,
} from '../domain/workout';

function WorkoutHistory({ workouts, onEdit, onDelete, readOnly = false }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [exerciseFilter, setExerciseFilter] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const uniqueExercises = useMemo(() => getUniqueExercises(workouts), [workouts]);
  const prMap = useMemo(() => getExercisePRMap(workouts), [workouts]);

  const filteredWorkouts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return [...workouts]
      .sort((a, b) => {
        if (a.date !== b.date) return a.date > b.date ? -1 : 1;
        return (b.createdAt ?? 0) - (a.createdAt ?? 0);
      })
      .filter((w) => {
        if (
          exerciseFilter !== 'all' &&
          w.exercise.toLowerCase() !== exerciseFilter.toLowerCase()
        ) {
          return false;
        }
        if (query) {
          const matchesExercise = w.exercise.toLowerCase().includes(query);
          const matchesNotes = (w.notes ?? '').toLowerCase().includes(query);
          const matchesMethod =
            getSetMethodLabel(w.setMethod).toLowerCase().includes(query) ||
            getSetMethodLabel(w.setMethod, { short: true }).toLowerCase().includes(query);
          return matchesExercise || matchesNotes || matchesMethod;
        }
        return true;
      });
  }, [workouts, searchQuery, exerciseFilter]);

  return (
    <section className="panel" aria-label="Histórico de treinos">
      <div className="panel-header">
        <h2 className="panel-title">
          <History size={20} className="panel-title-icon" aria-hidden="true" />
          Histórico de Treinos
        </h2>

        {workouts.length > 0 && (
          <div className="history-filters">
            <div className="search-input-wrap">
              <Search size={15} className="search-input-icon" aria-hidden="true" />
              <input
                type="search"
                className="input-control"
                style={{ paddingTop: '0.45rem', paddingBottom: '0.45rem', fontSize: '0.84rem' }}
                placeholder="Buscar exercício ou nota..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Buscar no histórico"
              />
            </div>

            <select
              className="input-control"
              style={{ width: 'auto', minWidth: '160px', padding: '0.45rem 0.75rem', fontSize: '0.84rem' }}
              value={exerciseFilter}
              onChange={(e) => setExerciseFilter(e.target.value)}
              aria-label="Filtrar histórico por exercício"
            >
              <option value="all">Todos os exercícios</option>
              {uniqueExercises.map((ex) => (
                <option key={ex} value={ex}>
                  {ex}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {workouts.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          Seus treinos aparecerão aqui com opção de edição, exclusão e destaque de recordes pessoais.
        </p>
      ) : filteredWorkouts.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          Nenhum treino encontrado com os filtros atuais.
        </p>
      ) : (
        <ul className="history-list">
          {filteredWorkouts.map((workout) => {
            const prInfo = prMap.get(workout.exercise.toLowerCase());
            const isMaxWeightPR =
              prInfo && prInfo.maxWeight > 0 && workout.weight === prInfo.maxWeight;
            const volume = calculateVolume(workout.weight, workout.reps, workout.sets);
            const est1RM = calculateEstimated1RM(workout.weight, workout.reps);
            const isConfirming = confirmDeleteId === workout.id;

            return (
              <li key={workout.id} className="history-item">
                <div className="history-item-main">
                  <div className="history-item-title-row">
                    <span className="history-item-exercise">{workout.exercise}</span>
                    {workout.setMethod && workout.setMethod !== DEFAULT_SET_METHOD && (
                      <span className="method-badge" title={getSetMethodLabel(workout.setMethod)}>
                        {getSetMethodLabel(workout.setMethod, { short: true })}
                      </span>
                    )}
                    {isMaxWeightPR && (
                      <span className="pr-badge" title="Maior carga registrada neste exercício">
                        <Trophy size={11} aria-hidden="true" />
                        PR
                      </span>
                    )}
                  </div>

                  <div className="history-item-meta">
                    <span>{formatDateBR(workout.date)}</span>
                    <span>
                      <strong>{formatWeightLabel(workout.weight)}</strong> · {workout.sets}×{workout.reps}
                    </span>
                    {workout.weight > 0 ? (
                      <>
                        <span>Vol: {volume.toLocaleString('pt-BR')} kg</span>
                        <span>1RM Est: {est1RM} kg</span>
                      </>
                    ) : (
                      <span>Total: {workout.sets * workout.reps} reps</span>
                    )}
                  </div>

                  {workout.notes && (
                    <div className="history-item-notes">“{workout.notes}”</div>
                  )}
                </div>

                {!readOnly && (
                  <div className="history-item-actions">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => {
                            onDelete(workout.id);
                            setConfirmDeleteId(null);
                          }}
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => onEdit(workout)}
                          aria-label={`Editar treino de ${workout.exercise}`}
                          title="Editar"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => setConfirmDeleteId(workout.id)}
                          aria-label={`Excluir treino de ${workout.exercise}`}
                          title="Excluir"
                        >
                          <Trash2 size={16} />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default WorkoutHistory;
