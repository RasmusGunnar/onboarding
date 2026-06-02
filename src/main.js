import { createSupabaseClient } from './services/supabase.js';
import { generateOnboardingTasks } from './services/workflowGenerator.js';

const initialForm = {
  employeeName: '',
  role: '',
  startDate: '',
  managerEmail: '',
};

let state = { ...initialForm };
let submitted = false;
let supabasePromise;

const root = document.getElementById('root');

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

const route = () => window.location.hash.replace(/^#/, '') || '/';

const navigate = (path) => {
  window.location.hash = path;
};

const taskMarkup = (tasks) =>
  tasks
    .map(
      (task) => `
        <li>
          <strong>${escapeHtml(task.title)}</strong>
          <span>${task.owner} · dag ${task.dueOffsetDays > 0 ? `+${task.dueOffsetDays}` : task.dueOffsetDays}</span>
          ${task.automationLogEvent ? `<em>${task.automationLogEvent}</em>` : ''}
        </li>`,
    )
    .join('');

const shell = (content) => `
  <div class="app-shell">
    <header class="hero">
      <p class="eyebrow">GitHub Pages klar MVP</p>
      <h1>Onboardingwork</h1>
      <p>
        Statisk frontend med Supabase Auth og Row Level Security som datasikkerhed. Ingen
        Node-server eller Next.js server runtime kræves i produktion.
      </p>
      <nav>
        <a href="#/">Oversigt</a>
        <a href="#/onboarding/new">Ny onboarding</a>
      </nav>
    </header>
    ${content}
  </div>`;

const overview = () => `
  <section class="card-grid">
    <article class="card">
      <h2>Statisk deployment</h2>
      <p>
        Hash-routing holder al routing på klienten, så direkte links som
        <code>/#/onboarding/new</code> virker på GitHub Pages uden server-fallback.
      </p>
    </article>
    <article class="card">
      <h2>Supabase fra frontend</h2>
      <p>
        Appen bruger kun <code>VITE_SUPABASE_URL</code> og public anon key. Private keys og
        service-role credentials må ikke placeres i frontend.
      </p>
    </article>
    <article class="card">
      <h2>Automation-log</h2>
      <p>
        Email, reminders og integrationer oprettes som forberedte automation_log-events,
        som senere kan behandles i Supabase Edge Functions.
      </p>
    </article>
  </section>`;

const onboardingForm = () => {
  const tasks = generateOnboardingTasks(state);
  return `
    <main class="workspace">
      <form class="panel" id="onboarding-form">
        <h2>Opret onboarding</h2>
        <label>
          Medarbejdernavn
          <input name="employeeName" value="${escapeHtml(state.employeeName)}" placeholder="Jane Jensen" />
        </label>
        <label>
          Rolle
          <input name="role" value="${escapeHtml(state.role)}" placeholder="Customer Success Manager" />
        </label>
        <label>
          Startdato
          <input name="startDate" type="date" value="${escapeHtml(state.startDate)}" />
        </label>
        <label>
          Leder-email
          <input name="managerEmail" type="email" value="${escapeHtml(state.managerEmail)}" placeholder="leder@example.com" />
        </label>
        <button type="submit">Gem workflow</button>
        ${
          submitted
            ? '<p class="notice">Workflow er forberedt. Hvis Supabase-env er sat, forsøges data gemt i en RLS-beskyttet tabel.</p>'
            : ''
        }
      </form>

      <aside class="panel">
        <h2>Genererede tasks</h2>
        <ol class="task-list">${taskMarkup(tasks)}</ol>
      </aside>
    </main>`;
};

const attachFormHandlers = () => {
  const form = document.getElementById('onboarding-form');
  if (!form) return;

  form.addEventListener('input', (event) => {
    if (!(event.target instanceof HTMLInputElement)) return;
    state = { ...state, [event.target.name]: event.target.value };
    render();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    submitted = true;
    const tasks = generateOnboardingTasks(state);
    render();

    supabasePromise ??= createSupabaseClient();
    const supabase = await supabasePromise;
    if (!supabase) return;

    const { error } = await supabase.from('onboarding_workflows').insert({
      employee_name: state.employeeName,
      role: state.role,
      start_date: state.startDate,
      manager_email: state.managerEmail,
      tasks,
      automation_log: tasks
        .filter((task) => task.automationLogEvent)
        .map((task) => ({ event: task.automationLogEvent, status: 'prepared' })),
    });

    if (error) {
      console.error('Kunne ikke gemme onboarding-workflow i Supabase:', error.message);
    }
  });
};

const render = () => {
  const currentRoute = route();
  if (currentRoute === '/') {
    root.innerHTML = shell(overview());
    return;
  }

  if (currentRoute === '/onboarding/new') {
    root.innerHTML = shell(onboardingForm());
    attachFormHandlers();
    return;
  }

  navigate('/');
};

window.addEventListener('hashchange', render);
render();
