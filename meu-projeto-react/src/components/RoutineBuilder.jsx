import React, { useState, useMemo } from 'react';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Copy,
  Sparkles,
  Pencil,
  Check,
  SlidersHorizontal,
} from 'lucide-react';
import {
  DEFAULT_EXERCISES,
  DEFAULT_SET_METHOD,
  SET_METHODS,
  formatWeightLabel,
  generateId,
  getSetMethodLabel,
} from '../domain/workout';
import {
  WEEKDAYS,
  REST_TIME_OPTIONS,
  createStarterRoutine,
  formatExerciseSetsSummary,
  getExercisePlannedSets,
  validateRoutineExerciseInput,
} from '../domain/routine';
import SetPlanEditor from './SetPlanEditor';

const CUSTOM_OPTION = '__custom__';

function collectUsedMethodIds(routine) {
  const used = new Set([DEFAULT_SET_METHOD]);
  if (!routine || typeof routine !== 'object') return Array.from(used);

  for (const day of WEEKDAYS) {
    const exercises = routine[day.id]?.exercises ?? [];
    for (const ex of exercises) {
      if (ex.setMethod) used.add(ex.setMethod);
      if (Array.isArray(ex.plannedSets)) {
        for (const s of ex.plannedSets) {
          if (s.setMethod) used.add(s.setMethod);
        }
      }
    }
  }
  return Array.from(used);
}

