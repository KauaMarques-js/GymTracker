import { WEEKDAYS, sanitizeRoutine, getExercisePlannedSets } from '../domain/routine';
import {
  DEFAULT_SET_METHOD,
  formatDateBR,
  formatWeightLabel,
  getLocalDateString,
  getSetMethodDescription,
  getSetMethodLabel,
} from '../domain/workout';

const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

/**
 * Gera HTML limpo e pronto para impressão/PDF (A4) de uma ficha semanal de treino.
 */
export function buildRoutinePrintHtml({
  title = 'Ficha de Treino',
  studentName = '',
  trainerName = '',
  notes = '',
  routine,
  generatedAt = getLocalDateString(),
}) {
  const safeRoutine = sanitizeRoutine(routine);
  const usedMethods = new Set();

  const activeDaysHtml = WEEKDAYS.map((day) => {
    const dayData = safeRoutine[day.id];
    if (!dayData || dayData.exercises.length === 0) return '';

    const rowsHtml = dayData.exercises
      .map((exercise) => {
        const sets = getExercisePlannedSets(exercise);
        return sets
          .map((setItem, idx) => {
            if (setItem.setMethod && setItem.setMethod !== DEFAULT_SET_METHOD) {
              usedMethods.add(setItem.setMethod);
            }

            const restHint = exercise.restSeconds
              ? `<div class="ex-rest">Descanso: ${escapeHtml(String(exercise.restSeconds))}s</div>`
              : '';
            const exerciseCell =
              idx === 0
                ? `<td class="ex-name" rowspan="${sets.length}">${escapeHtml(exercise.exercise)}${restHint}</td>`
                : '';

            const methodLabel =
              setItem.setMethod && setItem.setMethod !== DEFAULT_SET_METHOD
                ? `<span class="badge">${escapeHtml(
                    getSetMethodLabel(setItem.setMethod, { short: true })
                  )}</span>`
                : '<span class="muted">Normal</span>';

            return `
              <tr>
                ${exerciseCell}
                <td class="center">S${idx + 1}</td>
                <td class="num">${escapeHtml(formatWeightLabel(setItem.weight))}</td>
                <td class="center">${escapeHtml(String(setItem.reps))} reps</td>
                <td>${methodLabel}</td>
              </tr>
            `;
          })
          .join('');
      })
      .join('');

    const dayHeading = dayData.title
      ? `${escapeHtml(day.label)} — ${escapeHtml(dayData.title)}`
      : escapeHtml(day.label);

    return `
      <section class="day-block">
        <h2>${dayHeading}</h2>
        <table>
          <thead>
            <tr>
              <th>Exercício</th>
              <th class="center">Série</th>
              <th class="num">Carga</th>
              <th class="center">Reps</th>
              <th>Metodologia</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </section>
    `;
  })
    .filter(Boolean)
    .join('');

  const legendItems = Array.from(usedMethods)
    .map((methodId) => {
      const label = getSetMethodLabel(methodId);
      const desc = getSetMethodDescription(methodId);
      return `<li><strong>${escapeHtml(label)}:</strong> ${escapeHtml(desc)}</li>`;
    })
    .join('');

  const legendHtml = legendItems
    ? `
      <section class="legend">
        <h3>Guia Rápido de Metodologias</h3>
        <ul>${legendItems}</ul>
      </section>
    `
    : '';

  const notesHtml = notes && String(notes).trim()
    ? `
      <section class="notes-box">
        <strong>Orientações do Personal:</strong>
        <p>${escapeHtml(String(notes).trim())}</p>
      </section>
    `
    : '';

  const metaParts = [];
  if (studentName && String(studentName).trim()) {
    metaParts.push(`<span><strong>Aluno:</strong> ${escapeHtml(String(studentName).trim())}</span>`);
  }
  if (trainerName && String(trainerName).trim()) {
    metaParts.push(`<span><strong>Personal:</strong> ${escapeHtml(String(trainerName).trim())}</span>`);
  }
  const formattedDate = formatDateBR(generatedAt) || escapeHtml(generatedAt);
  metaParts.push(`<span><strong>Data:</strong> ${escapeHtml(formattedDate)}</span>`);

  const emptyStateHtml =
    activeDaysHtml || '<p class="empty">Nenhum exercício cadastrado nesta ficha.</p>';

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)} — Gym Tracker</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      line-height: 1.45;
      font-size: 12px;
      padding: 16px;
    }
    .doc-header {
      border-bottom: 2px solid #0f172a;
      padding-bottom: 10px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 12px;
    }
    .doc-header h1 {
      font-size: 20px;
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    .brand {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #0284c7;
      margin-bottom: 2px;
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 11.5px;
      color: #334155;
      margin-top: 4px;
    }
    .notes-box {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-left: 4px solid #0284c7;
      border-radius: 6px;
      padding: 8px 12px;
      margin-bottom: 14px;
      font-size: 11.5px;
    }
    .notes-box p { margin-top: 3px; color: #334155; }
    .day-block {
      margin-bottom: 14px;
      break-inside: avoid;
    }
    .day-block h2 {
      font-size: 13.5px;
      font-weight: 700;
      background: #0f172a;
      color: #ffffff;
      padding: 6px 10px;
      border-radius: 6px 6px 0 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #cbd5e1;
    }
    th, td {
      border: 1px solid #e2e8f0;
      padding: 5px 8px;
      text-align: left;
      vertical-align: middle;
    }
    th {
      background: #f1f5f9;
      font-size: 10.5px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #475569;
    }
    td.ex-name {
      font-weight: 700;
      color: #0f172a;
      background: #fafafa;
      width: 34%;
    }
    .ex-rest {
      font-size: 10px;
      font-weight: 600;
      color: #0284c7;
      margin-top: 2px;
    }
    td.center, th.center { text-align: center; width: 13%; }
    td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; width: 16%; }
    .badge {
      display: inline-block;
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
      background: #f3e8ff;
      color: #6b21a8;
      border: 1px solid #d8b4fe;
    }
    .muted { color: #64748b; font-size: 11px; }
    .legend {
      margin-top: 16px;
      padding: 10px 12px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      break-inside: avoid;
    }
    .legend h3 {
      font-size: 11.5px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #334155;
      margin-bottom: 6px;
    }
    .legend ul {
      list-style: none;
      display: grid;
      gap: 4px;
      font-size: 11px;
      color: #475569;
    }
    .empty { color: #64748b; padding: 16px 0; }
    @media print {
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <header class="doc-header">
    <div>
      <div class="brand">Gym Tracker · Ficha de Treino</div>
      <h1>${escapeHtml(title)}</h1>
      <div class="meta">${metaParts.join('')}</div>
    </div>
  </header>
  ${notesHtml}
  ${emptyStateHtml}
  ${legendHtml}
</body>
</html>`;
}

/**
 * Abre janela limpa de impressão para salvar como PDF.
 */
export function exportRoutineToPdf(options) {
  if (typeof window === 'undefined' || typeof window.open !== 'function') {
    return { ok: false, error: 'Impressão indisponível neste ambiente.' };
  }

  const popup = window.open('', '_blank', 'width=900,height=700');
  if (!popup) {
    return {
      ok: false,
      error: 'Permita pop-ups no navegador para gerar o PDF.',
    };
  }

  const html = buildRoutinePrintHtml(options);
  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  popup.focus();

  setTimeout(() => {
    try {
      popup.print();
    } catch {
      // Usuário pode acionar Ctrl+P manualmente se necessário
    }
  }, 150);

  return { ok: true, error: null };
}
