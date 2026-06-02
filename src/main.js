import { emptyState, employeeName, errorState, escapeHtml, formatDate, formatDateTime, loadingState, priorityBadge, statusLabel, taskRow } from './components/ui.js';
import { getDashboardData } from './services/dashboard.js';
import { getEmployee, getEmployees } from './services/employees.js';
import { getTasks, updateTaskStatus } from './services/tasks.js';
import { getWorkflowTemplates } from './services/workflowTemplates.js';
import { getWorkflowDetail, getWorkflows, startOffboarding, startOnboarding } from './services/workflows.js';
import { CATEGORY_LABELS, TASK_STATUSES } from './services/types.js';

const root = document.getElementById('root');
const state = { routeData: null, error: null };

const route = () => window.location.hash.replace(/^#/, '') || '/dashboard';
const navigate = (path) => {
  window.location.hash = path;
};

const shell = (content) => `
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand">
        <span class="brand-mark">OW</span>
        <div><strong>Onboardingwork</strong><small>HR · IT · Leder</small></div>
      </div>
      <nav class="nav">
        <a href="#/dashboard">Dashboard</a>
        <a href="#/onboarding">Onboarding</a>
        <a href="#/onboarding/new">Ny onboarding</a>
        <a href="#/offboarding">Offboarding</a>
        <a href="#/offboarding/new">Ny offboarding</a>
        <a href="#/tasks">Tasks</a>
        <a href="#/employees">Medarbejdere</a>
        <a href="#/settings/workflow-templates">Templates</a>
      </nav>
      <p class="sidebar-note">Hash-routing bruges bevidst, så GitHub Pages kan hoste appen uden server fallback.</p>
    </aside>
    <section class="content">${content}</section>
  </div>`;

const pageHeader = (title, description, action = '') => `
  <header class="page-header">
    <div><p class="eyebrow">Proces-app MVP</p><h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p></div>
    ${action}
  </header>`;

const load = async (loader, renderer, afterRender = () => {}) => {
  root.innerHTML = shell(loadingState());
  try {
    state.routeData = await loader();
    root.innerHTML = shell(renderer(state.routeData));
    afterRender(state.routeData);
  } catch (error) {
    console.error(error);
    root.innerHTML = shell(errorState(error));
  }
};

const dashboardPage = (data) => `
  ${pageHeader('Dashboard', 'Aktive flows, deadlines, kritiske opgaver og kommende medarbejderændringer.', '<a class="button" href="#/onboarding/new">Start onboarding</a>')}
  <section class="stats-grid">
    <article class="stat"><span>${data.activeOnboardings}</span><p>Aktive onboardings</p></article>
    <article class="stat"><span>${data.activeOffboardings}</span><p>Aktive offboardings</p></article>
    <article class="stat warning"><span>${data.overdueTasks.length}</span><p>Forsinkede opgaver</p></article>
    <article class="stat critical"><span>${data.criticalTasks.length}</span><p>Kritiske/blokerende</p></article>
  </section>
  <section class="two-column">
    <article class="panel"><h2>Opgaver fordelt på status</h2><div class="status-bars">${Object.entries(data.statusCounts)
      .map(([status, count]) => `<div><span>${escapeHtml(statusLabel(status))}</span><strong>${count}</strong></div>`)
      .join('')}</div></article>
    <article class="panel"><h2>Forsinkede opgaver</h2>${data.overdueTasks.length ? data.overdueTasks.slice(0, 8).map(taskRow).join('') : emptyState('Ingen forsinkede opgaver.')}</article>
    <article class="panel"><h2>Kommende startere · 30 dage</h2>${data.upcomingStarters.length ? data.upcomingStarters.map((employee) => `<p><a href="#/employees/${employee.id}">${escapeHtml(employeeName(employee))}</a> · ${formatDate(employee.start_date)} · ${escapeHtml(employee.job_title || '')}</p>`).join('') : emptyState('Ingen kommende startere.')}</article>
    <article class="panel"><h2>Kommende fratrædelser · 30 dage</h2>${data.upcomingLeavers.length ? data.upcomingLeavers.map((employee) => `<p><a href="#/employees/${employee.id}">${escapeHtml(employeeName(employee))}</a> · ${formatDate(employee.end_date)} · ${escapeHtml(employee.department || '')}</p>`).join('') : emptyState('Ingen kommende fratrædelser.')}</article>
    <article class="panel wide"><h2>Kritiske/blokerende opgaver</h2>${data.criticalTasks.length ? data.criticalTasks.slice(0, 10).map(taskRow).join('') : emptyState('Ingen aktive kritiske opgaver.')}</article>
  </section>`;

const workflowListPage = (title, description, workflows, createHref) => `
  ${pageHeader(title, description, `<a class="button" href="#${createHref}">Opret</a>`)}
  <section class="panel table-panel">
    ${workflows.length ? `<table><thead><tr><th>Medarbejder</th><th>Template</th><th>Status</th><th>Startet</th><th></th></tr></thead><tbody>${workflows
      .map((workflow) => `<tr><td>${escapeHtml(employeeName(workflow.employee))}</td><td>${escapeHtml(workflow.template?.name || '—')}</td><td><span class="badge badge-${workflow.status}">${escapeHtml(statusLabel(workflow.status))}</span></td><td>${formatDateTime(workflow.started_at)}</td><td><a href="#/workflows/${workflow.id}">Åbn</a></td></tr>`)
      .join('')}</tbody></table>` : emptyState('Ingen workflows endnu.')}
  </section>`;

const optionList = (rows, labelFn) => rows.map((row) => `<option value="${escapeHtml(row.id)}">${escapeHtml(labelFn(row))}</option>`).join('');

const onboardingFormPage = ({ employees, templates }) => `
  ${pageHeader('Opret onboarding', 'Opret medarbejder, vælg template og generér tasks automatisk.')}
  <form class="panel form-grid" id="onboarding-form">
    ${input('first_name', 'Fornavn', true)} ${input('last_name', 'Efternavn', true)}
    ${input('private_email', 'Privat email', false, 'email')} ${input('work_email', 'Arbejdsmail', false, 'email')}
    ${input('phone', 'Telefon')} ${input('department', 'Afdeling', true)}
    ${input('job_title', 'Jobtitel', true)}
    <label>Leder<select name="manager_id"><option value="">Ingen valgt</option>${optionList(employees, employeeName)}</select></label>
    ${input('location', 'Lokation')} ${input('employment_type', 'Ansættelsestype')}
    ${input('start_date', 'Startdato', true, 'date')} ${input('employee_type', 'Medarbejdertype')}
    <label>Onboarding-template *<select name="template_id" required><option value="">Vælg template</option>${optionList(templates, (template) => template.name)}</select></label>
    <label class="full">Noter<textarea name="notes" rows="4"></textarea></label>
    <div class="full form-actions"><button type="submit">Start onboarding</button><p id="form-feedback"></p></div>
  </form>`;

const offboardingFormPage = ({ employees, templates }) => `
  ${pageHeader('Opret offboarding', 'Start offboarding for en eksisterende medarbejder og generér offboarding-tasks.')}
  <form class="panel form-grid" id="offboarding-form">
    <label class="full">Medarbejder *<select name="employee_id" required><option value="">Vælg medarbejder</option>${optionList(employees, (employee) => `${employeeName(employee)} · ${employee.department || 'Ukendt afdeling'}`)}</select></label>
    ${input('end_date', 'Sidste arbejdsdag', true, 'date')}
    ${input('termination_type', 'Fratrædelsestype')}
    <label class="full">Offboarding-template *<select name="template_id" required><option value="">Vælg template</option>${optionList(templates, (template) => template.name)}</select></label>
    ${checkbox('close_access_immediately', 'Skal adgange lukkes straks?')}
    ${checkbox('forward_mail', 'Skal mail videresendes?')}
    ${input('mail_forward_to', 'Mail-forward til', false, 'email')}
    ${checkbox('create_autoreply', 'Skal autosvar oprettes?')}
    ${checkbox('exit_interview', 'Skal exit-interview gennemføres?')}
    <label class="full">Noter<textarea name="notes" rows="4"></textarea></label>
    <div class="full form-actions"><button type="submit">Start offboarding</button><p id="form-feedback"></p></div>
  </form>`;

const input = (name, label, required = false, type = 'text') => `<label>${escapeHtml(label)}${required ? ' *' : ''}<input name="${name}" type="${type}" ${required ? 'required' : ''}></label>`;
const checkbox = (name, label) => `<label class="checkbox"><input name="${name}" type="checkbox">${escapeHtml(label)}</label>`;

const formValues = (form) => Object.fromEntries(new FormData(form).entries());
const boolValue = (form, name) => Boolean(form.querySelector(`[name="${name}"]`)?.checked);

const attachOnboarding = () => {
  document.getElementById('onboarding-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const feedback = document.getElementById('form-feedback');
    feedback.textContent = 'Opretter onboarding…';
    try {
      const result = await startOnboarding(formValues(event.currentTarget));
      navigate(`/workflows/${result.workflow.id}`);
    } catch (error) {
      feedback.textContent = error.message;
    }
  });
};