function RoutineBuilder({ routine, onChange }) {
  const [selectedDay, setSelectedDay] = useState(1);
  const [selectedMethods, setSelectedMethods] = useState(() =>
    collectUsedMethodIds(routine)
  );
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

  // Edição inline de um exercício existente
  const [editingExId, setEditingExId] = useState(null);
  const [editSetsDraft, setEditSetsDraft] = useState([]);
  const [editRestDraft, setEditRestDraft] = useState('');
  const [editError, setEditError] = useState('');

  const exerciseOptions = useMemo(
    () => [...DEFAULT_EXERCISES].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    []
  );

  const availableMethods = useMemo(
    () => SET_METHODS.filter((m) => selectedMethods.includes(m.id)),
    [selectedMethods]
  );

  const toggleMethod = (methodId) => {
    if (methodId === DEFAULT_SET_METHOD) return;
    setSelectedMethods((prev) => {
      const exists = prev.includes(methodId);
      const next = exists
        ? prev.filter((id) => id !== methodId)
        : [...prev, methodId];
      if (exists && targetMethod === methodId) {
        setTargetMethod(DEFAULT_SET_METHOD);
      }
      return next;
    });
  };

  const currentDayData = routine[selectedDay] ?? {
    dayOfWeek: selectedDay,
    title: '',
    exercises: [],
  };
  const selectedDayMeta = WEEKDAYS.find((d) => d.id === selectedDay) ?? WEEKDAYS[0];

  const handleSetDayTitle = (title) => {
    onChange({
      ...routine,
      [selectedDay]: {
        ...currentDayData,
        title: String(title ?? '').slice(0, 60),
      },
    });
  };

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

  const handleAddExercise = (e) => {
    e.preventDefault();
    const exerciseName =
      selectedOption === CUSTOM_OPTION ? customExercise.trim() : selectedOption;

    const validation = validateRoutineExerciseInput(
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

    if (!validation.valid) {
      setAddError(Object.values(validation.errors)[0] || 'Preencha os campos corretamente.');
      return;
    }

    const newExercise = {
      id: generateId(),
      ...validation.data,
    };

    onChange({
      ...routine,
      [selectedDay]: {
        ...currentDayData,
        exercises: [...currentDayData.exercises, newExercise],
      },
    });

    setSelectedOption('');
    setCustomExercise('');
    setTargetMethod(DEFAULT_SET_METHOD);
    setTargetRest('');
    setUsePerSetAdd(false);
    setPlannedSetsDraft([]);
    setAddError('');
  };

  const handleSaveInlineEdit = (ex) => {
    const validation = validateRoutineExerciseInput({
      exercise: ex.exercise,
      plannedSets: editSetsDraft,
      restSeconds: editRestDraft || undefined,
    });

    if (!validation.valid) {
      setEditError(Object.values(validation.errors)[0] || 'Séries inválidas.');
      return;
    }

    onChange({
      ...routine,
      [selectedDay]: {
        ...currentDayData,
        exercises: currentDayData.exercises.map((item) =>
          item.id === ex.id ? { ...item, ...validation.data } : item
        ),
      },
    });
    setEditingExId(null);
    setEditError('');
  };

  const handleMoveExercise = (exerciseId, direction) => {
    const list = [...currentDayData.exercises];
    const index = list.findIndex((ex) => ex.id === exerciseId);
    const targetIndex = index + direction;
    if (index < 0 || targetIndex < 0 || targetIndex >= list.length) return;
    const [moved] = list.splice(index, 1);
    list.splice(targetIndex, 0, moved);

    onChange({
      ...routine,
      [selectedDay]: {
        ...currentDayData,
        exercises: list,
      },
    });
  };

  const handleRemoveExercise = (exerciseId) => {
    onChange({
      ...routine,
      [selectedDay]: {
        ...currentDayData,
        exercises: currentDayData.exercises.filter((ex) => ex.id !== exerciseId),
      },
    });
  };

  const handleCopyDay = (targetId) => {
    if (targetId === '' || Number(targetId) === selectedDay) return;
    const targetNum = Number(targetId);
    onChange({
      ...routine,
      [targetNum]: {
        dayOfWeek: targetNum,
        title: currentDayData.title,
        exercises: currentDayData.exercises.map((ex) => ({
          ...ex,
          id: generateId(),
          ...(Array.isArray(ex.plannedSets)
            ? { plannedSets: ex.plannedSets.map((s) => ({ ...s, id: generateId() })) }
            : {}),
        })),
      },
    });
    setCopyTargetDay('');
  };

  return (
    <div
      className="routine-editor"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
          e.preventDefault();
        }
      }}
    >
      <div className="methodology-picker">
        <div className="field-label-row">
          <span className="field-label">
            Quais metodologias você vai utilizar neste treino?
          </span>
          <div className="quick-repeat-actions">
            <button
              type="button"
              className="zero-weight-toggle"
              onClick={() => setSelectedMethods(SET_METHODS.map((m) => m.id))}
            >
              Todas
            </button>
            <button
              type="button"
              className="zero-weight-toggle"
              onClick={() => {
                setSelectedMethods([DEFAULT_SET_METHOD]);
                setTargetMethod(DEFAULT_SET_METHOD);
              }}
            >
              Limpar
            </button>
          </div>
        </div>
        <div className="methodology-pills">
          {SET_METHODS.map((m) => {
            const active = selectedMethods.includes(m.id);
            const isDefault = m.id === DEFAULT_SET_METHOD;
            return (
              <button
                key={m.id}
                type="button"
                className={`zero-weight-toggle ${active ? 'is-active' : ''}`}
                aria-pressed={active}
                disabled={isDefault}
                title={m.description}
                onClick={() => toggleMethod(m.id)}
              >
                {m.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      <div className="weekday-strip" role="tablist" aria-label="Dias da semana da ficha">
        {WEEKDAYS.map((day) => {
          const isSelected = day.id === selectedDay;
          const hasExercises = (routine[day.id]?.exercises?.length ?? 0) > 0;
          return (
            <button
              key={day.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`weekday-pill ${isSelected ? 'is-selected' : ''}`}
              onClick={() => {
                setSelectedDay(day.id);
                setEditingExId(null);
              }}
            >
              <span>{day.short}</span>
              {hasExercises && <span className="weekday-dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      <div className="field-group">
        <div className="field-label-row">
          <label className="field-label" htmlFor="builder-day-title">
            Nome do treino ({selectedDayMeta.label})
          </label>
          <button
            type="button"
            className="zero-weight-toggle"
            onClick={() => onChange(createStarterRoutine())}
          >
            <Sparkles size={11} style={{ marginRight: '0.25rem', verticalAlign: '-1px' }} />
            Preencher ABC
          </button>
        </div>
        <input
          id="builder-day-title"
          type="text"
          className="input-control"
          placeholder="Ex: Peito e Tríceps, Costas, Descanso..."
          maxLength={60}
          value={currentDayData.title}
          onChange={(e) => handleSetDayTitle(e.target.value)}
        />
      </div>

      {currentDayData.exercises.length > 0 && (
        <ul className="routine-edit-list">
          {currentDayData.exercises.map((ex, idx) => {
            const isEditing = editingExId === ex.id;
            const hasCustomSets = Array.isArray(ex.plannedSets) && ex.plannedSets.length > 0;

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
                    {hasCustomSets && (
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
                        if (isEditing) {
                          setEditingExId(null);
                          setEditError('');
                        } else {
                          setEditingExId(ex.id);
                          setEditSetsDraft(
                            getExercisePlannedSets(ex).map((s) => ({ ...s }))
                          );
                          setEditRestDraft(ex.restSeconds ? String(ex.restSeconds) : '');
                          setEditError('');
                        }
                      }}
                      aria-label={`Editar séries de ${ex.exercise}`}
                      title="Editar séries e metodologias"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      onClick={() => handleMoveExercise(ex.id, -1)}
                      disabled={idx === 0}
                      aria-label={`Mover ${ex.exercise} para cima`}
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      onClick={() => handleMoveExercise(ex.id, 1)}
                      disabled={idx === currentDayData.exercises.length - 1}
                      aria-label={`Mover ${ex.exercise} para baixo`}
                    >
                      <ArrowDown size={15} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      onClick={() => handleRemoveExercise(ex.id)}
                      aria-label={`Remover ${ex.exercise}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <div className="routine-inline-edit">
                    <SetPlanEditor
                      sets={editSetsDraft}
                      onChange={setEditSetsDraft}
                      baseWeight={ex.targetWeight}
                      allowedMethodIds={selectedMethods}
                    />
                    <div className="field-group">
                      <label className="field-label" htmlFor={`builder-edit-rest-${ex.id}`}>
                        Descanso sugerido
                      </label>
                      <select
                        id={`builder-edit-rest-${ex.id}`}
                        className="input-control"
                        value={editRestDraft}
                        onChange={(e) => setEditRestDraft(e.target.value)}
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
                        onClick={() => handleSaveInlineEdit(ex)}
                      >
                        <Check size={14} aria-hidden="true" />
                        Salvar Séries
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setEditingExId(null);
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

      <div className="routine-add-form">
        <div className="field-group">
          <div className="field-label-row">
            <label className="field-label" htmlFor="builder-add-exercise">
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
            id="builder-add-exercise"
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
            allowedMethodIds={selectedMethods}
          />
        ) : (
          <>
            <div className="form-row">
              <div className="field-group">
                <div className="field-label-row">
                  <label className="field-label" htmlFor="builder-target-weight">
                    Carga (kg)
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
                  id="builder-target-weight"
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
                <label className="field-label" htmlFor="builder-target-sets">
                  Séries
                </label>
                <input
                  id="builder-target-sets"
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
                <label className="field-label" htmlFor="builder-target-reps">
                  Reps
                </label>
                <input
                  id="builder-target-reps"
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
              <label className="field-label" htmlFor="builder-target-method">
                Método de Série
              </label>
              <select
                id="builder-target-method"
                className="input-control"
                value={targetMethod}
                onChange={(e) => setTargetMethod(e.target.value)}
              >
                {availableMethods.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}

        <div className="field-group">
          <label className="field-label" htmlFor="builder-target-rest">
            Descanso sugerido (opcional)
          </label>
          <select
            id="builder-target-rest"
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
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleAddExercise}
          >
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
                onChange={(e) => handleCopyDay(e.target.value)}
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
      </div>
    </div>
  );
}

export default RoutineBuilder;
