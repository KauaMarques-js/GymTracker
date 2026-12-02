import { describe, it, expect } from 'vitest';
import { escapeHtml, buildRoutinePrintHtml } from './pdfExport';
import { createEmptyRoutine } from '../domain/routine';

describe('pdfExport', () => {
  it('escapes HTML special characters safely', () => {
    expect(escapeHtml('<script>alert("xss")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
    );
  });

  it('builds clean printable HTML with per-set breakdown, zero weight and legend', () => {
    const routine = createEmptyRoutine();
    routine[1] = {
      dayOfWeek: 1,
      title: 'Peito',
      exercises: [
        {
          id: 'ex1',
          exercise: 'Supino Reto',
          targetWeight: 80,
          targetSets: 3,
          targetReps: 8,
          restSeconds: 90,
          setMethod: 'feeder',
          plannedSets: [
            { id: 's1', weight: 40, reps: 5, setMethod: 'feeder' },
            { id: 's2', weight: 80, reps: 8, setMethod: 'top_set' },
            { id: 's3', weight: 0, reps: 15, setMethod: 'rest_pause' },
          ],
        },
      ],
    };

    const html = buildRoutinePrintHtml({
      title: 'Ficha <Teste>',
      studentName: 'Aluno Demo',
      trainerName: 'Personal Demo',
      notes: 'Controlar descida',
      routine,
      generatedAt: '2026-12-01',
    });

    expect(html).toContain('Ficha &lt;Teste&gt;');
    expect(html).toContain('Aluno Demo');
    expect(html).toContain('Personal Demo');
    expect(html).toContain('Controlar descida');
    expect(html).toContain('Segunda-feira — Peito');
    expect(html).toContain('S1');
    expect(html).toContain('40 kg');
    expect(html).toContain('Sem carga');
    expect(html).toContain('Descanso: 90s');
    expect(html).toContain('Guia Rápido de Metodologias');
    expect(html).toContain('Feeder (Preparatória)');
    expect(html).toContain('Top Set');
    expect(html).toContain('Rest-Pause');
  });
});