const attachOffboarding = () => {
  document.getElementById('offboarding-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const feedback = document.getElementById('form-feedback');
    feedback.textContent = 'Starter offboarding…';
    try {
      const result = await startOffboarding({ ...formValues(form), close_access_immediately: boolValue(form, 'close_access_immediately'), forward_mail: boolValue(form, 'forward_mail'), create_autoreply: boolValue(form, 'create_autoreply'), exit_interview: boolValue(form, 'exit_interview') });
      navigate(`/workflows/${result.workflow.id}`);
    } catch (error) {
      feedback.textContent = error.message;
    }
  });
};

const workflowDetailPage = (workflow) => {
  const grouped = workflow.tasks.reduce((groups, task) => ({ ...groups, [task.category]: [...(groups[task.category] ?? []), task] }), {});
  return `
    ${pageHeader(`${workflow.type === 'onboarding' ? 'Onboarding' : 'Offboarding'} · ${employeeName(workflow.employee)}`, 'Workflow-detail med medarbejderdata, tasks og auditlog.', `<a class="button secondary" href="#/tasks">Se alle tasks</a>`)}
    <section class="two-column">
      <article class="panel"><h2>Medarbejder</h2><p><strong>${escapeHtml(employeeName(workflow.employee))}</strong></p><p>${escapeHtml(workflow.employee?.job_title || '—')} · ${escapeHtml(workflow.employee?.department || '—')}</p><p>Start: ${formatDate(workflow.employee?.start_date)} · Slut: ${formatDate(workflow.employee?.end_date)}</p><p>Status: ${escapeHtml(statusLabel(workflow.employee?.status))}</p></article>
      <article class="panel"><h2>Workflow</h2><p>Type: ${escapeHtml(statusLabel(workflow.type))}</p><p>Status: <span class="badge badge-${workflow.status}">${escapeHtml(statusLabel(workflow.status))}</span></p><p>Template: ${escapeHtml(workflow.template?.name || '—')}</p><p>Startet: ${formatDateTime(workflow.started_at)} · Afsluttet: ${formatDateTime(workflow.completed_at)}</p><pre>${escapeHtml(JSON.stringify(workflow.metadata ?? {}, null, 2))}</pre></article>
      <article class="panel wide"><h2>Tasks grupperet efter kategori</h2>${Object.entries(grouped).length ? Object.entries(grouped).map(([category, tasks]) => `<section class="task-group"><h3>${escapeHtml(CATEGORY_LABELS[category] ?? category)}</h3>${tasks.map(taskRow).join('')}</section>`).join('') : emptyState('Ingen tasks genereret.')}</article>
      <article class="panel wide"><h2>Auditlog</h2>${workflow.auditLog.length ? workflow.auditLog.map((event) => `<div class="audit"><strong>${escapeHtml(event.action_type)}</strong><span>${formatDateTime(event.created_at)}</span><p>${escapeHtml(event.message || '')}</p></div>`).join('') : emptyState('Ingen auditlog-events endnu.')}</article>
    </section>`;
};

