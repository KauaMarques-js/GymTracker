import React, { useState, useEffect, useMemo } from 'react';
import { PlusCircle, Save, RotateCcw, X, Minus, Plus, TrendingUp } from 'lucide-react';
import {
  DEFAULT_EXERCISES,
  DEFAULT_SET_METHOD,
  SET_METHODS,
  formatWeightLabel,
  getLocalDateString,
  getUniqueExercises,
  getExercisePRMap,
  validateWorkoutInput,
} from '../domain/workout';

const CUSTOM_OPTION = '__custom__';

function stepNumericValue(currentValue, delta, min, max, allowDecimal = false) {
  const base = Number(currentValue);
  const start = Number.isFinite(base) ? base : 0;
  const next = Math.min(max, Math.max(min, start + delta));
  return String(allowDecimal ? Math.round(next * 10) / 10 : Math.round(next));
}

function WorkoutForm({ workouts, editingWorkout, onSubmit, onCancelEdit }) {
  const [date, setDate] = useState(() => getLocalDateString());
  const [selectedOption, setSelectedOption] = useState('');
  const [customExercise, setCustomExercise] = useState('');
  const [weight, setWeight] = useState('');
  const [sets, setSets] = useState('3');
  const [reps, setReps] = useState('');
  const [setMethod, setSetMethod] = useState(DEFAULT_SET_METHOD);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});

  const exerciseOptions = useMemo(() => {
    const map = new Map();
    for (const ex of [...DEFAULT_EXERCISES, ...getUniqueExercises(workouts)]) {
      const key = ex.toLowerCase();
      if (!map.has(key)) map.set(key, ex);
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [workouts]);

  const prMap = useMemo(() => getExercisePRMap(workouts), [workouts]);

  useEffect(() => {
    if (editingWorkout) {
      setDate(editingWorkout.date);
      const matched = exerciseOptions.find(
        (opt) => opt.toLowerCase() === editingWorkout.exercise.toLowerCase()
      );
      if (matched) {
        setSelectedOption(matched);
        setCustomExercise('');
      } else {
        setSelectedOption(CUSTOM_OPTION);
        setCustomExercise(editingWorkout.exercise);
      }
      setWeight(String(editingWorkout.weight));
      setSets(String(editingWorkout.sets ?? 1));
      setReps(String(editingWorkout.reps));
      setSetMethod(editingWorkout.setMethod ?? DEFAULT_SET_METHOD);
      setNotes(editingWorkout.notes ?? '');
      setErrors({});
    }
  }, [editingWorkout, exerciseOptions]);

  const activeExerciseName =
    selectedOption === CUSTOM_OPTION ? customExercise.trim() : selectedOption;

  const lastForExercise = useMemo(() => {
    if (!activeExerciseName || editingWorkout) return null;
    return prMap.get(activeExerciseName.toLowerCase())?.lastWorkout ?? null;
  }, [activeExerciseName, editingWorkout, prMap]);

  const resetForm = (keepDate = true) => {
    if (!keepDate) setDate(getLocalDateString());
    setSelectedOption('');
    setCustomExercise('');
    setWeight('');
    setSets('3');
    setReps('');
    setSetMethod(DEFAULT_SET_METHOD);
    setNotes('');
    setErrors({});
  };

  const applyLastWorkout = (extraWeight = 0) => {
    if (!lastForExercise) return;
    const nextWeight = Math.min(1000, Math.round((lastForExercise.weight + extraWeight) * 10) / 10);
    setWeight(String(nextWeight));
    setSets(String(lastForExercise.sets ?? 1));
    setReps(String(lastForExercise.reps));
    setSetMethod(lastForExercise.setMethod ?? DEFAULT_SET_METHOD);
    setErrors({});
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const payload = {
      exercise: activeExerciseName,
      weight,
      sets,
      reps,
      setMethod,
      date,
      notes,
    };

    const validation = validateWorkoutInput(payload);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    const result = onSubmit(payload);
    if (!result.ok) {
      setErrors(result.errors ?? {});
      return;
    }

    resetForm(true);
  };

  return (
    <section className="panel" aria-label={editingWorkout ? 'Editar treino' : 'Registrar treino'}>
      <div className="panel-header" style={{ marginBottom: '1rem' }}>
        <h2 className="panel-title">
          {editingWorkout ? (
            <>
              <Save size={20} className="panel-title-icon" aria-hidden="true" />
              Editar Treino
            </>
          ) : (
            <>
              <PlusCircle size={20} className="panel-title-icon" aria-hidden="true" />
              Registrar Treino
            </>
          )}
        </h2>
      </div>

      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        <div className="field-group">
          <label className="field-label" htmlFor="workout-date">
            Data
          </label>
          <input
            id="workout-date"
            type="date"
            className="input-control"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setErrors((prev) => ({ ...prev, date: undefined }));
            }}
            aria-invalid={Boolean(errors.date)}
            aria-describedby={errors.date ? 'workout-date-error' : undefined}
          />
          {errors.date && (
            <span id="workout-date-error" className="field-error">
              {errors.date}
            </span>
          )}
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="workout-exercise">
            Exercício
          </label>
          <select
            id="workout-exercise"
            className="input-control"
            value={selectedOption}
            onChange={(e) => {
              setSelectedOption(e.target.value);
              setErrors((prev) => ({ ...prev, exercise: undefined }));
            }}
            aria-invalid={Boolean(errors.exercise)}
            aria-describedby={errors.exercise ? 'workout-exercise-error' : undefined}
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
              placeholder="Nome do novo exercício"
              value={customExercise}
              onChange={(e) => {
                setCustomExercise(e.target.value);
                setErrors((prev) => ({ ...prev, exercise: undefined }));
              }}
              maxLength={60}
              aria-label="Nome do novo exercício"
              aria-invalid={Boolean(errors.exercise)}
            />
          )}
          {errors.exercise && (
            <span id="workout-exercise-error" className="field-error">
              {errors.exercise}
            </span>
          )}
        </div>

        {lastForExercise && (
          <div className="quick-repeat-banner">
            <span className="tabular-nums">
              Último: <strong>{formatWeightLabel(lastForExercise.weight)}</strong> ({lastForExercise.sets}×{lastForExercise.reps})
            </span>
            <div className="quick-repeat-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => applyLastWorkout(0)}
              >
                <RotateCcw size={13} aria-hidden="true" />
                Repetir
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => applyLastWorkout(2.5)}
                title="Repetir com sobrecarga progressiva de +2.5 kg"
              >
                <TrendingUp size={13} aria-hidden="true" />
                +2.5 kg
              </button>
            </div>
          </div>
        )}

        <div className="form-row">
          <div className="field-group">
            <div className="field-label-row">
              <label className="field-label" htmlFor="workout-weight">
                Carga (kg)
              </label>
              <button
                type="button"
                className={`zero-weight-toggle ${weight.trim() === '0' ? 'is-active' : ''}`}
                aria-pressed={weight.trim() === '0'}
                onClick={() => {
                  setWeight((v) => (v.trim() === '0' ? '' : '0'));
                  setErrors((prev) => ({ ...prev, weight: undefined }));
                }}
              >
                Sem carga
              </button>
            </div>
            <div className="stepper-control">
              <button
                type="button"
                className="stepper-btn"
                onClick={() => {
                  setWeight((v) => stepNumericValue(v, -2.5, 0, 1000, true));
                  setErrors((prev) => ({ ...prev, weight: undefined }));
                }}
                aria-label="Diminuir carga em 2.5 kg"
              >
                <Minus size={14} />
              </button>
              <input
                id="workout-weight"
                type="number"
                inputMode="decimal"
                className="input-control stepper-input"
                placeholder="0 ou 60"
                step="0.5"
                min="0"
                max="1000"
                value={weight}
                onChange={(e) => {
                  setWeight(e.target.value);
                  setErrors((prev) => ({ ...prev, weight: undefined }));
                }}
                aria-invalid={Boolean(errors.weight)}
              />
              <button
                type="button"
                className="stepper-btn"
                onClick={() => {
                  setWeight((v) => stepNumericValue(v, 2.5, 0, 1000, true));
                  setErrors((prev) => ({ ...prev, weight: undefined }));
                }}
                aria-label="Aumentar carga em 2.5 kg"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="workout-sets">
              Séries
            </label>
            <div className="stepper-control">
              <button
                type="button"
                className="stepper-btn"
                onClick={() => {
                  setSets((v) => stepNumericValue(v, -1, 1, 50));
                  setErrors((prev) => ({ ...prev, sets: undefined }));
                }}
                aria-label="Diminuir séries"
              >
                <Minus size={14} />
              </button>
              <input
                id="workout-sets"
                type="number"
                inputMode="numeric"
                className="input-control stepper-input"
                placeholder="3"
                min="1"
                max="50"
                value={sets}
                onChange={(e) => {
                  setSets(e.target.value);
                  setErrors((prev) => ({ ...prev, sets: undefined }));
                }}
                aria-invalid={Boolean(errors.sets)}
              />
              <button
                type="button"
                className="stepper-btn"
                onClick={() => {
                  setSets((v) => stepNumericValue(v, 1, 1, 50));
                  setErrors((prev) => ({ ...prev, sets: undefined }));
                }}
                aria-label="Aumentar séries"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="workout-reps">
              Reps
            </label>
            <div className="stepper-control">
              <button
                type="button"
                className="stepper-btn"
                onClick={() => {
                  setReps((v) => stepNumericValue(v, -1, 1, 200));
                  setErrors((prev) => ({ ...prev, reps: undefined }));
                }}
                aria-label="Diminuir repetições"
              >
                <Minus size={14} />
              </button>
              <input
                id="workout-reps"
                type="number"
                inputMode="numeric"
                className="input-control stepper-input"
                placeholder="10"
                min="1"
                max="200"
                value={reps}
                onChange={(e) => {
                  setReps(e.target.value);
                  setErrors((prev) => ({ ...prev, reps: undefined }));
                }}
                aria-invalid={Boolean(errors.reps)}
              />
              <button
                type="button"
                className="stepper-btn"
                onClick={() => {
                  setReps((v) => stepNumericValue(v, 1, 1, 200));
                  setErrors((prev) => ({ ...prev, reps: undefined }));
                }}
                aria-label="Aumentar repetições"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>
        </div>

        {(errors.weight || errors.sets || errors.reps) && (
          <div id="workout-metrics-error" className="field-error">
            {errors.weight || errors.sets || errors.reps}
          </div>
        )}

        <div className="field-group">
          <label className="field-label" htmlFor="workout-set-method">
            Método de Série
          </label>
          <select
            id="workout-set-method"
            className="input-control"
            value={setMethod}
            onChange={(e) => {
              setSetMethod(e.target.value);
              setErrors((prev) => ({ ...prev, setMethod: undefined }));
            }}
            aria-invalid={Boolean(errors.setMethod)}
          >
            {SET_METHODS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          {errors.setMethod && <span className="field-error">{errors.setMethod}</span>}
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="workout-notes">
            Observações (opcional)
          </label>
          <input
            id="workout-notes"
            type="text"
            className="input-control"
            placeholder="Ex: Boa execução, descanso 90s"
            maxLength={200}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              setErrors((prev) => ({ ...prev, notes: undefined }));
            }}
            aria-invalid={Boolean(errors.notes)}
            aria-describedby={errors.notes ? 'workout-notes-error' : undefined}
          />
          {errors.notes && (
            <span id="workout-notes-error" className="field-error">
              {errors.notes}
            </span>
          )}
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary">
            {editingWorkout ? (
              <>
                <Save size={16} aria-hidden="true" />
                Salvar Alterações
              </>
            ) : (
              <>
                <PlusCircle size={16} aria-hidden="true" />
                Adicionar Treino
              </>
            )}
          </button>

          {editingWorkout && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                resetForm(false);
                onCancelEdit();
              }}
            >
              <X size={16} aria-hidden="true" />
              Cancelar
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

export default WorkoutForm;
