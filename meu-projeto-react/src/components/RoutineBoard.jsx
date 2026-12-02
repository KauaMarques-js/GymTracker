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
  FileText,
  SlidersHorizontal,
  Timer,
} from 'lucide-react';
import {
  DEFAULT_EXERCISES,
  DEFAULT_SET_METHOD,
  SET_METHODS,
  formatShortDateBR,
  formatWeightLabel,
  generateId,
  getExercisePRMap,
  getLocalDateString,
  getSetMethodLabel,
  getUniqueExercises,
  getWorkoutsByDate,
} from '../domain/workout';
import {
  WEEKDAYS,
  REST_TIME_OPTIONS,
  formatExerciseSetsSummary,
  getTodayWeekday,
  resolveExerciseDefaults,
  getDayCompletionStatus,
  getExercisePlannedSets,
} from '../domain/routine';
import SetPlanEditor from './SetPlanEditor';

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
  loggedSetsToday = 0,
  onComplete,
  onStartRestTimer = null,
}) {
  const hasCustomSets =
    Array.isArray(item.plannedSets) && item.plannedSets.length > 0;

  const [weight, setWeight] = useState(String(defaults.weight));
  const [sets, setSets] = useState(String(defaults.sets));
  const [reps, setReps] = useState(String(defaults.reps));
  const [setMethod, setSetMethod] = useState(defaults.setMethod ?? DEFAULT_SET_METHOD);
  const [execSets, setExecSets] = useState(() =>
    hasCustomSets ? item.plannedSets.map((s) => ({ ...s, done: false })) : []
  );
  const [error, setError] = useState('');

  useEffect(() => {
    setWeight(String(defaults.weight));
    setSets(String(defaults.sets));
    setReps(String(defaults.reps));
    setSetMethod(defaults.setMethod ?? DEFAULT_SET_METHOD);
    setExecSets(
      Array.isArray(item.plannedSets) && item.plannedSets.length > 0
        ? item.plannedSets.map((s) => ({ ...s, done: false }))
        : []
    );
    setError('');
  }, [
    item.id,
    item.plannedSets,
    defaults.weight,
    defaults.sets,
    defaults.reps,
    defaults.setMethod,
  ]);

  const handleSave = () => {
    const res = onComplete({
      exercise: item.exercise,
      weight,
      sets,
      reps,
      setMethod,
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

  const handleSaveSingleSet = (idx) => {
    const target = execSets[idx];
    if (!target) return;

    const res = onComplete({
      exercise: item.exercise,
      weight: target.weight,
      sets: 1,
      reps: target.reps,
      setMethod: target.setMethod,
      date: getLocalDateString(),
      notes: `S${idx + 1}`,
    });

    if (!res.ok) {
      const firstErr = Object.values(res.errors ?? {})[0];
      setError(firstErr || 'Valores inválidos.');
      return;
    }

    setError('');
    setExecSets((prev) =>
      prev.map((s, sIdx) => (sIdx === idx ? { ...s, done: true } : s))
    );
  };

  const handleSaveAllPlannedSets = () => {
    const pending = execSets.filter((s) => !s.done);
    const listToSave = pending.length > 0 ? pending : execSets;

    for (let i = 0; i < listToSave.length; i += 1) {
      const s = listToSave[i];
      const res = onComplete({
        exercise: item.exercise,
        weight: s.weight,
        sets: 1,
        reps: s.reps,
        setMethod: s.setMethod,
        date: getLocalDateString(),
        notes: `S${i + 1}`,
      });
      if (!res.ok) {
        const firstErr = Object.values(res.errors ?? {})[0];
        setError(firstErr || 'Valores inválidos.');
        return;
      }
    }

    setError('');
    setExecSets((prev) => prev.map((s) => ({ ...s, done: true })));
  };

  if (hasCustomSets) {
    const totalPlanned = item.plannedSets.length;
    const allLogged = loggedSetsToday >= totalPlanned;

    return (
      <article className={`routine-card ${allLogged ? 'is-done' : ''}`}>
        <div className="routine-card-top">
          <div>
            <div className="routine-card-title-row">
              <h3 className="routine-card-title">{item.exercise}</h3>
              {item.setMethod && item.setMethod !== DEFAULT_SET_METHOD && (
                <span className="method-badge">
                  {getSetMethodLabel(item.setMethod, { short: true })}
                </span>
              )}
              {item.restSeconds && onStartRestTimer && (
                <button
                  type="button"
                  className="zero-weight-toggle"
                  onClick={() => onStartRestTimer(item.restSeconds)}
                  title={`Iniciar descanso de ${item.restSeconds}s`}
                >
                  <Timer size={11} style={{ marginRight: '0.2rem', verticalAlign: '-1px' }} />
                  {item.restSeconds}s
                </button>
              )}
            </div>
            <p className="routine-card-ref tabular-nums">
              Plano por série: {formatExerciseSetsSummary(item)}
              {item.restSeconds ? ` · Descanso ${item.restSeconds}s` : ''}
            </p>
          </div>

          {loggedSetsToday > 0 && (
            <span
              className={allLogged ? 'pr-badge' : 'status-pill-inline is-pending'}
              title="Séries registradas hoje"
            >
              {allLogged && <Check size={12} aria-hidden="true" />}
              {loggedSetsToday}/{totalPlanned} séries hoje
            </span>
          )}
        </div>

        <div className="routine-card-controls">
          <div className="routine-set-exec-header" aria-hidden="true">
            <span>Série</span>
            <span>Carga (kg)</span>
            <span>Reps</span>
            <span>Metodologia</span>
            <span />
          </div>
          <div className="routine-set-exec-list">
            {execSets.map((s, idx) => (
              <div
                key={s.id}
                className={`routine-set-exec-row ${s.done ? 'is-done' : ''}`}
              >
                <span className="set-plan-index tabular-nums">S{idx + 1}</span>
                <div className="set-plan-cell">
                  <span className="set-plan-mobile-label">Carga (kg)</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min="0"
                    max="1000"
                    className="input-control"
                    aria-label={`Carga da série ${idx + 1} de ${item.exercise}`}
                    value={s.weight}
                    onChange={(e) => {
                      const val = e.target.value;
                      setExecSets((prev) =>
                        prev.map((row, rIdx) => (rIdx === idx ? { ...row, weight: val } : row))
                      );
                      setError('');
                    }}
                  />
                </div>
                <div className="set-plan-cell">
                  <span className="set-plan-mobile-label">Reps</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="200"
                    className="input-control"
                    aria-label={`Repetições da série ${idx + 1} de ${item.exercise}`}
                    value={s.reps}
                    onChange={(e) => {
                      const val = e.target.value;
                      setExecSets((prev) =>
                        prev.map((row, rIdx) => (rIdx === idx ? { ...row, reps: val } : row))
                      );
                      setError('');
                    }}
                  />
                </div>
                <div className="set-plan-cell set-plan-cell-method">
                  <span className="set-plan-mobile-label">Metodologia</span>
                  <select
                    className="input-control"
                    aria-label={`Metodologia da série ${idx + 1} de ${item.exercise}`}
                    value={s.setMethod}
                    onChange={(e) => {
                      const val = e.target.value;
                      setExecSets((prev) =>
                        prev.map((row, rIdx) => (rIdx === idx ? { ...row, setMethod: val } : row))
                      );
                      setError('');
                    }}
                  >
                    {SET_METHODS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  className={`btn btn-sm routine-set-save-btn ${s.done ? 'btn-secondary' : 'btn-primary'}`}
                  onClick={() => handleSaveSingleSet(idx)}
                >
                  <Check size={13} aria-hidden="true" />
                  {s.done ? 'OK' : 'Salvar'}
                </button>
              </div>
            ))}
          </div>

          {error && <span className="field-error">{error}</span>}

          <div className="routine-card-actions">
            <button
              type="button"
              className={`btn btn-sm ${completedWorkout ? 'btn-secondary' : 'btn-primary'}`}
              style={{ flex: 1 }}
              onClick={handleSaveAllPlannedSets}
            >
              <Check size={15} aria-hidden="true" />
              {completedWorkout ? 'Registrar Todas Novamente' : 'Concluir Todas as Séries'}
            </button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className={`routine-card ${completedWorkout ? 'is-done' : ''}`}>
      <div className="routine-card-top">
        <div>
          <div className="routine-card-title-row">
            <h3 className="routine-card-title">{item.exercise}</h3>
            {setMethod !== DEFAULT_SET_METHOD && (
              <span className="method-badge">
                {getSetMethodLabel(setMethod, { short: true })}
              </span>
            )}
            {item.restSeconds && onStartRestTimer && (
              <button
                type="button"
                className="zero-weight-toggle"
                onClick={() => onStartRestTimer(item.restSeconds)}
                title={`Iniciar descanso de ${item.restSeconds}s`}
              >
                <Timer size={11} style={{ marginRight: '0.2rem', verticalAlign: '-1px' }} />
                {item.restSeconds}s
              </button>
            )}
          </div>
          <p className="routine-card-ref tabular-nums">
            {defaults.source === 'history'
              ? `Último (${formatShortDateBR(defaults.lastDate)}): ${formatWeightLabel(defaults.weight)} · ${defaults.sets}×${defaults.reps}`
              : `Meta inicial: ${formatWeightLabel(defaults.weight)} · ${defaults.sets}×${defaults.reps}`}
            {item.restSeconds ? ` · Descanso ${item.restSeconds}s` : ''}
          </p>
        </div>

        {completedWorkout && (
          <span className="pr-badge" title="Registrado no histórico de hoje">
            <Check size={12} aria-hidden="true" />
            Feito hoje ({formatWeightLabel(completedWorkout.weight)})
          </span>
        )}
      </div>

      <div className="routine-card-controls">
        <div className="form-row">
          <div className="field-group">
            <div className="field-label-row">
              <span className="field-label">Carga (kg)</span>
              <button
                type="button"
                className={`zero-weight-toggle ${String(weight).trim() === '0' ? 'is-active' : ''}`}
                aria-pressed={String(weight).trim() === '0'}
                onClick={() => {
                  setWeight('0');
                  setError('');
                }}
              >
                Sem carga
              </button>
            </div>
            <div className="stepper-control">
              <button
                type="button"
                className="stepper-btn"
                onClick={() => setWeight((v) => stepValue(v, -2.5, 0, 1000, true))}
                aria-label={`Diminuir carga de ${item.exercise}`}
              >
                <Minus size={14} />
              </button>
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0"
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
                onClick={() => setWeight((v) => stepValue(v, 2.5, 0, 1000, true))}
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

        <div className="field-group">
          <label className="field-label" htmlFor={`routine-method-${item.id}`}>
            Método de Série
          </label>
          <select
            id={`routine-method-${item.id}`}
            className="input-control"
            value={setMethod}
            onChange={(e) => {
              setSetMethod(e.target.value);
              setError('');
            }}
          >
            {SET_METHODS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        {error && <span className="field-error">{error}</span>}

        <div className="routine-card-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setWeight((v) => stepValue(v, 2.5, 0, 1000, true))}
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
  onExportPdf = null,
  onStartRestTimer = null,
}) {
  const todayWeekday = useMemo(() => getTodayWeekday(), []);
  const [selectedDay, setSelectedDay] = useState(todayWeekday);
  const [isEditing, setIsEditing] = useState(false);
  const [editingExerciseId, setEditingExerciseId] = useState(null);
  const [editPlannedSets, setEditPlannedSets] = useState([]);
  const [editRestSeconds, setEditRestSeconds] = useState('');
  const [editError, setEditError] = useState('');

  // Estado do formulário de adicionar exercício na rotina
  const [selectedOption, setSelectedOption] = useState('');
  const [customExercise, setCustomExercise] = useState('');
  const [targetWeight, setTargetWeight] = useState('40');
  const [targetSets, setTargetSets] = useState('3');
  const [targetReps, setTargetReps] = useState('10');
  const [targetMethod, setTargetMethod] = useState(DEFAULT_SET_METHOD);
  const [targetRest, setTargetRest] = useState('');
  const [usePerSetAdd, setUsePerSetAdd] = useState(false);
  const [plannedSetsDraft, setPlannedSetsDraft] = useState([]);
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

  const togglePerSetAdd = () => {
    if (!usePerSetAdd) {
      const count = Math.max(1, Math.min(12, Number(targetSets) || 3));
      const w = Number.isFinite(Number(targetWeight)) ? Number(targetWeight) : 40;
      const r = Math.max(1, Number(targetReps) || 10);
      setPlannedSetsDraft(
        Array.from({ length: count }, () => ({
          id: generateId(),
          weight: w,
          reps: r,
          setMethod: targetMethod,
        }))
      );
      setUsePerSetAdd(true);
    } else {
      setUsePerSetAdd(false);
    }
    setAddError('');
  };

  const handleAddToDay = (e) => {
    e.preventDefault();
    const exerciseName =
      selectedOption === CUSTOM_OPTION ? customExercise.trim() : selectedOption;

    const res = onAddExercise(
      selectedDay,
      usePerSetAdd
        ? {
            exercise: exerciseName,
            plannedSets: plannedSetsDraft,
            restSeconds: targetRest || undefined,
          }
        : {
            exercise: exerciseName,
            targetWeight,
            targetSets,
            targetReps,
            setMethod: targetMethod,
            restSeconds: targetRest || undefined,
          }
    );

    if (!res.ok) {
      const firstErr = Object.values(res.errors ?? {})[0];
      setAddError(firstErr || 'Preencha os campos corretamente.');
      return;
    }

    setSelectedOption('');
    setCustomExercise('');
    setTargetMethod(DEFAULT_SET_METHOD);
    setTargetRest('');
    setUsePerSetAdd(false);
    setPlannedSetsDraft([]);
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

        <div className="quick-repeat-actions">
          {hasAnyExerciseInWeek && onExportPdf && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onExportPdf}
              title="Exportar ficha da semana em PDF"
            >
              <FileText size={15} aria-hidden="true" />
              PDF
            </button>
          )}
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
                        <div className="routine-edit-title-row">
                          <strong>{ex.exercise}</strong>
                          {ex.setMethod && ex.setMethod !== DEFAULT_SET_METHOD && (
                            <span className="method-badge">
                              {getSetMethodLabel(ex.setMethod, { short: true })}
                            </span>
                          )}
                        </div>
                        <span className="tabular-nums">
                          Meta: {formatExerciseSetsSummary(ex)}
                          {ex.restSeconds ? ` · Descanso ${ex.restSeconds}s` : ''}
                        </span>
                        {Array.isArray(ex.plannedSets) && ex.plannedSets.length > 0 && (
                          <div className="set-plan-chips">
                            {ex.plannedSets.map((s, sIdx) => (
                              <span key={s.id} className="set-plan-chip tabular-nums">
                                S{sIdx + 1}: {formatWeightLabel(s.weight)}×{s.reps}
                                {s.setMethod !== DEFAULT_SET_METHOD
                                  ? ` (${getSetMethodLabel(s.setMethod, { short: true })})`
                                  : ''}
                              </span>
                            ))}
                          </div>
                        )}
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
                              setEditPlannedSets(
                                getExercisePlannedSets(ex).map((s) => ({ ...s }))
                              );
                              setEditRestSeconds(ex.restSeconds ? String(ex.restSeconds) : '');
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
                        <SetPlanEditor
                          sets={editPlannedSets}
                          onChange={setEditPlannedSets}
                          baseWeight={ex.targetWeight}
                        />
                        <div className="field-group">
                          <label className="field-label" htmlFor={`routine-edit-rest-${ex.id}`}>
                            Descanso sugerido
                          </label>
                          <select
                            id={`routine-edit-rest-${ex.id}`}
                            className="input-control"
                            value={editRestSeconds}
                            onChange={(e) => setEditRestSeconds(e.target.value)}
                          >
                            <option value="">Padrão (livre)</option>
                            {REST_TIME_OPTIONS.map((sec) => (
                              <option key={sec} value={String(sec)}>
                                {sec} segundos
                              </option>
                            ))}
                          </select>
                        </div>
                        {editError && <span className="field-error">{editError}</span>}
                        <div className="routine-inline-edit-actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              const res = onUpdateExercise?.(selectedDay, ex.id, {
                                exercise: ex.exercise,
                                plannedSets: editPlannedSets,
                                restSeconds: editRestSeconds || undefined,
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
                            Salvar Séries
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
              <div className="field-label-row">
                <label className="field-label" htmlFor="routine-add-exercise">
                  Adicionar exercício em {selectedDayMeta.short}
                </label>
                <button
                  type="button"
                  className={`zero-weight-toggle ${usePerSetAdd ? 'is-active' : ''}`}
                  aria-pressed={usePerSetAdd}
                  onClick={togglePerSetAdd}
                >
                  <SlidersHorizontal
                    size={11}
                    style={{ marginRight: '0.25rem', verticalAlign: '-1px' }}
                  />
                  Personalizar por série
                </button>
              </div>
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

            {usePerSetAdd ? (
              <SetPlanEditor
                sets={plannedSetsDraft}
                onChange={setPlannedSetsDraft}
                baseWeight={Number(targetWeight) || 60}
              />
            ) : (
              <>
                <div className="form-row">
                  <div className="field-group">
                    <div className="field-label-row">
                      <label className="field-label" htmlFor="routine-target-weight">
                        Carga inicial (kg)
                      </label>
                      <button
                        type="button"
                        className={`zero-weight-toggle ${String(targetWeight).trim() === '0' ? 'is-active' : ''}`}
                        aria-pressed={String(targetWeight).trim() === '0'}
                        onClick={() =>
                          setTargetWeight((v) => (String(v).trim() === '0' ? '40' : '0'))
                        }
                      >
                        Sem carga
                      </button>
                    </div>
                    <input
                      id="routine-target-weight"
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      min="0"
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

                <div className="field-group">
                  <label className="field-label" htmlFor="routine-target-method">
                    Método de Série
                  </label>
                  <select
                    id="routine-target-method"
                    className="input-control"
                    value={targetMethod}
                    onChange={(e) => setTargetMethod(e.target.value)}
                  >
                    {SET_METHODS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div className="field-group">
              <label className="field-label" htmlFor="routine-target-rest">
                Descanso sugerido (opcional)
              </label>
              <select
                id="routine-target-rest"
                className="input-control"
                value={targetRest}
                onChange={(e) => setTargetRest(e.target.value)}
              >
                <option value="">Padrão (livre)</option>
                {REST_TIME_OPTIONS.map((sec) => (
                  <option key={sec} value={String(sec)}>
                    {sec} segundos
                  </option>
                ))}
              </select>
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
              const loggedSetsToday =
                completion.completedSetsByExercise.get(item.exercise.toLowerCase()) ?? 0;

              return (
                <RoutineExerciseCard
                  key={item.id}
                  item={item}
                  defaults={defaults}
                  completedWorkout={completedWorkout}
                  loggedSetsToday={loggedSetsToday}
                  onComplete={onLogWorkout}
                  onStartRestTimer={onStartRestTimer}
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