const tasksPage = (tasks, filter) => `
  ${pageHeader('Task management', 'Samlet taskliste med live statusopdatering uden page reload.')}
  <div class="filter-bar">${[
    ['all', 'Alle'], ['HR', 'HR'], ['IT', 'IT'], ['MANAGER', 'Leder'], ['FINANCE', 'Økonomi'], ['EMPLOYEE', 'Medarbejder'], ['overdue', 'Forsinkede'], ['critical', 'Kritiske'], ['completed', 'Afsluttede'], ['active', 'Aktive'],
  ].map(([value, label]) => `<a class="filter ${filter === value ? 'active' : ''}" href="#/tasks?filter=${value}">${label}</a>`).join('')}</div>
  <section class="panel">${tasks.length ? tasks.map(taskRow).join('') : emptyState('Ingen tasks matcher filteret.')}</section>`;

const employeesPage = (employees) => `
  ${pageHeader('Medarbejdere', 'Alle medarbejdere oprettet i Supabase.', '<a class="button" href="#/onboarding/new">Ny medarbejder</a>')}
  <section class="panel table-panel">${employees.length ? `<table><thead><tr><th>Navn</th><th>Rolle</th><th>Afdeling</th><th>Status</th><th>Start</th><th>Slut</th></tr></thead><tbody>${employees.map((employee) => `<tr><td><a href="#/employees/${employee.id}">${escapeHtml(employeeName(employee))}</a></td><td>${escapeHtml(employee.job_title || '—')}</td><td>${escapeHtml(employee.department || '—')}</td><td>${escapeHtml(statusLabel(employee.status))}</td><td>${formatDate(employee.start_date)}</td><td>${formatDate(employee.end_date)}</td></tr>`).join('')}</tbody></table>` : emptyState('Ingen medarbejdere endnu.')}</section>`;

