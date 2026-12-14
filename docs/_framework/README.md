# Agentic SDLC Framework Documentation

- **Status:** Implemented
- **Scope:** Repository workflow, agents, tools, MCP integrations, state, and
  maintenance
- **Source of truth:** `.github/sdlc.config.json`,
  `.github/instructions/`, `.github/agents/`, `scripts/sdlc/`,
  `docs/<STORY-ID>/`, and `.vscode/mcp.json`

## Purpose

This guide explains the repository's implemented Agentic SDLC without
repeating story-specific requirements or assuming that external services exist.
Use it when adding or changing framework behavior. Use the story documents
under `docs/EPMCDMETST-70633/` only for the completed example story.

## Implementation status

| Capability | Status | Evidence |
|---|---|---|
| Eight-step story workflow | Implemented | `.github/sdlc.config.json` and `.github/agents/` |
| SDLC Orchestrator | Implemented | `.github/agents/sdlc-orchestrator.agent.md` |
| CLI state, gates, approvals, staleness | Implemented | `scripts/sdlc/sdlc.mjs`, `scripts/sdlc/lib.mjs` |
| Session and pre-tool hooks | Implemented | `scripts/sdlc/hooks/`, `.github/hooks/sdlc-guardrails.json` |
| Jira, Confluence, GitHub, Playwright routing | Implemented as configuration/policy | `.github/sdlc.config.json`, `.vscode/mcp.json`, integration instructions |
| Automated documentation drift | Implemented | `npm run -s sdlc -- drift` |
| Framework validation | Implemented | `npm run -s sdlc -- validate` |
| Observability, tracing, evaluation, and reports | Implemented | `npm run -s sdlc -- observability report --json` |
| Real Spring Boot backend | **Not Found / outside repository** | API is documented at `localhost:8080`; no backend source is present |
| Human approval UI | Implemented by chat approval plus CLI | Agents do not approve themselves |

## Documentation map

| Document | Covers |
|---|---|
| [architecture.md](architecture.md) | Runtime components, hierarchy, data flow, Mermaid diagrams |
| [agents.md](agents.md) | Every agent's responsibility, inputs, outputs, tools, handoffs, and failures |
| [lifecycle.md](lifecycle.md) | End-to-end execution, approvals, checkpoints, retries, completion |
| [configuration.md](configuration.md) | Config files, schemas, state, templates, history, implementation plans |
| [inventory.md](inventory.md) | Every tracked file, purpose, dependencies, and usage |
| [maintenance.md](maintenance.md) | Drift detection, targeted updates, change history, and validation |
| [../integrations-architecture.md](../integrations-architecture.md) | Integration-specific architecture and failure behavior |

## Quick start

```powershell
npm run -s sdlc -- status
npm run -s sdlc -- validate
npm run test:sdlc
```

Start a story with `/new-story` or the CLI. Never edit
`docs/<STORY-ID>/state.json` directly; use the CLI.
