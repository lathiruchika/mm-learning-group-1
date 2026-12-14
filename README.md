# Agentic SDLC Todo App

This repository contains a React Todo application and a reusable, story-based
agentic SDLC framework for GitHub Copilot in VS Code.

The framework takes a user story from requirements through architecture,
design review, implementation planning, implementation, review, verification,
and pull-request preparation.

## Framework documentation

Use the central framework guide for implementation facts and maintenance rules:

- [Framework documentation entry point](docs/_framework/README.md)
- [Architecture](docs/_framework/architecture.md)
- [Agent contracts and handoffs](docs/_framework/agents.md)
- [End-to-end lifecycle](docs/_framework/lifecycle.md)
- [Configuration and state](docs/_framework/configuration.md)
- [Repository file inventory](docs/_framework/inventory.md)
- [Self-maintenance procedure](docs/_framework/maintenance.md)
- [Central integration architecture](docs/integrations-architecture.md)

## Technology

- React 18 + Vite
- React Router
- Axios
- Formik
- Moment
- Bootstrap
- Vitest + Testing Library
- Playwright
- GitHub Copilot custom agents, prompts, instructions, skills, and hooks
- Jira Atlassian MCP
- GitHub Actions

The Todo API is expected at `http://localhost:8080`. The Spring Boot backend
is not in this repository.

## Prerequisites

- Node.js 22.12 or later within a supported LTS release (22.x or 24.x)
- npm
- Git
- VS Code with GitHub Copilot
- `pipx` and a Jira PAT for Jira MCP (optional, only for Jira-backed stories)
- `gh` for pull-request creation (optional, only for Step 8)

## Run the Todo application

```powershell
npm install
npm run dev
```

Open `http://localhost:5173`.

The Playwright suite starts Vite automatically and mocks API responses. A real
Spring Boot API is required only for real backend integration verification.

## Run project checks

```powershell
npm run lint
npm test
npm run build
npm run test:e2e
npm audit
```

Do not run `npm audit fix` or `npm audit fix --force` without reviewing and
approving the dependency changes.

## Use the agentic SDLC

### 1. Open the workflow in VS Code

1. Open this repository in VS Code.
2. Trust the workspace.
3. Select **Copilot** in Chat.
4. Open Copilot Chat and select **SDLC Orchestrator**.

The orchestrator reads `docs/<STORY-ID>/state.json` and tells you the next step.

### 2. Start a new story

Run the prompt:

```text
/new-story
```

Provide a Jira URL, Confluence URL, Word/Markdown document, or pasted story
text. Step 1 determines the story ID and creates:

```text
docs/<STORY-ID>/
  requirements.md
  architecture.md
  design-review.md
  impl-plan.md
  implementation-log.md
  review.md
  verification.md
  pr-description.md
  state.json
```

The template used for the files is in `docs/_template/`.

### 3. Continue through the steps

Use the prompts:

```text
/sdlc-status EPMCDMETST-70633
/sdlc-next EPMCDMETST-70633
/sync-docs EPMCDMETST-70633
```

Or select the matching agent:

| Step | Agent |
|---|---|
| 1 | Github Requirements Analyst |
| 2 | Github Architecture Analyst |
| 3 | Github Design Review Analyst |
| 4 | Github Implementation Planner |
| 5 | Github Implementation Agent |
| 6 | Github Pre-PR Review Analyst |
| 7 | Github Verification Agent |
| 8 | Github PR Creation Agent |

Human approval is required before documents are approved, production code is
edited, changes are committed, or a pull request is opened.

## Terminal workflow

The complete workflow can also be operated from PowerShell.

### Create a story

```powershell
npm run -s sdlc -- new EPMCDMETST-12345 `
  --title "Add Todo form validation" `
  --link "https://jiraeu.epam.com/browse/EPMCDMETST-12345"
```

Story IDs must match `^[A-Z][A-Z0-9]+-[0-9]+$`.

### Check story status

```powershell
npm run -s sdlc -- status
npm run -s sdlc -- status EPMCDMETST-70633
npm run -s sdlc -- next EPMCDMETST-70633
```

### Check a step gate

```powershell
npm run -s sdlc -- check EPMCDMETST-70633 implementation
```

The gate fails while any required input is missing, unapproved, or stale.

### Change workflow status

```powershell
npm run -s sdlc -- set EPMCDMETST-70633 implementation in_progress
npm run -s sdlc -- set EPMCDMETST-70633 implementation draft
npm run -s sdlc -- set EPMCDMETST-70633 implementation blocked --note "Spring Boot API unavailable"
npm run -s sdlc -- set EPMCDMETST-70633 implementation failed --note "npm run lint failed"
```

Use `not_started`, `in_progress`, `draft`, `blocked`, or `failed` with `set`.

### Record a note

```powershell
npm run -s sdlc -- note EPMCDMETST-70633 verification "Mocked E2E tests passed"
```

### Approve or reopen a step

```powershell
npm run -s sdlc -- approve EPMCDMETST-70633 impl-plan --by "Ruchika Lathi"
npm run -s sdlc -- reopen EPMCDMETST-70633 impl-plan --by "Ruchika Lathi"
```

Approval records the approver, document hash, input hashes, and code hash.
Changing an approved document, its inputs, or tracked code makes downstream
approvals stale.

