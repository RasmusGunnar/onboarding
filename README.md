# Onboardingwork

Onboardingwork er en statisk frontend-MVP, der kan deployes direkte til GitHub Pages. Appen kræver ingen Node-server, Next.js runtime, API routes eller anden server-side runtime i produktion.

## Arkitektur

- **Frontend:** Dependency-free statisk frontend-setup med browser-native JavaScript modules. Repoet havde ikke et eksisterende Vite/React-projekt, så opsætningen holder buildet simpelt og GitHub Pages-kompatibelt.
- **Routing:** Hash-routing. Det betyder, at GitHub Pages kan åbne klientruter som `/#/onboarding/new` uden en server-side fallback eller `404.html`-rewrite.
- **Data:** Supabase bruges direkte fra browseren med public anon key via Vite-navngivne env variables.
- **Sikkerhed:** Datasikkerhed skal håndhæves i Supabase med Supabase Auth og Row Level Security (RLS). Service-role keys, secrets og private credentials må aldrig placeres i frontend.
- **Backend-logik:** Hvis der senere kræves privilegeret backend-logik, skal den flyttes til Supabase Edge Functions — ikke til GitHub Pages.
- **Workflow-generering:** MVP-genereringen ligger i frontend service-layeret `src/services/workflowGenerator.js`, så logikken senere kan flyttes til en Edge Function.
- **Automation:** Email, reminders og eksterne integrationer forberedes som `automation_log`-events. GitHub Pages-versionen kører ikke rigtige backend-processer.

## Environment setup

Kopiér eksempel-filen og udfyld projektets Supabase URL og public anon key:

```bash
cp .env.example .env
```

```dotenv
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

`.env` er ignoreret af Git og må ikke committes. Brug kun Supabase public anon key i frontend. Alle database-tabeller, som appen skriver til, skal have RLS policies, der begrænser adgang ud fra den autentificerede bruger.

## Lokal udvikling

```bash
npm run dev
```

Åbn derefter `http://localhost:5173/#/onboarding/new`.

## Build

Projektet bygges med:

```bash
npm run build
```

Build-output ligger i `dist/` og kan uploades/deployes som statiske filer på GitHub Pages.

## GitHub Pages deployment

Standard-buildet bruger relative asset paths (`VITE_BASE_PATH=./`), så `dist/` kan deployes under et GitHub Pages repo path uden ekstra opsætning.

Hvis du foretrækker absolutte asset URLs, kan du sætte base path til repo-navnet ved build:

```bash
VITE_BASE_PATH=/onboardingwork/ npm run build
```

Erstat `/onboardingwork/` med `/<repo-navn>/`. For en user/organization site på domæneroden kan base path typisk være `/`:

```bash
VITE_BASE_PATH=/ npm run build
```

Routing dokumentation: appen bruger hash-routing, så direkte GitHub Pages links skal bruge hash-format, fx `https://<user>.github.io/<repo>/#/onboarding/new`.
