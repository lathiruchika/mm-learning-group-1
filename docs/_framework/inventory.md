# Repository File Inventory

The inventory covers tracked files as of the documentation pass. Where purpose
is inferred from implementation and naming, the evidence source is the file
itself or adjacent configuration.

## Framework configuration and governance

| File | Purpose | Dependencies/usage |
|---|---|---|
| `.github/sdlc.config.json` | Canonical steps, commands, integrations, code paths, drift, and governance | Loaded by CLI and validation |
| `.github/copilot-instructions.md` | Repository-wide agent conventions | Loaded by Copilot chats |
| `.github/instructions/sdlc-workflow.instructions.md` | Shared story lifecycle and approval policy | All SDLC agents |
| `.github/instructions/integrations.instructions.md` | Central external-integration policy | Integration-owning agents |
| `.github/hooks/sdlc-guardrails.json` | Session and pre-tool hook registration | VS Code/Copilot hook runtime |
| `.github/CODEOWNERS` | Repository ownership metadata | GitHub review routing |
| `.github/pull_request_template.md` | PR body structure | GitHub PR UI |
| `.github/workflows/sdlc.yml` | Framework, quality, E2E, and secret CI jobs | GitHub Actions |
| `.vscode/mcp.json` | Jira, GitHub, and Playwright MCP registration | VS Code MCP runtime |
| `.eslintrc.cjs` | ESLint configuration | `npm run lint` |
| `.gitignore` | Excluded repository files | Git |
| `.gitleaksignore` | Secret-scanner exclusions | Gitleaks CI |

## Agents, prompts, and skills

| Path | Purpose |
|---|---|
| `.github/agents/sdlc-orchestrator.agent.md` | Read-only status routing |
| `.github/agents/requirements.agent.md` | Step 1 requirements |
| `.github/agents/architecture.agent.md` | Step 2 architecture |
| `.github/agents/design-review.agent.md` | Step 3 design review |
| `.github/agents/implementation-planner.agent.md` | Step 4 implementation plan |
| `.github/agents/implementation.agent.md` | Step 5 implementation |
| `.github/agents/pre-pr-review.agent.md` | Step 6 review |
| `.github/agents/verification.agent.md` | Step 7 verification |
| `.github/agents/pr-creation.agent.md` | Step 8 PR preparation |
| `.github/prompts/new-story.prompt.md` | Start Step 1 |
| `.github/prompts/sdlc-next.prompt.md` | Continue the next step |
| `.github/prompts/sdlc-status.prompt.md` | Report status/drift |
| `.github/prompts/sync-docs.prompt.md` | Start documentation synchronization |
| `.github/skills/sdlc-integrations/SKILL.md` | Central integration procedure |
| `.github/skills/documentation-sync/SKILL.md` | Central documentation drift procedure |

## SDLC CLI implementation

| File | Purpose | Dependencies |
|---|---|---|
| `scripts/sdlc/sdlc.mjs` | CLI commands: new/status/next/check/set/note/approve/reopen/record/validate/drift/help | Node, `lib.mjs`, config |
| `scripts/sdlc/lib.mjs` | Config loading, state I/O, hashes, gates, staleness, drift path matching | Node fs/path/crypto |
| `scripts/sdlc/agent-contract.mjs` | Embedded agent contract discovery and validation | Agent frontmatter, Node |
| `scripts/sdlc/test/agent-contract.test.mjs` | Embedded contract, schema, uniqueness, and health tests | Node test runner |
| `scripts/sdlc/hooks/session-context.mjs` | Adds current status context at session start | Config, state, library |
| `scripts/sdlc/memory.mjs` | Persists, isolates, summarizes, retrieves, expires, and versions scoped context | Node `fs` |
| `scripts/sdlc/hooks/guard.mjs` | Pre-tool deny rules and write-scope enforcement | Config, state, library |
| `scripts/sdlc/test/guard.test.mjs` | Guard behavior tests | Node test runner |
| `scripts/sdlc/test/sdlc.test.mjs` | CLI and state behavior tests | Node test runner |

## Story and shared documentation

| Path | Purpose |
|---|---|
| `docs/capstone.md` | Source brief for the capstone |
| `docs/integrations-architecture.md` | Integration architecture and failure behavior |
| `docs/_template/*.md` | Approved story document formats |
| `docs/_knowledge/decisions.md` | Cross-story reusable decisions |
| `docs/_knowledge/lessons-learned.md` | Cross-story reusable lessons |
| `docs/EPMCDMETST-70633/*` | Completed example story documents and state |
| `docs/_framework/*.md` | Central framework reference generated from repository evidence |

## Todo application

| File | Purpose | Dependencies |
|---|---|---|
| `index.html` | Vite document shell | Bundled application |
| `src/main.jsx` | React root entry | ReactDOM, `App.jsx`, CSS |
| `src/App.jsx` | Top-level application wrapper | `TodoApp.jsx` |
| `src/App.css` | App component styles | Application CSS |
| `src/index.css` | Global styles | Bootstrap import in `main.jsx` |
| `src/components/TodoApp.jsx` | Routes, authentication provider, layout | React Router, auth context/provider |
| `src/components/Header.jsx` | Navigation/header UI | Router/auth |
| `src/components/Footer.jsx` | Footer UI | React |
| `src/components/Welcome.jsx` | Authenticated welcome view | Router/auth |
| `src/components/Login.jsx` | Login form/view | Auth context |
| `src/components/LogOut.jsx` | Logout behavior/view | Auth context |
| `src/components/ListTodos.jsx` | Todo list and delete/create navigation | Todo API |
| `src/components/UpdateTodoPage.jsx` | Todo create/edit form and validation | Todo API, Formik, Moment |
| `src/components/Error404.jsx` | Unknown-route view | React Router |
| `src/components/security/AuthContext.js` | React auth context | React |
| `src/components/security/AuthProvider.jsx` | Demo-only in-memory authentication | AuthContext; credentials are hard-coded demo values |
| `src/components/api/TodoApi.js` | Axios REST client for todo operations | Axios, `localhost:8080` |
| `src/assets/react.svg` | Vite demo asset | Not application-critical |
| `public/vite.svg` | Public Vite demo asset | Public/static demo asset |

## Tests, build, and package files

| File | Purpose | Dependencies |
|---|---|---|
| `test/UpdateTodoPage.test.jsx` | Todo form unit tests | Vitest, Testing Library, jsdom |
| `e2e/todo-validation.spec.js` | Browser validation E2E with mocked API routes | Playwright |
| `test-results/.last-run.json` | Local Playwright last-run metadata | Playwright |
| `package.json` | Scripts and dependencies | npm |
| `package-lock.json` | Reproducible dependency resolution | npm |
| `vite.config.js` | Vite/React build configuration | Vite, React plugin |
| `vitest.config.js` | Vitest jsdom and test glob configuration | Vite config, Vitest |
| `playwright.config.js` | Playwright browser, server, and test directory | Playwright |

## Root project documentation

| File | Purpose |
|---|---|
| `README.md` | Primary user and framework entry point |
| `CHANGELOG.md` | Keep-a-Changelog-style project history |
