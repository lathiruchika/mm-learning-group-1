# Framework Architecture

## System context

The repository contains two coupled but separate products:

1. A React/Vite Todo application that calls an external Spring Boot REST API.
2. A VS Code/GitHub Copilot Agentic SDLC framework that creates, gates,
   verifies, and prepares story delivery.

The framework does not implement a backend or replace the approval process
with a server-side service. It uses files, CLI commands, agent frontmatter,
instructions, MCP tools, and repository hooks.

## Component diagram

```mermaid
flowchart TB
  Human[Human approver]
  Chat[VS Code Copilot Chat]
  Orchestrator[SDLC Orchestrator]
  Agents[Eight step agents]
  Prompts[Slash prompts]
  Instructions[Shared instructions]
  Skills[Reusable skills]
  Config[.github/sdlc.config.json]
  MCP[.vscode/mcp.json and MCP servers]
  CLI[SDLC CLI]
  Lib[SDLC library]
  Hooks[Pre-tool and session hooks]
  Docs[Story docs and templates]
  State[Story state.json]
  App[React Todo app]
  Tests[Vitest, Playwright, Node tests]
  CI[GitHub Actions]

  Human --> Chat
  Chat --> Orchestrator
  Chat --> Prompts
  Orchestrator --> Agents
  Agents --> Instructions
  Agents --> Skills
  Agents --> MCP
  Agents --> Docs
  Agents --> Hooks
  Config --> Orchestrator
  Config --> CLI
  Config --> Agents
  MCP --> External[Jira, Confluence, GitHub, Playwright]
  CLI --> Lib
  Lib --> Docs
  Lib --> State
  Hooks --> CLI
  Docs --> Tests
  App --> Tests
  Tests --> CI
```

## Agent hierarchy

```mermaid
flowchart TD
  O[SDLC Orchestrator]
  O --> S1[1 Requirements Analyst]
  O --> S2[2 Architecture Analyst]
  O --> S3[3 Design Review Analyst]
  O --> S4[4 Implementation Planner]
  O --> S5[5 Implementation Agent]
  O --> S6[6 Pre-PR Review Analyst]
  O --> S7[7 Verification Agent]
  O --> S8[8 PR Creation Agent]
  S1 --> S2
  S2 --> S3
  S3 --> S4
  S4 --> S5
  S5 --> S6
  S6 --> S7
  S7 --> S8
```

The orchestrator is read-only by policy and does not create documents or edit
code. Step handoffs are explicit UI links; sending prompts is configured but
the handoff does not bypass human approval or CLI gates.

## Execution flow

```mermaid
sequenceDiagram
  actor Human
  participant Agent
  participant Gate as SDLC CLI gate
  participant Doc as Story document
  participant State as state.json
  participant Hook as Pre-tool hook

  Human->>Agent: Select story/step
  Agent->>Gate: check <story> <step>
  Gate-->>Agent: ready or blockers
  Agent->>Doc: draft update
  Agent->>Hook: write/check
  Hook-->>Agent: allow or deny
  Agent-->>Human: show draft
  Human->>Agent: explicit approval
  Agent->>Gate: approve --by <name>
  Gate->>Doc: set Status Approved
  Gate->>State: hashes, approver, history
```

## Core components

### Orchestrator

The orchestrator separates coordination into planning, scheduling, execution,
and result consolidation modules:

- `scripts/sdlc/planning.mjs` understands requests, infers capability needs,
  decomposes work, and establishes task dependencies.
- `scripts/sdlc/scheduler.mjs` discovers and ranks agents by contract
  capabilities, validates permissions, and creates deterministic topological
  waves.
- `scripts/sdlc/execution.mjs` runs sequential or parallel waves through an
  injected executor, validates responses, retries failures when configured,
  and consolidates outcomes.
- `scripts/sdlc/orchestrator.mjs` coordinates those responsibilities and
  registers/discovers contract-backed agents without hardcoded agent names.

The orchestrator reads status and the next step, explains stale/blocked state,
and offers a handoff. It cannot edit files or change state.

### Central observability

