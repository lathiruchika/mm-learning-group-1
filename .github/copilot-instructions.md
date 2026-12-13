# Repository Instructions

## Project

React single-page Todo app (Vite) that calls an external Spring Boot REST API.
The backend is not in this repository; its availability and validation rules
must not be assumed.

- Entry: `src/main.jsx` → `src/App.jsx` → `src/components/TodoApp.jsx` (routes)
- API client: `src/components/api/TodoApi.js` (Axios, base URL
  `http://localhost:8080`)
- Auth state: `src/components/security/AuthProvider.jsx` (React Context)
- Forms: Formik; dates: Moment; styling: Bootstrap

## Commands

| Purpose | Command | Notes |
|---|---|---|
| Install | `npm install` | Only when `package.json` changes or packages are missing |
| Dev server | `npm run dev` | Vite on port 5173 |
| Lint | `npm run lint` | ESLint, zero warnings allowed |
| Unit tests | `npm test` | Vitest + jsdom; files in `test/**/*.test.{js,jsx}` |
| E2E tests | `npm run test:e2e` | Playwright, Chromium, specs in `e2e/`; starts the dev server |
| Build | `npm run build` | Vite production build |
| Dependency audit | `npm audit` | Never run with `fix` without approval |
| SDLC workflow CLI | `npm run -s sdlc -- <command>` | Story state, gates, approvals, drift, validation (`help` lists commands) |
| SDLC framework tests | `npm run test:sdlc` | Node test runner for the guard hook and CLI |

`.github/sdlc.config.json` is the machine-readable source for these commands;
`npm run -s sdlc -- validate` warns when this table and the config disagree.

## Conventions

- Function components with hooks; keep API calls in `TodoApi.js`.
- Add tests beside existing ones (`test/` for unit, `e2e/` for browser flows).
- Do not add dependencies, test frameworks, or a backend without approval.
- Never commit secrets; never print token or password values.

## Agentic SDLC

Work is delivered through the story-based workflow in
`.github/instructions/sdlc-workflow.instructions.md`:

- **Start:** `/new-story` prompt; **continue:** `/sdlc-next`; **status:**
  `/sdlc-status`; **doc drift:** `/sync-docs` (`documentation-sync` skill).
- **Agents:** `.github/agents/` — the SDLC Orchestrator plus one agent per step.
- **Stories:** `docs/<STORY-ID>/` with `state.json` (managed only by the CLI);
  templates in `docs/_template/`; shared decisions and lessons in
  `docs/_knowledge/`.
- **Guardrails:** hooks in `.github/hooks/` run `scripts/sdlc/hooks/`; CI in
  `.github/workflows/sdlc.yml`.
- **Integrations:** use `.github/instructions/integrations.instructions.md`
  and the `sdlc-integrations` skill. The registry is
  `.github/sdlc.config.json` → `integrations`; MCP servers are registered in
  `.vscode/mcp.json`.

`docs/capstone.md` is the source brief, not a story.