const employeeDetailPage = (employee) => `
  ${pageHeader(employeeName(employee), 'Medarbejderprofil til onboarding/offboarding MVP.')}
  <section class="panel details"><p><strong>Jobtitel:</strong> ${escapeHtml(employee.job_title || '—')}</p><p><strong>Afdeling:</strong> ${escapeHtml(employee.department || '—')}</p><p><strong>Arbejdsmail:</strong> ${escapeHtml(employee.work_email || '—')}</p><p><strong>Privat email:</strong> ${escapeHtml(employee.private_email || '—')}</p><p><strong>Telefon:</strong> ${escapeHtml(employee.phone || '—')}</p><p><strong>Status:</strong> ${escapeHtml(statusLabel(employee.status))}</p><p><strong>Startdato:</strong> ${formatDate(employee.start_date)}</p><p><strong>Slutdato:</strong> ${formatDate(employee.end_date)}</p><p><strong>Noter:</strong> ${escapeHtml(employee.notes || '—')}</p></section>`;

const templatesPage = (templates) => `
  ${pageHeader('Workflow-templates', 'Skabeloner seedes i Supabase og bruges til automatisk task-generering.')}
  <section class="card-grid">${templates.map((template) => `<article class="card"><h2>${escapeHtml(template.name)}</h2><p>${escapeHtml(template.description || '')}</p><p><span class="badge badge-${template.type}">${escapeHtml(statusLabel(template.type))}</span> ${escapeHtml(template.country || '')}</p></article>`).join('')}</section>`;

const attachTaskStatusHandlers = () => {
  document.querySelectorAll('[data-task-status]').forEach((select) => {
    select.addEventListener('change', async (event) => {
      const element = event.currentTarget;
      element.disabled = true;
      try {
        await updateTaskStatus(element.dataset.taskStatus, element.value);
        render();
      } catch (error) {
        alert(error.message);
        element.disabled = false;
      }
    });
  });
};

const render = async () => {
  const currentRoute = route();
  const [pathname, queryString = ''] = currentRoute.split('?');
  const params = new URLSearchParams(queryString);

  if (pathname === '/' || pathname === '/dashboard') return load(getDashboardData, dashboardPage, attachTaskStatusHandlers);
  if (pathname === '/onboarding') return load(() => getWorkflows('onboarding'), (rows) => workflowListPage('Onboarding', 'Aktive og historiske onboarding-workflows.', rows, '/onboarding/new'));
  if (pathname === '/offboarding') return load(() => getWorkflows('offboarding'), (rows) => workflowListPage('Offboarding', 'Aktive og historiske offboarding-workflows.', rows, '/offboarding/new'));
  if (pathname === '/onboarding/new') return load(async () => ({ employees: await getEmployees(), templates: await getWorkflowTemplates('onboarding') }), onboardingFormPage, attachOnboarding);
  if (pathname === '/offboarding/new') return load(async () => ({ employees: await getEmployees(), templates: await getWorkflowTemplates('offboarding') }), offboardingFormPage, attachOffboarding);
  if (pathname === '/tasks') return load(() => getTasks(params.get('filter') || 'all'), (tasks) => tasksPage(tasks, params.get('filter') || 'all'), attachTaskStatusHandlers);
  if (pathname === '/employees') return load(getEmployees, employeesPage);
  if (pathname === '/settings/workflow-templates') return load(() => getWorkflowTemplates(), templatesPage);

  const workflowMatch = pathname.match(/^\/workflows\/([^/]+)$/);
  if (workflowMatch) return load(() => getWorkflowDetail(workflowMatch[1]), workflowDetailPage, attachTaskStatusHandlers);
  const employeeMatch = pathname.match(/^\/employees\/([^/]+)$/);
  if (employeeMatch) return load(() => getEmployee(employeeMatch[1]), employeeDetailPage);
  navigate('/dashboard');
};

window.addEventListener('hashchange', render);
render();
