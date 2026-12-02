import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { SET_METHODS, generateId } from '../domain/workout';
import { createSetPreset } from '../domain/routine';

function SetPlanEditor({ sets, onChange, baseWeight = 60, allowedMethodIds = null }) {
  const safeSets = Array.isArray(sets) ? sets : [];
  const allowedSet =
    Array.isArray(allowedMethodIds) && allowedMethodIds.length > 0
      ? new Set(allowedMethodIds)
      : null;

  const isAllowed = (id) => !allowedSet || allowedSet.has(id);

  const defaultAddMethod = isAllowed('working')
    ? 'working'
    : (allowedMethodIds?.find((id) => id !== 'normal') ?? 'normal');

  const updateSetField = (id, field, value) => {
    onChange(
      safeSets.map((s) => (s.id === id ? { ...s, [field]: value } : s))
    );
  };

  const addSet = (presetMethod = defaultAddMethod) => {
    const last = safeSets[safeSets.length - 1];
    const nextWeight =
      presetMethod === 'feeder'
        ? Math.round((Number(baseWeight) || 60) * 0.6 * 2) / 2
        : last?.weight ?? (Number(baseWeight) || 40);
    const nextReps = presetMethod === 'feeder' ? 5 : last?.reps ?? 10;

    onChange([
      ...safeSets,
      {
        id: generateId(),
        weight: nextWeight,
        reps: nextReps,
        setMethod: presetMethod,
      },
    ]);
  };

  const removeSet = (id) => {
    if (safeSets.length <= 1) return;
    onChange(safeSets.filter((s) => s.id !== id));
  };

  return (
    <div className="set-plan-editor">
      <div className="set-plan-presets">
        <button
          type="button"
          className="zero-weight-toggle"
          onClick={() => addSet(defaultAddMethod)}
        >
          <Plus size={11} style={{ marginRight: '0.2rem', verticalAlign: '-1px' }} />
          Série
        </button>
        {isAllowed('feeder') && (
          <button
            type="button"
            className="zero-weight-toggle"
            onClick={() => addSet('feeder')}
          >
            + Feeder
          </button>
        )}
        {isAllowed('pyramid') && (
          <>
            <button
              type="button"
              className="zero-weight-toggle"
              onClick={() => onChange(createSetPreset('pyramid_asc', baseWeight))}
            >
              Pirâmide 8-10-12
            </button>
            <button
              type="button"
              className="zero-weight-toggle"
              onClick={() => onChange(createSetPreset('pyramid_desc', baseWeight))}
            >
              Pirâmide 12-10-8
            </button>
          </>
        )}
        {(isAllowed('top_set') || isAllowed('back_off')) && (
          <button
            type="button"
            className="zero-weight-toggle"
            onClick={() => onChange(createSetPreset('feeder_top_backoff', baseWeight))}
          >
            Top + Back-off
          </button>
        )}
      </div>

      <div className="set-plan-header" aria-hidden="true">
        <span>Série</span>
        <span>Carga (kg)</span>
        <span>Reps</span>
        <span>Metodologia</span>
        <span />
      </div>

      <div className="set-plan-rows">
        {safeSets.map((setItem, idx) => (
          <div key={setItem.id} className="set-plan-row">
            <span className="set-plan-index tabular-nums">S{idx + 1}</span>

            <div className="set-plan-cell">
              <span className="set-plan-mobile-label">Carga (kg)</span>
              <div className="set-plan-weight-wrap">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min="0"
                  max="1000"
                  className="input-control"
                  aria-label={`Carga da série ${idx + 1} em kg`}
                  value={setItem.weight}
                  onChange={(e) => updateSetField(setItem.id, 'weight', e.target.value)}
                />
                <button
                  type="button"
                  className={`zero-weight-toggle ${String(setItem.weight).trim() === '0' ? 'is-active' : ''}`}
                  onClick={() => updateSetField(setItem.id, 'weight', '0')}
                  title="Sem carga"
                >
                  0
                </button>
              </div>
            </div>

            <div className="set-plan-cell">
              <span className="set-plan-mobile-label">Reps</span>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="200"
                className="input-control"
                aria-label={`Repetições da série ${idx + 1}`}
                value={setItem.reps}
                onChange={(e) => updateSetField(setItem.id, 'reps', e.target.value)}
              />
            </div>

            <div className="set-plan-cell set-plan-cell-method">
              <span className="set-plan-mobile-label">Metodologia</span>
              <select
                className="input-control"
                aria-label={`Metodologia da série ${idx + 1}`}
                value={setItem.setMethod}
                onChange={(e) => updateSetField(setItem.id, 'setMethod', e.target.value)}
              >
                {SET_METHODS.filter(
                  (m) => isAllowed(m.id) || m.id === setItem.setMethod
                ).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="btn btn-ghost btn-icon set-plan-remove-btn"
              onClick={() => removeSet(setItem.id)}
              disabled={safeSets.length <= 1}
              aria-label={`Remover série ${idx + 1}`}
              title="Remover série"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default SetPlanEditor;
