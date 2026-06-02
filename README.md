# Onboardingwork

Onboardingwork er en statisk intern webapp-MVP til onboarding og offboarding af medarbejdere. Appen kan oprette medarbejdere, starte onboarding/offboarding-workflows, generere konkrete opgaver fra Supabase-skabeloner, opdatere task-status og vise auditlog, dashboard, medarbejdere og templates.

## Arkitektur

- **Frontend:** Dependency-free statisk frontend med browser-native JavaScript modules. Projektet havde ikke React/Vite-dependencies, så MVP'en genbruger den eksisterende statiske build-struktur uden at tilføje dependencies.
- **Routing:** Hash-routing (`/#/dashboard`, `/#/onboarding/new`, `/#/workflows/:id`). Det er valgt, fordi GitHub Pages ikke kræver server-side fallback eller `404.html` rewrite til hash-ruter.
- **Backend/data:** Supabase Postgres bruges direkte fra browseren med public anon key.
- **Auth/RLS:** Alle MVP-tabeller har RLS aktiveret. Seedede policies giver authenticated users læse/skrive-adgang i MVP'en og skal skærpes til rollebaseret adgang før bred produktion.
- **Workflow-automatisering:** Task-generering ligger i `src/services/workflows.js` som frontend service-layer og kan senere flyttes til Supabase Edge Functions.
- **Email/reminders:** Datamodellen har `automation_log`, men MVP'en sender ikke rigtige emails og kalder ingen eksterne integrationer.

## Lokal opsætning

```bash
cp .env.example .env
npm run dev
```

Åbn `http://localhost:5173/#/dashboard`.

## Supabase environment variables

`.env.example` indeholder de eneste frontend-variabler, appen forventer:

```dotenv
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

`.env` og `.env.*` er git-ignoreret. Brug aldrig Supabase service-role key eller andre secrets i frontend. Public anon key er forventet i browseren, mens adgangskontrol skal håndhæves med Supabase Auth og RLS.

## Migrationer

Migrationen ligger i:

- `supabase/migrations/202606020001_onboarding_offboarding_mvp.sql`

Den opretter:

- `employees`
- `workflow_templates`
- `task_templates`
- `workflows`
- `workflow_tasks`
- `access_requests`
- `equipment`
- `audit_log`
- `automation_log`

Den tilføjer check constraints, `updated_at` trigger, indeks, RLS og simple authenticated MVP-policies.

Kør migrationen med Supabase CLI:

```bash
supabase db push
```

Eller kør SQL-filen i Supabase SQL Editor, hvis projektet ikke bruger Supabase CLI.

## Seed-data

Seed-filen ligger i:

- `supabase/seed/202606020002_workflow_templates_seed.sql`

Den opretter idempotent disse templates og tilhørende task_templates:

- Onboarding — Standard DK
- Onboarding — IT/administration
- Offboarding — Standard
- Offboarding — Kritisk / straks-lukning

Kør seed med psql/Supabase SQL Editor, eller via CLI mod lokal database, fx:

```bash
supabase db reset
```

Hvis du ikke bruger `db reset`, kan seed-SQL'en kopieres til Supabase SQL Editor og køres efter migrationen. Seed er idempotent via unique constraints og `on conflict`.

## Manuel test: onboarding

1. Log ind i appen via en Supabase-authenticated session, hvis projektets Supabase kræver det.
2. Gå til `/#/onboarding/new`.
3. Udfyld obligatoriske felter: fornavn, efternavn, afdeling, jobtitel, startdato og onboarding-template.
4. Tryk **Start onboarding**.
5. Appen opretter medarbejderen med status `onboarding`, opretter workflowet og genererer tasks fra valgt template.
6. Workflow-detail åbnes automatisk på `/#/workflows/:id`.
7. Kontrollér at deadlines er beregnet relativt til startdato, og at auditloggen viser medarbejder/workflow/task events.

## Manuel test: offboarding

1. Gå til `/#/offboarding/new`.
2. Vælg en eksisterende medarbejder, sidste arbejdsdag og offboarding-template.
3. Vælg eventuelle offboarding-indstillinger som straks-lukning, mail-forward og exit-interview.
4. Tryk **Start offboarding**.
5. Appen sætter medarbejderstatus til `offboarding`, sætter `end_date`, opretter workflow og genererer tasks.
6. For **Offboarding — Kritisk / straks-lukning** skal kritiske IT-tasks have deadline på workflow-startdatoen og være tydeligt markeret.

## Task management

Gå til `/#/tasks` og brug filtrene for HR, IT, leder, økonomi, medarbejder, forsinkede, kritiske, afsluttede og aktive opgaver. Status ændres direkte i dropdown uden page reload. Når status ændres til `done` eller `skipped`, sættes `completed_at`; når status ændres tilbage til aktiv status, ryddes `completed_at`. Workflow-status opdateres automatisk til `blocked`, `active` eller `completed`, når reglerne tillader det.

## Build

```bash
npm run build
```

Build-output ligger i `dist/` og kan hostes som statiske filer.

## GitHub Pages deployment

Standard-buildet bruger relative asset paths (`VITE_BASE_PATH=./`), så `dist/` kan deployes under et GitHub Pages repo path uden ekstra opsætning.

Hvis du vil bruge absolut base path, kan du sætte repo-navnet ved build:

```bash
VITE_BASE_PATH=/onboardingwork/ npm run build
```

Erstat `/onboardingwork/` med `/<repo-navn>/`. For user/organization site på domæneroden kan base path sættes til `/`:

```bash
VITE_BASE_PATH=/ npm run build
```

Hash-routing betyder, at direkte links skal bruge hash-format, fx `https://<user>.github.io/<repo>/#/onboarding/new`.

## Kendte MVP-afgrænsninger

- Ingen Microsoft 365, Entra ID, Teams eller payroll-integration.
- Ingen rigtig email-udsendelse; `automation_log` er kun forberedt datamodel.
- Ingen dokument-signering.
- Ingen automatisk lukning af rigtige brugerkonti.
- Permissions er simple authenticated MVP-policies, ikke rollebaseret HR/IT/leder-sikkerhed.
- Workflow/task-generering kører i frontend service-layeret og bør flyttes til Edge Function, hvis den bliver forretningskritisk.

## Næste anbefalede iterationer

- Supabase Edge Function til workflow/task-generering.
- Supabase cron til reminders.
- Email via Resend, SendGrid eller Microsoft Graph.
- Microsoft Graph integration.
- Automatisk oprettelse/deaktivering i Entra ID.
- Teams-notifikationer.
- Udstyrsretur-flow med kvittering.
- Rollebaseret adgangskontrol.
- Godkendelsesflow for systemadgange.
- 30/60/90-dages feedbackformularer.
- Exit survey.
- Rapportering til ledelsen.