`scripts/sdlc/observability.mjs` provides a dependency-free monitoring layer
for workflow and agent execution. The orchestrator creates one trace per
schedule and a child span per agent task. Spans and structured logs are written
as JSON Lines under `.sdlc/observability/`; no credentials or raw secrets are
required or persisted by this layer.

Execution records aggregate workflow, task, agent, failure, duration, retry,
token, model, tool-call, cost, and evaluation fields. Executors may return
optional telemetry in `observability`, `telemetry`, or `metrics`, including
`usage`, `model`, `toolCalls`, `costUsd`, `outputQuality`, and an
`evaluation` object for accuracy, reliability, and task completion.

`npm run -s sdlc -- observability report [--json] [--workflow id] [--version version]`
creates text or JSON reports for completion, reliability, duration, consumption,
cost, quality, workflows, models, and framework-version comparisons.
`observability traces` and `observability logs` expose the raw distributed
trace and structured-log records.

### Step agents

Each agent owns one document and a narrow write scope enforced by frontmatter
and the pre-tool guard. Agents execute gates, draft documents, ask for approval,
and invoke validation commands.

### Standardized agent contract

Every orchestrator or step agent embeds a unique ID, name, description,
capabilities, JSON input/output schemas, configuration, lifecycle, execution
method, error strategy, and health probe in its Markdown frontmatter. Markdown
agent implementations retain their business prompts and write scopes and are
discovered directly by `loadEmbeddedAgentContracts`.

No JavaScript base implementation or central agent registry is required.
Adding a new agent requires its own Markdown file based on
`docs/_template/agent-contract.md`; existing implementations do not need to
change.

### SDLC CLI and library

`scripts/sdlc/sdlc.mjs` parses commands and maintains state. `lib.mjs` loads the
configuration, computes hashes, evaluates staleness, locates documents, and
tracks effective step status.

### State

`state.json` is a machine-readable audit record containing title/link, step
status, approver data, hashes, source evidence, PR data, notes, and history.
The CLI is the only supported writer.

### Shared memory and context

The framework provides a JSON-backed, file-scoped memory store at
`.sdlc/memory/`. Memory is partitioned by seven scopes: `user`, `project`,
`workflow`, `task`, `agent`, `historical`, and `knowledge`. Namespace keys
separate repositories, stories, tasks, and agent identities, preventing a
context query in one namespace from returning records from another.

Records contain a stable key, concise summary, structured content, tags,
source, metadata, creation/update timestamps, expiration, and a monotonic
version. Updates retain prior versions. Retrieval ranks and limits matching
records instead of returning conversation history. Context bundles contain
only summaries for user, project, workflow, task, agent, historical, and
knowledge scopes. Historical execution records default to 30-day expiration;
other scopes support explicit TTLs, and `memory prune` removes expired data.

The orchestrator passes a summarized context bundle to executors and records
execution outcomes as historical summaries. Raw agent responses are not stored
as conversation-history dumps. Shared knowledge documents under
`docs/_knowledge/` are read as a knowledge source and remain subject to
repository governance.

### Agent communication and tool authorization

`scripts/sdlc/communication.mjs` provides the framework-independent
communication boundary. Agent requests and responses use a versioned envelope
containing workflow ID, task ID, correlation ID, source and target agents,
capability, execution status, context, payload, and structured errors.
`AgentCommunicationLayer` also discovers tools from the central integration
registry and MCP registration, and blocks direct tool use that is not allowed
by the target agent contract, workflow step, MCP registration, or human
approval policy.

### Hooks

Session context injects the current story status. Pre-tool guards block
destructive commands, secrets, commits without the configured trailer,
`state.json` edits, edits to approved documents, and writes outside an agent
scope.

### MCP integrations

MCP servers are registered in `.vscode/mcp.json` and authorized for each step
by `.github/sdlc.config.json`. Jira/Confluence are read-only; GitHub and
Playwright operations follow their step-specific approval and fallback rules.

## Todo application architecture

The browser entry is `src/main.jsx` → `src/App.jsx` →
`src/components/TodoApp.jsx`. The router, authentication context, and
authenticated route guard are in `TodoApp.jsx`; API calls are centralized in
`src/components/api/TodoApi.js`; auth state is provided by
`src/components/security/AuthProvider.jsx`. The repository's authentication is
demo-only, and no real Spring Boot backend is included.
