# Configuration, State, and Schemas

## Central configuration

`.github/sdlc.config.json` is the framework's primary machine-readable
configuration. It contains:

- Project name, default branch, branch pattern, and changelog
- Story ID pattern, docs root, template directory, and knowledge directory
- Configured validation commands
- Integration providers and allowed operations
- Tracked code paths
- Ordered step definitions
- Drift probes
- Protected files, blocked commands, secret patterns, and commit trailer

The CLI loads this file on every invocation. Agents must use it rather than
hard-code paths or commands that differ from the repository.

## MCP registration

`.vscode/mcp.json` registers:

- `jira`: stdio `mcp-atlassian==0.24.10`, read-only, Jira PAT input
- `github`: hosted HTTP MCP
- `playwright`: stdio Playwright MCP

The Jira PAT is a password input and must not be committed.

## State schema

`docs/<STORY-ID>/state.json` is a story-managed JSON file, but only the CLI may
write it.

Top-level fields:

| Field | Purpose |
|---|---|
| `storyId` | Folder and story identifier |
| `title` | Story title or `Not Found` |
| `link` | Tracker URL |
| `createdAt` | ISO-8601 creation timestamp |
| `steps` | Per-step status, approver, hash, and notes |
| `pr` | PR URL, branch, and recording time |
| `sources` | Recorded external source references |
| `history` | Append-only audit actions |

Per-step fields include `status`, `approvedBy`, `approvedAt`, `docHash`,
`inputHashes`, `codeHash`, and `notes`.

Status values are `not_started`, `in_progress`, `draft`, `approved`, `blocked`,
and `failed`. `stale` is computed from hashes and is not a stored base status.

## Document templates

`docs/_template/` defines story document formats. The CLI copies all files
except `README.md` when creating a story. It validates required `##` headings
and the status line for active story documents.

| Template | Owns |
|---|---|
| `requirements.md` | Functional, non-functional, acceptance, traceability |
| `architecture.md` | Components, decisions, data flow, diagrams |
| `design-review.md` | Risks, dispositions, agreed decisions |
| `impl-plan.md` | Tasks, dependencies, validation, blockers |
| `implementation-log.md` | Task status, files, commands, results |
| `review.md` | Findings and implementation checklist |
| `verification.md` | Evidence, failures, blockers, overall status |
| `pr-description.md` | PR summary, changes, tests, limitations, checklist |

## Implementation plans

Implementation plans use stable `IP-<n>` IDs. They must identify deliverable,
dependencies, files/components, completion criteria, priority, and blocked
prerequisites. Acceptance and architecture IDs remain separate traceability
keys.

## Execution history

The state `history` array records created, status, note, approved, reopened,
source, and PR actions with timestamps and approver/note data when available.
The CLI is append-oriented for history, while step status and hashes are
updated in place.

## Command and hook configuration

Prompts invoke agents or the orchestrator. Hook JSON invokes scripts:

- Session start: `scripts/sdlc/hooks/session-context.mjs`
- Pre-tool: `scripts/sdlc/hooks/guard.mjs`

Hook configuration includes the CLI guard and timeout. The guard also reads
governance values from `sdlc.config.json`, so blocked commands and secret
patterns are centralized.
