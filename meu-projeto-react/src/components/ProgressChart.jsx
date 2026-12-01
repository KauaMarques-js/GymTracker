import React, { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Activity, TrendingUp } from 'lucide-react';
import {
  DEFAULT_SET_METHOD,
  computeExerciseProgress,
  formatWeightLabel,
  getSetMethodLabel,
  getUniqueExercises,
  getExercisePRMap,
} from '../domain/workout';

const METRICS = [
  { key: 'weight', label: 'Carga', unit: 'kg' },
  { key: 'estimated1RM', label: '1RM Est.', unit: 'kg' },
  { key: 'volume', label: 'Volume', unit: 'kg' },
];

function ChartTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const data = payload[0].payload;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-date">{data.fullDate}</div>
      <div className="tabular-nums">
        Carga: <strong>{formatWeightLabel(data.weight)}</strong>
      </div>
      <div className="tabular-nums">
        Séries × Reps: <strong>{data.sets} × {data.reps}</strong>
      </div>
      {data.setMethod && data.setMethod !== DEFAULT_SET_METHOD && (
        <div className="tabular-nums">
          Método: <strong>{getSetMethodLabel(data.setMethod, { short: true })}</strong>
        </div>
      )}
      <div className="tabular-nums">
        1RM Est.: <strong>{data.weight > 0 ? `${data.estimated1RM} kg` : '—'}</strong>
      </div>
      <div className="tabular-nums">
        Volume: <strong>{data.weight > 0 ? `${data.volume.toLocaleString('pt-BR')} kg` : '—'}</strong>
      </div>
      {data.isPR && <span className="chart-tooltip-pr">PR de Carga</span>}
    </div>
  );
}

function ProgressChart({ workouts }) {
  const uniqueExercises = useMemo(() => getUniqueExercises(workouts), [workouts]);
  const [selectedExercise, setSelectedExercise] = useState('');
  const [metric, setMetric] = useState('weight');

  const activeExercise = useMemo(() => {
    if (uniqueExercises.length === 0) return '';
    if (
      selectedExercise &&
      uniqueExercises.some((ex) => ex.toLowerCase() === selectedExercise.toLowerCase())
    ) {
      return selectedExercise;
    }
    return uniqueExercises[0];
  }, [uniqueExercises, selectedExercise]);

  const chartData = useMemo(
    () => (activeExercise ? computeExerciseProgress(workouts, activeExercise) : []),
    [workouts, activeExercise]
  );

  const prSummary = useMemo(() => {
    if (!activeExercise) return null;
    const prMap = getExercisePRMap(workouts);
    return prMap.get(activeExercise.toLowerCase()) ?? null;
  }, [workouts, activeExercise]);

  const activeMetricMeta = METRICS.find((m) => m.key === metric) ?? METRICS[0];

  return (
    <section className="panel" aria-label="Gráfico de evolução de cargas">
      <div className="panel-header">
        <h2 className="panel-title">
          <Activity size={20} className="panel-title-icon" aria-hidden="true" />
          Evolução de Cargas
        </h2>

        {uniqueExercises.length > 0 && (
          <div className="chart-controls">
            <label htmlFor="chart-exercise-select" className="sr-only">
              Selecionar exercício
            </label>
            <select
              id="chart-exercise-select"
              className="input-control"
              style={{ width: 'auto', minWidth: '170px', padding: '0.45rem 0.75rem', fontSize: '0.84rem' }}
              value={activeExercise}
              onChange={(e) => setSelectedExercise(e.target.value)}
            >
              {uniqueExercises.map((ex) => (
                <option key={ex} value={ex}>
                  {ex}
                </option>
              ))}
            </select>

            <div className="segmented-control" role="group" aria-label="Métrica do gráfico">
              {METRICS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`segmented-btn ${metric === item.key ? 'is-active' : ''}`}
                  onClick={() => setMetric(item.key)}
                  aria-pressed={metric === item.key}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {workouts.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon" aria-hidden="true">
            <TrendingUp size={22} />
          </div>
          <p>Nenhum treino registrado ainda.</p>
          <p style={{ fontSize: '0.85rem' }}>
            Adicione seu primeiro treino no formulário ao lado para visualizar sua evolução.
          </p>
        </div>
      ) : (
        <>
          {prSummary && (
            <div className="exercise-summary-bar">
              <div>
                <span className="summary-stat-label">PR de Carga</span>
                <span className="summary-stat-value">
                  {prSummary.maxWeight > 0 ? `${prSummary.maxWeight} kg` : 'Sem carga'}
                </span>
              </div>
              <div>
                <span className="summary-stat-label">Melhor 1RM Est.</span>
                <span className="summary-stat-value">
                  {prSummary.max1RM > 0 ? `${prSummary.max1RM} kg` : '—'}
                </span>
              </div>
              <div>
                <span className="summary-stat-label">Último Treino</span>
                <span className="summary-stat-value">
                  {formatWeightLabel(prSummary.lastWorkout.weight)} ({prSummary.lastWorkout.sets}×{prSummary.lastWorkout.reps})
                </span>
              </div>
            </div>
          )}

          <div
            className="chart-wrapper"
            role="img"
            aria-label={`Gráfico de ${activeMetricMeta.label} para ${activeExercise} com ${chartData.length} registro(s)`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 12, right: 12, bottom: 8, left: -12 }}>
                <defs>
                  <linearGradient id="progressFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00e5ff" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#00e5ff" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis
                  dataKey="dateLabel"
                  stroke="#94a3b8"
                  tick={{ fill: '#94a3b8', fontSize: 12 }}
                  tickLine={false}
                />
                <YAxis
                  stroke="#94a3b8"
                  tick={{ fill: '#94a3b8', fontSize: 12 }}
                  tickLine={false}
                  unit={` ${activeMetricMeta.unit}`}
                  width={68}
                />
                <Tooltip content={<ChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey={metric}
                  name={activeMetricMeta.label}
                  stroke="#00e5ff"
                  strokeWidth={2.5}
                  fill="url(#progressFill)"
                  dot={{ r: 4, fill: '#00e5ff', strokeWidth: 2, stroke: '#0b0e14' }}
                  activeDot={{ r: 6, fill: '#00e5ff', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {chartData.length === 1 && (
            <p className="chart-single-hint">
              Registre mais sessões de {activeExercise} para visualizar a linha de progressão.
            </p>
          )}
        </>
      )}
    </section>
  );
}

export default ProgressChart;
