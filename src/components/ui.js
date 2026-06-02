import { CATEGORY_LABELS, STATUS_LABELS } from '../services/types.js';

export const escapeHtml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

export const formatDate = (value) => (value ? new Intl.DateTimeFormat('da-DK').format(new Date(`${String(value).slice(0, 10)}T00:00:00`)) : '—');
export const formatDateTime = (value) => (value ? new Intl.DateTimeFormat('da-DK', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—');
export const employeeName = (employee) => [employee?.first_name, employee?.last_name].filter(Boolean).join(' ') || 'Ukendt medarbejder';
export const categoryLabel = (value) => CATEGORY_LABELS[value] ?? value ?? '—';
export const statusLabel = (value) => STATUS_LABELS[value] ?? value ?? '—';

export const badge = (type, value, extra = '') => `<span class="badge badge-${escapeHtml(value)} ${extra}">${escapeHtml(statusLabel(value))}</span>`;
export const priorityBadge = (priority, blocking = false) => `<span class="badge priority-${escapeHtml(priority)}">${escapeHtml(priority)}${blocking ? ' · blocking' : ''}</span>`;
export const loadingState = (message = 'Indlæser…') => `<main class="panel"><p class="muted">${escapeHtml(message)}</p></main>`;
export const emptyState = (message) => `<div class="empty-state">${escapeHtml(message)}</div>`;
export const errorState = (error) => `<main class="panel error"><h2>Fejl</h2><p>${escapeHtml(error?.message ?? error)}</p></main>`;

export const taskStatusSelect = (task) => `
  <select data-task-status="${escapeHtml(task.id)}" aria-label="Skift status for ${escapeHtml(task.title)}">
    ${['todo', 'in_progress', 'waiting', 'blocked', 'done', 'skipped']
      .map((status) => `<option value="${status}" ${task.status === status ? 'selected' : ''}>${escapeHtml(statusLabel(status))}</option>`)
      .join('')}
  </select>`;

export const taskRow = (task) => {
  const overdue = task.due_date && task.due_date < new Date().toISOString().slice(0, 10) && !['done', 'skipped'].includes(task.status);
  return `
    <article class="task-row ${task.status === 'done' || task.status === 'skipped' ? 'is-complete' : ''} ${overdue ? 'is-overdue' : ''} ${task.priority === 'critical' || task.blocking ? 'is-critical' : ''}">
      <div>
        <div class="task-title"><a href="#/workflows/${escapeHtml(task.workflow_id)}">${escapeHtml(task.title)}</a></div>
        <p>${escapeHtml(task.description || 'Ingen beskrivelse')}</p>
        <div class="meta">
          <span>${escapeHtml(categoryLabel(task.category))}</span>
          <span>Ansvar: ${escapeHtml(categoryLabel(task.assigned_role))}</span>
          <span>Deadline: ${formatDate(task.due_date)}</span>
          <span>${task.is_required ? 'Påkrævet' : 'Valgfri'}</span>
          ${task.completed_at ? `<span>Afsluttet: ${formatDateTime(task.completed_at)}</span>` : ''}
          ${task.completed_by ? `<span>Afsluttet af: ${escapeHtml(task.completed_by)}</span>` : ''}
        </div>
      </div>
      <div class="task-actions">
        ${priorityBadge(task.priority, task.blocking)}
        ${taskStatusSelect(task)}
      </div>
    </article>`;
};
