---
description: "Shared conventions for the story-based agentic SDLC workflow: story folders, state and approval gates via the sdlc CLI, error policy, knowledge base, and governance."
applyTo: "**"
---

# Story-Based SDLC Workflow

Every SDLC agent in `.github/agents/` follows these conventions. Agent files
contain only step-specific behavior. Project settings (commands, branch, story
ID pattern, step order) live in `.github/sdlc.config.json`; story facts live in
the story's own documents.

## Steps and documents

All documents for a story live in `docs/<STORY-ID>/`. Formats are defined only
by `docs/_template/` — follow the template's headings exactly.

| Step | Agent | Document | Inputs that must be approved |
|---|---|---|---|
| 1 `requirements` | Github Requirements Analyst | `requirements.md` | — |
| 2 `architecture` | Github Architecture Analyst | `architecture.md` | requirements |
| 3 `design-review` | Github Design Review Analyst | `design-review.md` | requirements, architecture |
| 4 `impl-plan` | Github Implementation Planner | `impl-plan.md` | requirements, architecture, design-review |
| 5 `implementation` | Github Implementation Agent | `implementation-log.md` | impl-plan |
| 6 `review` | Github Pre-PR Review Analyst | `review.md` | requirements, implementation |
| 7 `verification` | Github Verification Agent | `verification.md` | steps 1–6 |
| 8 `pr` | Github PR Creation Agent | `pr-description.md` | review, verification |

The **SDLC Orchestrator** agent reports status and routes to the right step.

## Standardized agent contract

Every custom agent in `.github/agents/` is self-contained. Its frontmatter
defines the contract, including unique ID, name, description, capabilities,
input/output schemas, configuration and write scope, lifecycle, execution
method, error strategy, fallback, and health probe.

The Markdown body retains the agent's individual business instructions and
handoffs. Project-specific agent discovery should follow `.github/agents/`,
not a separate agent registry.

- Resolve the contract through `npm run -s sdlc -- agents [--json]`.
- Report health through `npm run -s sdlc -- agent-health [ID or name]`.
- New agents must add both a contract entry and an agent Markdown file.
- Use `docs/_template/agent-contract.md` when creating a new agent.
- `npm run -s sdlc -- validate` rejects missing contract fields and duplicate
  IDs or names.

## State and gates (`npm run -s sdlc -- <command>`)

`docs/<STORY-ID>/state.json` is the source of truth for status and approvals.
Never edit it directly (a hook blocks this); use the CLI:

| When | Command |
|---|---|
| Resolve the story / see status | `status [ID]`, `next <ID>` |
| Before doing any step work (gate) | `check <ID> <step>` — stop if it fails |
| Start or save a draft | `set <ID> <step> in_progress` / `set <ID> <step> draft` |
| User explicitly approves the document | `approve <ID> <step> --by "<user name>"` |
| Change an approved document | get the user's agreement, then `reopen <ID> <step> --by "<name>"` |
| Record a blocker or failure | `set <ID> <step> blocked\|failed --note "<reason>"` |
| Record information | `note <ID> <step> <text>` |

`approve` records document, input, and code hashes. If an approved document,
one of its inputs, or (for steps 5–8) the code under `codePaths` changes
later, the approval becomes **stale** and downstream gates fail until it is
re-approved. `approve` also sets the document's `- **Status:**` line; never
edit that line by hand. Status values: `not_started`, `in_progress`, `draft`,
`approved`, `blocked`, `failed` (plus computed `stale`).

## Resolving the story

1. Use the story ID from the user's request when given.
2. Otherwise run `npm run -s sdlc -- status`. If exactly one story is not
   complete, propose it; if several are, ask the user. Never guess.
3. Only Step 1 creates a story, with `npm run -s sdlc -- new <ID> --title ...`.
4. Read and write only that story's folder and the files your step owns.

## Error policy

| Category | Example | Action | State |
|---|---|---|---|
| Gate failed | input not approved or stale | Stop; tell the user which step to finish or re-approve | unchanged |
| Input missing | story source unreadable, doc absent | Ask the user for it; never invent | `blocked` + note |
| Tool unavailable | MCP server, `gh`, browser missing | Use the documented fallback or ask; do not install silently | `blocked` + note |
| Check failed | lint, test, build, audit failure | Report exact command and output; fix only within approved scope | `failed` + note |
| External dependency | real backend unreachable | Keep the dependent task blocked; never substitute a mock result | `blocked` + note |
| Guard denial | hook denied a tool call | Do not work around it; explain and ask the user | unchanged |

Always report the command run, the outcome, and the recovery step. After the
cause is resolved, set the step back to `in_progress`.

## Knowledge and memory

- Read `docs/_knowledge/decisions.md` and `docs/_knowledge/lessons-learned.md`
  at the start of Steps 1–4; reuse prior decisions instead of re-deciding.
- The PR agent proposes new entries at the end of a story; append them only
  after the user approves. Never record secrets or personal data.

## Central integrations

- Read `.github/sdlc.config.json` → `integrations` and `.vscode/mcp.json` →
  `servers` before using Jira, Confluence, GitHub, or Playwright.
- Use the `jira` MCP server for Jira reads, the `github`
  MCP server or `gh` CLI for GitHub operations, and the `playwright` MCP
  server or `npm run test:e2e` for browser verification.
- Agents must use the `sdlc-integrations` skill rather than duplicating
  credential, fallback, or operation rules.
- Record reusable external evidence with
  `npm run -s sdlc -- record-source <ID> <integration> --url <URL> --ref <ref> --step <step>`.
  Store references, not complete copied pages or conversations.
- MCP outages and blocked external dependencies follow the Error policy:
  do not invent data or mock results as real integration evidence.

## Rules for every step

- Mark anything unknown or not applicable as `**Not Found**`; never invent it.
- Show drafts to the user and wait for explicit approval before approving a
  document, editing production code, committing, pushing, or opening a PR.
- Record the approver's name with `--by`; if the user does not give one, ask.
- Use commands from `.github/sdlc.config.json` (`commands`); do not hard-code
  alternatives. Do not install packages or tools without approval.
- Commit only when the user asks, staging only the story's approved files, with
  message `<type>(<STORY-ID>): ...` and the trailer
  `Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>`
  (a hook rejects `git commit -m` without it).
- Never include secrets or sensitive values in any file, command, or output.
- Hooks in `.github/hooks/` and agent frontmatter enforce these rules; they are
  a safety net, not a substitute for following them.
