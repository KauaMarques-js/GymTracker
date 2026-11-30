import React, { useMemo } from 'react';
import { CalendarCheck, Flame, Trophy, Layers } from 'lucide-react';
import { computeDashboardMetrics } from '../domain/workout';

function KpiGrid({ workouts }) {
  const metrics = useMemo(() => computeDashboardMetrics(workouts), [workouts]);

  const formattedVolume = useMemo(() => {
    if (metrics.totalVolume >= 1000) {
      return `${(metrics.totalVolume / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} t`;
    }
    return `${metrics.totalVolume.toLocaleString('pt-BR')} kg`;
  }, [metrics.totalVolume]);

  return (
    <section className="kpi-grid" aria-label="Indicadores gerais">
      <article className="kpi-card">
        <div className="kpi-label">
          <span>Total de Treinos</span>
          <CalendarCheck size={16} className="kpi-icon" aria-hidden="true" />
        </div>
        <div className="kpi-value">{metrics.totalWorkouts}</div>
        <div className="kpi-hint">Sessões registradas</div>
      </article>

      <article className="kpi-card">
        <div className="kpi-label">
          <span>Volume Total</span>
          <Flame size={16} className="kpi-icon" aria-hidden="true" />
        </div>
        <div className="kpi-value">{formattedVolume}</div>
        <div className="kpi-hint">Carga × séries × reps</div>
      </article>

      <article className="kpi-card">
        <div className="kpi-label">
          <span>Melhor 1RM Est.</span>
          <Trophy size={16} className="kpi-icon" aria-hidden="true" />
        </div>
        <div className="kpi-value">
          {metrics.best1RM ? `${metrics.best1RM.value} kg` : '—'}
        </div>
        <div className="kpi-hint">
          {metrics.best1RM ? metrics.best1RM.exercise : 'Sem registros'}
        </div>
      </article>

      <article className="kpi-card">
        <div className="kpi-label">
          <span>Exercícios Ativos</span>
          <Layers size={16} className="kpi-icon" aria-hidden="true" />
        </div>
        <div className="kpi-value">{metrics.uniqueExerciseCount}</div>
        <div className="kpi-hint">Movimentos distintos</div>
      </article>
    </section>
  );
}

export default KpiGrid;
