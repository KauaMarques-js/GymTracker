import React, { useState, useEffect, useMemo } from 'react';
import {
  ListChecks,
  Pencil,
  Check,
  Plus,
  Minus,
  Trash2,
  ArrowUp,
  ArrowDown,
  TrendingUp,
  Sparkles,
  Copy,
} from 'lucide-react';
import {
  DEFAULT_EXERCISES,
  formatShortDateBR,
  getExercisePRMap,
  getLocalDateString,
  getUniqueExercises,
  getWorkoutsByDate,
} from '../domain/workout';
import {
  WEEKDAYS,
  getTodayWeekday,
  resolveExerciseDefaults,
  getDayCompletionStatus,
} from '../domain/routine';

const CUSTOM_OPTION = '__custom__';

function stepValue(current, delta, min, max, allowDecimal = false) {
  const num = Number(current);
  const base = Number.isFinite(num) ? num : min;
  const next = Math.min(max, Math.max(min, base + delta));
  return String(allowDecimal ? Math.round(next * 10) / 10 : Math.round(next));
}

function RoutineExerciseCard({
  item,
  defaults,
  completedWorkout,
  onComplete,
}) {
  const [weight, setWeight] = useState(String(defaults.weight));
  const [sets, setSets] = useState(String(defaults.sets));
  const [reps, setReps] = useState(String(defaults.reps));
  const [error, setError] = useState('');

  useEffect(() => {
    setWeight(String(defaults.weight));
    setSets(String(defaults.sets));
    setReps(String(defaults.reps));
    setError('');
  }, [item.id, defaults.weight, defaults.sets, defaults.reps]);

  const handleSave = () => {
    const res = onComplete({
      exercise: item.exercise,
      weight,
      sets,
      reps,
      date: getLocalDateString(),
      notes: '',
    });

    if (!res.ok) {
      const firstErr = Object.values(res.errors ?? {})[0];
      setError(firstErr || 'Valores inválidos.');
      return;
    }
    setError('');
  };

  return (
    <article className={`routine-card ${completedWorkout ? 'is-done' : ''}`}>
      <div className="routine-card-top">
        <div>
          <h3 className="routine-card-title">{item.exercise}</h3>
          <p className="routine-card-ref tabular-nums">
            {defaults.source === 'history'
              ? `Último (${formatShortDateBR(defaults.lastDate)}): ${defaults.weight} kg · ${defaults.sets}×${defaults.reps}`
              : `Meta inicial: ${defaults.weight} kg · ${defaults.sets}×${defaults.reps}`}
          </p>
        </div>

        {completedWorkout && (
          <span className="pr-badge" title="Registrado no histórico de hoje">
            <Check size={12} aria-hidden="true" />
            Feito hoje ({completedWorkout.weight} kg)
          </span>
        )}
      </div>

      <div className="routine-card-controls">
        <div className="form-row">
          <div className="field-group">
            <span className="field-label">Carga (kg)</span>
            <div className="stepper-control">
              <button
                type="button"
                className="stepper-btn"
                onClick={() => setWeight((v) => stepValue(v, -2.5, 0.5, 1000, true))}
                aria-label={`Diminuir carga de ${item.exercise}`}
              >
                <Minus size={14} />
              </button>
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0.5"
                max="1000"
                className="input-control stepper-input"
                value={weight}
                onChange={(e) => {
                  setWeight(e.target.value);
                  setError('');
                }}
                aria-label={`Carga de ${item.exercise}`}
              />
              <button
                type="button"
                className="stepper-btn"
                onClick={() => setWeight((v) => stepValue(v, 2.5, 0.5, 1000, true))}
                aria-label={`Aumentar carga de ${item.exercise}`}
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">Séries</span>
            <div className="stepper-control">
              <button
                type="button"
                className="stepper-btn"
                onClick={() => setSets((v) => stepValue(v, -1, 1, 50))}
                aria-label={`Diminuir séries de ${item.exercise}`}
              >
                <Minus size={14} />
              </button>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="50"
                className="input-control stepper-input"
                value={sets}
                onChange={(e) => {
                  setSets(e.target.value);
                  setError('');
                }}
                aria-label={`Séries de ${item.exercise}`}
              />
              <button
                type="button"
                className="stepper-btn"
                onClick={() => setSets((v) => stepValue(v, 1, 1, 50))}
                aria-label={`Aumentar séries de ${item.exercise}`}
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">Reps</span>
            <div className="stepper-control">
              <button
                type="button"
                className="stepper-btn"
                onClick={() => setReps((v) => stepValue(v, -1, 1, 200))}
                aria-label={`Diminuir repetições de ${item.exercise}`}
              >
                <Minus size={14} />
              </button>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="200"
                className="input-control stepper-input"
                value={reps}
                onChange={(e) => {
                  setReps(e.target.value);
                  setError('');
                }}
                aria-label={`Repetições de ${item.exercise}`}
              />
              <button
                type="button"
                className="stepper-btn"
                onClick={() => setReps((v) => stepValue(v, 1, 1, 200))}
                aria-label={`Aumentar repetições de ${item.exercise}`}
              >
                <Plus size={14} />
              </button>
            </div>
          </div>
        </div>

        {error && <span className="field-error">{error}</span>}

        <div className="routine-card-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setWeight((v) => stepValue(v, 2.5, 0.5, 1000, true))}
            title="Aumentar 2.5 kg para sobrecarga progressiva"
          >
            <TrendingUp size={14} aria-hidden="true" />
            +2.5 kg
          </button>

          <button
            type="button"
            className={`btn btn-sm ${completedWorkout ? 'btn-secondary' : 'btn-primary'}`}
            style={{ flex: 1 }}
            onClick={handleSave}
          >
            <Check size={15} aria-hidden="true" />
            {completedWorkout ? 'Registrar Novamente' : 'Concluir e Salvar'}
          </button>
        </div>
      </div>
    </article>
  );
}

