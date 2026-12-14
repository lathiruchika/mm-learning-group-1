# Agent Contracts and Handoffs

All agents follow `.github/instructions/sdlc-workflow.instructions.md`. Inputs
and gates are controlled by `.github/sdlc.config.json`. "Sub-agent" delegation
is a Copilot execution mechanism; it does not create a second workflow.

## Standardized embedded agent contract

The contract for every agent is embedded in `.github/agents/*.agent.md`
frontmatter. The contract has:

1. **Unique agent ID** (`id`) and stable display `name`
2. **Description** and business capabilities
3. **Input and output JSON schemas**
4. **Configuration**, including write scope and human approval requirements
5. **Lifecycle**, including initialization, execution, completion, error, and stop states
6. **Execution method** and agent entrypoint
7. **Error handling** strategy and fallback
8. **Health status** and a validation probe

The reusable template is [agent-contract.md](../_template/agent-contract.md).
Copy it to a new `.github/agents/<name>.agent.md` file and replace the template
values. No JavaScript implementation, `.github/sdlc.config.json` entry, or
existing agent change is required.

`.github/agents/*.agent.md` files remain responsible for their individual
business prompts and handoffs. Reusable framework behavior is implemented in
`scripts/sdlc/agent-contract.mjs`:

- `loadEmbeddedAgentContracts` discovers contract frontmatter.
- `validateEmbeddedAgentContracts` detects missing fields and duplicate IDs/names.
- `getEmbeddedAgentHealth` resolves health metadata by ID or name.

To add a new agent, copy `docs/_template/agent-contract.md` into one
`.github/agents/<name>.agent.md` implementation. Existing agents and their
business logic do not need modification. `npm run -s sdlc -- validate`,
`agents [--json]`, and `agent-health [ID or name]` provide inventory and
health views.

## Orchestrator

- **File:** `.github/agents/sdlc-orchestrator.agent.md`
- **Purpose:** Report status and coordinate dynamically registered agents.
- **Inputs:** Story ID or no ID; `state.json`; CLI status/next/drift.
- **Outputs:** Status summary, execution plan, scheduled waves, and consolidated results.
- **Write scope:** None. It may run the configured read-only status commands.
- **Handoffs:** All eight step agents.
- **Failure:** If the story is missing or ambiguous, ask the user; never invent.

## Step 1 — Requirements Analyst

- **File:** `.github/agents/requirements.agent.md`
- **Purpose:** Gather and document approved requirements.
- **Inputs:** Jira/Confluence URL, local file, pasted story, or Epic context.
- **Output:** `docs/<STORY-ID>/requirements.md`.
- **Tools:** Read/search/edit/execute/web/Jira MCP.
- **Scope:** Only `requirements.md`; the agent is the only one that creates a
  story with the CLI.
- **Epic rule:** Jira Epic direct children must be identified and traced or
  marked `**Not Found**`; unavailable evidence blocks the step.
- **Handoff:** Architecture or Orchestrator.
- **Failure:** Missing source becomes blocked; no requirements are invented.

## Step 2 — Architecture Analyst

- **File:** `.github/agents/architecture.agent.md`
- **Purpose:** Convert approved requirements into an existing/proposed
  architecture document.
- **Input:** Approved requirements plus repository evidence.
- **Output:** `architecture.md` with component and data-flow Mermaid diagrams.
- **Tools:** Read/search/edit/execute/web/Jira MCP.
- **Scope:** `architecture.md` only.
- **Handoff:** Design Review or Orchestrator.
- **Failure:** Gate failure stops work; unknown design inputs are
  `**Not Found**`.

## Step 3 — Design Review Analyst

- **File:** `.github/agents/design-review.agent.md`
- **Purpose:** Review architecture against requirements and repository evidence.
- **Input:** Approved requirements and architecture.
- **Output:** `design-review.md`; architecture may change only with approval.
- **Tools:** Read/search/edit/execute.
- **Scope:** Design review and, only after explicit reopen/approval,
  architecture.
- **Handoff:** Implementation Planner or Orchestrator.
- **Failure:** Blockers and unsupported findings are reported, not silently
  accepted.

## Step 4 — Implementation Planner

- **File:** `.github/agents/implementation-planner.agent.md`
- **Purpose:** Create a dependency-ordered implementation plan.
- **Input:** Approved requirements, architecture, and design review.
- **Output:** `impl-plan.md` with stable task IDs, dependencies, validation,
  blocked tasks, and traceability.
- **Scope:** `impl-plan.md` only.
- **Handoff:** Implementation or Orchestrator.
- **Failure:** Missing commands or external dependencies become
  `**Not Found**` or blocked tasks.

## Step 5 — Implementation Agent

- **File:** `.github/agents/implementation.agent.md`
- **Purpose:** Implement one explicitly approved task at a time.
- **Input:** Approved plan and implementation log.
- **Output:** Source/test changes and `implementation-log.md`.
- **Scope:** `src/**`, `test/**`, `e2e/**`, and the implementation log.
- **Validation:** Cheapest relevant test, lint, and build; package changes
  require explicit approval.
- **Handoff:** Pre-PR Review or Orchestrator.
- **Failure:** Check failures set implementation to failed with the exact
  command/result; blocked external tasks are not replaced with repository mocks.

## Step 6 — Pre-PR Review Analyst

- **File:** `.github/agents/pre-pr-review.agent.md`
- **Purpose:** Perform read-only code review and dependency/evidence assessment.
- **Input:** Requirements, implementation log, plan, architecture, design review.
- **Output:** `review.md`.
- **Scope:** Review document only.
- **Checks:** Correctness, security, error handling, test coverage, clarity,
  DRY, and audit.
- **Handoff:** Verification or Implementation for fixes.
- **Failure:** Blocker/High findings remain visible; unresolved findings prevent
  an ordinary handoff from implying completion.

## Step 7 — Verification Agent

- **File:** `.github/agents/verification.agent.md`
- **Purpose:** Verify requirements and documentation with configured checks.
- **Input:** Steps 1–6 and reachable external dependencies.
- **Output:** `verification.md`.
- **Scope:** Verification document only.
- **Checks:** Unit tests, lint, build, mocked or real E2E as available,
  validate, drift, traceability.
- **Handoff:** PR agent or Implementation.
- **Failure:** Verification is Partially Verified or Blocked; mocked browser
  results are never presented as real integration.

## Step 8 — PR Creation Agent

- **File:** `.github/agents/pr-creation.agent.md`
- **Purpose:** Draft and, after approval, create branch/changelog/commit/PR.
- **Input:** Approved review and verification.
- **Output:** `pr-description.md`, changelog entry, approved commit/branch/PR,
  `state.pr`.
- **Scope:** PR document, changelog, and knowledge documents; no source changes.
- **Handoff:** Orchestrator/status.
- **Failure:** Unauthenticated GitHub, unresolved gates, or missing approval
  stops the PR and records a blocker as applicable.

## Shared tools and skills

The agents use VS Code tools declared in agent frontmatter:

| Tool family | Purpose |
|---|---|
| `read` / `search` | Inspect repository and story files |
| `edit` | Modify only the agent's owned scope |
| `execute` | Run CLI/checks and Git read operations |
| `web` | Requirements/architecture source access where declared |
| `jira/*` | Read Jira/Confluence |
| `github/*` | Read/write GitHub only for approved owner steps |
| `playwright/*` | Browser verification when used |
| `agent` | Orchestrator delegation/handoffs |

Skills are reusable procedures, not independent agents:

- `documentation-sync`: compare docs to code and apply only approved fixes.
- `sdlc-integrations`: enforce central integration routing and evidence rules.