Do not edit `docs/<STORY-ID>/state.json` manually. Use the CLI.

### Detect and validate drift

```powershell
npm run -s sdlc -- drift EPMCDMETST-70633
npm run -s sdlc -- validate --strict
```

Standardized agent contracts are registered in
`.github/sdlc.config.json`. Inspect them and their health metadata with:

```powershell
npm run -s sdlc -- agents
npm run -s sdlc -- agents --json
npm run -s sdlc -- agent-health sdlc.implementation
```

Each agent is self-contained: contract metadata and VS Code discovery fields
live together in `.github/agents/*.agent.md`. Use
`docs/_template/agent-contract.md` for new agents.

Use `/sync-docs` or the `documentation-sync` skill to resolve approved-document
drift.

### Framework tests

```powershell
npm run test:sdlc
```

These tests cover the CLI, approval state, stale approvals, secret detection,
destructive-command blocking, edit scopes, and commit-trailer enforcement.

List every CLI command:

```powershell
npm run -s sdlc -- help
```

## Story example

This repository contains story `EPMCDMETST-70633`. Its documents are in
`docs/EPMCDMETST-70633/`.

Check it from the terminal:

```powershell
npm run -s sdlc -- status EPMCDMETST-70633
```

For this story, the next step is Step 8. In VS Code:

```text
Create the pull request for EPMCDMETST-70633
```

The PR agent will draft `pr-description.md`, wait for approval, and only then
create a branch and pull request.

## Jira MCP setup

The Jira configuration is in `.vscode/mcp.json`.

It uses:

- Jira URL: `https://jiraeu.epam.com`
- Package: `mcp-atlassian==0.24.10`
- Runner: `pipx`

VS Code asks for the Jira PAT on first use. The PAT is a password input and
must not be written into source files or committed.

## Central Jira, Confluence, GitHub, and Playwright integrations

The framework uses one central registry:

- Integration metadata: `.github/sdlc.config.json` → `integrations`
- MCP registration: `.vscode/mcp.json` → `servers`
- Shared policy: `.github/instructions/integrations.instructions.md`
- Reusable routing skill: `.github/skills/sdlc-integrations/SKILL.md`
- Architecture: [docs/integrations-architecture.md](docs/integrations-architecture.md)

List the registered integrations:

```powershell
npm run -s sdlc -- integrations
```

Jira and Confluence use the shared `jira` MCP server. GitHub uses the
`github` MCP server with `gh` as the fallback. Playwright uses the `playwright`
MCP server with `npm run test:e2e` as the repeatable fallback.

External sources are referenced in state and story documents using:

```powershell
npm run -s sdlc -- record-source EPMCDMETST-70633 github `
  --url "https://github.com/lathiruchika/mm-learning-group-1/pull/123" `
  --ref "lathiruchika/mm-learning-group-1#123" `
  --step pr `
  --title "PR title"
```

The workflow stores URLs and IDs, not secret credentials or full Jira,
Confluence, or PR conversations.

## Hooks and governance

Repository hooks are in `.github/hooks/`. They provide:

- SDLC status at session start
- Destructive-command blocking
- Commit-trailer enforcement
- Secret-pattern rejection
- Protection of `state.json`
- Protection of approved story documents
- Per-agent write scopes

Internal hooks should not be bypassed or worked around. The normal error
policy is:

| Problem | Expected action |
|---|---|
| Gate failed | Finish or reapprove the missing/stale input |
| Input missing | Ask the user and mark the step blocked |
| Tool unavailable | Use its fallback or mark the step blocked |
| Check failed | Record the exact command and failure |
| External service unavailable | Keep the dependent task blocked |
| Hook denied | Explain the denial and ask the user |

Never pass a secret on the command line or print it in an agent response.

## CI

`.github/workflows/sdlc.yml` runs on pushes and pull requests:

- Agent, prompt, skill, hook, config, and story validation
- Documentation drift reporting
- SDLC framework tests
- ESLint
- Vitest
- Vite build
- `npm audit --audit-level=high`
- Playwright against mocked API routes
- gitleaks secret scanning

## Repository layout

```text
.github/
  agents/                 One custom agent per SDLC step
  hooks/                  Hook configuration
  instructions/           Shared workflow rules
  prompts/                Reusable slash prompts
  skills/                 Reusable agent skills
  workflows/              GitHub Actions CI
docs/
  <STORY-ID>/             Story-specific documents and state
  _template/              Blank story document templates
  _knowledge/             Reusable decisions and lessons
scripts/sdlc/
  sdlc.mjs                SDLC CLI
  lib.mjs                 State, hash, gate, and drift helpers
  hooks/                  Session and pre-tool guard scripts
  test/                   Framework tests
src/
  components/             React components
  components/api/         Axios API client
  components/security/    Authentication context
test/                     Vitest tests
e2e/                      Playwright tests
```

## Current known limitations

- The real Spring Boot API is not included; real backend verification is blocked.
- Playwright API checks are mocked frontend tests.
- `npm audit` reports dependency vulnerabilities. Dependency updates require
  explicit approval and focused validation.
- Jira MCP, GitHub Actions, VS Code handoffs, and VS Code hooks should be
  verified in the target VS Code/GitHub environment.