function RoutineBoard({
  routine,
  workouts,
  onLogWorkout,
  onSetDayTitle,
  onAddExercise,
  onUpdateExercise,
  onRemoveExercise,
  onMoveExercise,
  onCopyDay,
  onLoadStarter,
}) {
  const todayWeekday = useMemo(() => getTodayWeekday(), []);
  const [selectedDay, setSelectedDay] = useState(todayWeekday);
  const [isEditing, setIsEditing] = useState(false);
  const [editingExerciseId, setEditingExerciseId] = useState(null);
  const [editDraft, setEditDraft] = useState({ weight: '', sets: '', reps: '' });
  const [editError, setEditError] = useState('');

  // Estado do formulário de adicionar exercício na rotina
  const [selectedOption, setSelectedOption] = useState('');
  const [customExercise, setCustomExercise] = useState('');
  const [targetWeight, setTargetWeight] = useState('40');
  const [targetSets, setTargetSets] = useState('3');
  const [targetReps, setTargetReps] = useState('10');
  const [addError, setAddError] = useState('');
  const [copyTargetDay, setCopyTargetDay] = useState('');

  const prMap = useMemo(() => getExercisePRMap(workouts), [workouts]);
  const todayWorkouts = useMemo(
    () => getWorkoutsByDate(workouts, getLocalDateString()),
    [workouts]
  );

  const exerciseOptions = useMemo(() => {
    const map = new Map();
    for (const ex of [...DEFAULT_EXERCISES, ...getUniqueExercises(workouts)]) {
      const key = ex.toLowerCase();
      if (!map.has(key)) map.set(key, ex);
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [workouts]);

  const hasAnyExerciseInWeek = useMemo(
    () => WEEKDAYS.some((d) => (routine[d.id]?.exercises?.length ?? 0) > 0),
    [routine]
  );

  const currentDayData = routine[selectedDay] ?? {
    dayOfWeek: selectedDay,
    title: '',
    exercises: [],
  };
  const selectedDayMeta = WEEKDAYS.find((d) => d.id === selectedDay) ?? WEEKDAYS[0];

  const completion = useMemo(
    () => getDayCompletionStatus(currentDayData.exercises, todayWorkouts),
    [currentDayData.exercises, todayWorkouts]
  );

  const handleAddToDay = (e) => {
    e.preventDefault();
    const exerciseName =
      selectedOption === CUSTOM_OPTION ? customExercise.trim() : selectedOption;

    const res = onAddExercise(selectedDay, {
      exercise: exerciseName,
      targetWeight,
      targetSets,
      targetReps,
    });

    if (!res.ok) {
      const firstErr = Object.values(res.errors ?? {})[0];
      setAddError(firstErr || 'Preencha os campos corretamente.');
      return;
    }

    setSelectedOption('');
    setCustomExercise('');
    setAddError('');
  };

  const handleCopyToDay = (targetId) => {
    if (targetId === '' || Number(targetId) === selectedDay) return;
    onCopyDay(selectedDay, Number(targetId));
    setCopyTargetDay('');
  };

  return (
    <section className="panel" aria-label="Treino da semana e execução">
      <div className="panel-header" style={{ marginBottom: '0.9rem' }}>
        <div>
          <h2 className="panel-title">
            <ListChecks size={20} className="panel-title-icon" aria-hidden="true" />
            Treino do Dia
          </h2>
          <p className="routine-subtitle">
            {selectedDayMeta.label}
            {currentDayData.title ? ` · ${currentDayData.title}` : ''}
          </p>
        </div>

        <button
          type="button"
          className={`btn btn-sm ${isEditing ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setIsEditing((prev) => !prev)}
        >
          {isEditing ? (
            <>
              <Check size={15} aria-hidden="true" />
              Pronto
            </>
          ) : (
            <>
              <Pencil size={15} aria-hidden="true" />
              Editar Rotina
            </>
          )}
        </button>
      </div>

      {/* Seletor dos dias da semana */}
      <div className="weekday-strip" role="tablist" aria-label="Dias da semana">
        {WEEKDAYS.map((day) => {
          const isSelected = day.id === selectedDay;
          const isToday = day.id === todayWeekday;
          const hasExercises = (routine[day.id]?.exercises?.length ?? 0) > 0;

          return (
            <button
              key={day.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`weekday-pill ${isSelected ? 'is-selected' : ''} ${
                isToday ? 'is-today' : ''
              }`}
              onClick={() => setSelectedDay(day.id)}
            >
              <span>{day.short}</span>
              {hasExercises && <span className="weekday-dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      {isEditing ? (
        <div className="routine-editor">
          <div className="field-group">
            <label className="field-label" htmlFor="day-title-input">
              Nome do treino ({selectedDayMeta.label})
            </label>
            <input
              id="day-title-input"
              type="text"
              className="input-control"
              placeholder="Ex: Peito e Tríceps, Costas, Descanso..."
              maxLength={60}
              value={currentDayData.title}
              onChange={(e) => onSetDayTitle(selectedDay, e.target.value)}
            />
          </div>

          {currentDayData.exercises.length > 0 && (
            <ul className="routine-edit-list">
              {currentDayData.exercises.map((ex, idx) => {
                const isEditingThis = editingExerciseId === ex.id;
                return (
                  <li key={ex.id} className="routine-edit-item-wrap">
                    <div className="routine-edit-item">
                      <div className="routine-edit-info">
                        <strong>{ex.exercise}</strong>
                        <span className="tabular-nums">
                          Meta: {ex.targetWeight} kg · {ex.targetSets}×{ex.targetReps}
                        </span>
                      </div>
                      <div className="routine-edit-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => {
                            if (isEditingThis) {
                              setEditingExerciseId(null);
                              setEditError('');
                            } else {
                              setEditingExerciseId(ex.id);
                              setEditDraft({
                                weight: String(ex.targetWeight),
                                sets: String(ex.targetSets),
                                reps: String(ex.targetReps),
                              });
                              setEditError('');
                            }
                          }}
                          aria-label={`Editar metas de ${ex.exercise}`}
                          title="Editar metas"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => onMoveExercise(selectedDay, ex.id, -1)}
                          disabled={idx === 0}
                          aria-label={`Mover ${ex.exercise} para cima`}
                        >
                          <ArrowUp size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => onMoveExercise(selectedDay, ex.id, 1)}
                          disabled={idx === currentDayData.exercises.length - 1}
                          aria-label={`Mover ${ex.exercise} para baixo`}
                        >
                          <ArrowDown size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => onRemoveExercise(selectedDay, ex.id)}
                          aria-label={`Remover ${ex.exercise} do dia`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    {isEditingThis && (
                      <div className="routine-inline-edit">
                        <div className="form-row">
                          <div className="field-group">
                            <span className="field-label">Carga (kg)</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.5"
                              min="0.5"
                              max="1000"
                              className="input-control"
                              value={editDraft.weight}
                              onChange={(e) =>
                                setEditDraft((prev) => ({ ...prev, weight: e.target.value }))
                              }
                            />
                          </div>
                          <div className="field-group">
                            <span className="field-label">Séries</span>
                            <input
                              type="number"
                              inputMode="numeric"
                              min="1"
                              max="50"
                              className="input-control"
                              value={editDraft.sets}
                              onChange={(e) =>
                                setEditDraft((prev) => ({ ...prev, sets: e.target.value }))
                              }
                            />
                          </div>
                          <div className="field-group">
                            <span className="field-label">Reps</span>
                            <input
                              type="number"
                              inputMode="numeric"
                              min="1"
                              max="200"
                              className="input-control"
                              value={editDraft.reps}
                              onChange={(e) =>
                                setEditDraft((prev) => ({ ...prev, reps: e.target.value }))
                              }
                            />
                          </div>
                        </div>
                        {editError && <span className="field-error">{editError}</span>}
                        <div className="routine-inline-edit-actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              const res = onUpdateExercise?.(selectedDay, ex.id, {
                                exercise: ex.exercise,
                                targetWeight: editDraft.weight,
                                targetSets: editDraft.sets,
                                targetReps: editDraft.reps,
                              });
                              if (res && !res.ok) {
                                const firstErr = Object.values(res.errors ?? {})[0];
                                setEditError(firstErr || 'Valores inválidos.');
                                return;
                              }
                              setEditingExerciseId(null);
                              setEditError('');
                            }}
                          >
                            <Check size={14} aria-hidden="true" />
                            Salvar
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setEditingExerciseId(null);
                              setEditError('');
                            }}
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <form className="routine-add-form" onSubmit={handleAddToDay}>
            <div className="field-group">
              <label className="field-label" htmlFor="routine-add-exercise">
                Adicionar exercício em {selectedDayMeta.short}
              </label>
              <select
                id="routine-add-exercise"
                className="input-control"
                value={selectedOption}
                onChange={(e) => {
                  setSelectedOption(e.target.value);
                  setAddError('');
                }}
              >
                <option value="" disabled>
                  Selecione um exercício
                </option>
                {exerciseOptions.map((ex) => (
                  <option key={ex} value={ex}>
                    {ex}
                  </option>
                ))}
                <option value={CUSTOM_OPTION}>Outro exercício...</option>
              </select>

              {selectedOption === CUSTOM_OPTION && (
                <input
                  type="text"
                  className="input-control"
                  style={{ marginTop: '0.45rem' }}
                  placeholder="Nome do exercício"
                  maxLength={60}
                  value={customExercise}
                  onChange={(e) => {
                    setCustomExercise(e.target.value);
                    setAddError('');
                  }}
                />
              )}
            </div>

            <div className="form-row">
              <div className="field-group">
                <label className="field-label" htmlFor="routine-target-weight">
                  Carga inicial (kg)
                </label>
                <input
                  id="routine-target-weight"
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min="0.5"
                  max="1000"
                  className="input-control"
                  value={targetWeight}
                  onChange={(e) => setTargetWeight(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="routine-target-sets">
                  Séries
                </label>
                <input
                  id="routine-target-sets"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="50"
                  className="input-control"
                  value={targetSets}
                  onChange={(e) => setTargetSets(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="routine-target-reps">
                  Reps
                </label>
                <input
                  id="routine-target-reps"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="200"
                  className="input-control"
                  value={targetReps}
                  onChange={(e) => setTargetReps(e.target.value)}
                />
              </div>
            </div>

            {addError && <span className="field-error">{addError}</span>}

            <div className="routine-editor-footer">
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={15} aria-hidden="true" />
                Adicionar ao Dia
              </button>

              {currentDayData.exercises.length > 0 && (
                <div className="copy-day-wrap">
                  <Copy size={14} aria-hidden="true" />
                  <select
                    className="input-control"
                    style={{ width: 'auto', padding: '0.38rem 0.6rem', fontSize: '0.8rem' }}
                    value={copyTargetDay}
                    onChange={(e) => handleCopyToDay(e.target.value)}
                    aria-label="Copiar treino deste dia para outro dia"
                  >
                    <option value="">Copiar para...</option>
                    {WEEKDAYS.filter((d) => d.id !== selectedDay).map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </form>
        </div>
      ) : currentDayData.exercises.length === 0 ? (
        <div className="empty-state" style={{ minHeight: '190px', padding: '1.5rem 1rem' }}>
          <p style={{ fontWeight: 600, color: 'var(--text-main)' }}>
            Nenhum exercício planejado para {selectedDayMeta.label}.
          </p>
          <p style={{ fontSize: '0.85rem' }}>
            Monte sua ficha fixa para repetir os exercícios toda semana e só aumentar carga ou reps.
          </p>
          <div className="routine-empty-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setIsEditing(true)}
            >
              <Pencil size={14} aria-hidden="true" />
              Montar Treino de {selectedDayMeta.short}
            </button>

            {!hasAnyExerciseInWeek && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onLoadStarter}
              >
                <Sparkles size={14} aria-hidden="true" />
                Carregar Modelo ABC (Seg–Sex)
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="routine-execute">
          <div className="routine-progress-header tabular-nums">
            <span>
              Progresso hoje: <strong>{completion.completedCount}</strong> de{' '}
              <strong>{completion.totalCount}</strong> exercícios
            </span>
            <span>
              {Math.round((completion.completedCount / completion.totalCount) * 100)}%
            </span>
          </div>
          <div className="rest-progress-track" style={{ marginTop: '0.4rem', marginBottom: '1rem' }}>
            <div
              className="rest-progress-bar"
              style={{
                width: `${Math.round((completion.completedCount / completion.totalCount) * 100)}%`,
                background:
                  completion.completedCount === completion.totalCount
                    ? 'var(--success-color)'
                    : 'var(--primary-color)',
              }}
            />
          </div>

          <div className="routine-cards-list">
            {currentDayData.exercises.map((item) => {
              const defaults = resolveExerciseDefaults(item, prMap);
              const completedWorkout =
                completion.completedByExercise.get(item.exercise.toLowerCase()) ?? null;

              return (
                <RoutineExerciseCard
                  key={item.id}
                  item={item}
                  defaults={defaults}
                  completedWorkout={completedWorkout}
                  onComplete={onLogWorkout}
                />
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

export default RoutineBoard;
