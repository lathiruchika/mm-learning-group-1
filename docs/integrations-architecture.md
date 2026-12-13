# Central Integration Architecture

- **Status:** Implemented
- **Date:** 2026-12-13
- **Scope:** Jira, Confluence, GitHub, and Playwright

## Purpose

External systems must not be configured independently in every agent or skill.
This repository separates integration discovery, MCP/tool registration,
workflow authorization, evidence collection, and fallback behavior.

## Components

| Component | Responsibility |
|---|---|
| `.github/sdlc.config.json` | Canonical integration registry: provider, MCP server, purpose, auth, read/write mode, allowed SDLC steps, operations, and fallback |
| `.vscode/mcp.json` | Workspace MCP registration for Atlassian, GitHub, and Playwright |
| `.github/instructions/integrations.instructions.md` | Shared policy loaded by every chat and agent |
| `.github/skills/sdlc-integrations/SKILL.md` | Reusable integration routing and token-economy procedure |
| `scripts/sdlc/sdlc.mjs` | Lists integrations, records source evidence, validates MCP registration |
| Agent frontmatter | Least-privilege read/write tool access and step ownership |
| Hooks | Protect state and approved documents; block secrets and destructive operations |
| Prompts and orchestrator | Resolve the story and route integrations to the step that owns them |
| GitHub Actions | Use CLI/test fallbacks for repeatable validation without Jira credentials |

## Architecture

```mermaid
flowchart LR
  U[Human] --> O[SDLC Orchestrator]
  O --> R[Requirements Agent]
  O --> V[Verification Agent]
  O --> P[PR Agent]

  R --> I[Integration Skill]
  A[Architecture Agent] --> I
  V --> I
  P --> I

  I --> C[Central Registry: sdlc.config.json]
  C --> M[MCP Registration: mcp.json]

  M --> J[Atlassian MCP]
  M --> G[GitHub MCP]
  M --> PW[Playwright MCP]

  J -->|read| Jira[Jira]
  J -->|read| CF[Confluence]
  G -->|read/write after approval| GH[GitHub]
  PW -->|browser| UI[Todo App]

  R --> S[Story state and source evidence]
  V --> S
  P --> S
  S --> CLI[SDLC CLI]

  CLI --> H[Guard Hooks]
  CLI --> C2[CI and documentation validation]
```

## Data flow

1. The agent resolves a story ID and runs the SDLC gate.
2. It loads the central registry and integration instruction.
3. It checks that the integration and operation are allowed for the current step.
4. It uses the smallest MCP operation or browser flow required.
5. It records only a reference, URL, title, or command result in `state.json`.
6. It writes the derived result to the story document; it does not copy full
   external conversations or pages.
7. The SDLC CLI validates that referenced MCP servers exist and the workflow
   state remains internally consistent.

## Jira

- MCP server: `atlassian`
- Authentication: Jira PAT
- Permissions: read only
- Primary owner: Requirements agent
- Fallback: user-pasted issue Summary, Description, Acceptance Criteria,
  comments, and source URL
- Evidence command:

```powershell
npm run -s sdlc -- record-source <ID> jira --url "<issue URL>" --ref "<issue key>" --step requirements
```

## Confluence

- MCP server: `atlassian`
- Authentication: Confluence URL, username, and PAT
- Permissions: read only
- Primary owners: Requirements and Architecture agents
- Fallback: exported or pasted page content
- Evidence command:

```powershell
npm run -s sdlc -- record-source <ID> confluence --url "<page URL>" --ref "<page ID>" --step requirements
```

## GitHub

- MCP server: `github`
- Authentication: VS Code/GitHub MCP authentication or the active `gh` CLI
- Primary owners: Implementation, Review, Verification, and PR agents
- Read operations are allowed for repository and PR evidence.
- Branch, push, commit, issue update, and PR creation require explicit approval.
- Fallback: documented `gh` commands.
- Evidence command:

```powershell
npm run -s sdlc -- record-source <ID> github --url "<PR or issue URL>" --ref "<owner/repo#number>" --step pr
```

## Playwright

- MCP server: `playwright`
- Authentication: none
- Primary owners: Implementation and Verification agents
- Repeatable fallback: `npm run test:e2e`
- Browser API route mocks are always labeled mocked and never treated as real
  backend integration.

```powershell
npm run -s sdlc -- record-source <ID> playwright --ref "npm run test:e2e: 3 passed" --step verification
```

## Security

- PAT values remain VS Code password inputs or environment variables.
- MCP credentials are never stored in story documents or `state.json`.
- Jira and Confluence are read-only in agent instructions and MCP policy.
- GitHub write operations require the workflow gate and explicit human approval.
- Playwright must not enter external credentials or create external data.
- Hooks block secrets, direct state edits, force-pushes, hard resets, and
  commits without the Copilot co-author trailer.

## Token optimization

- Every agent references one shared skill and instruction instead of repeating
  integration rules.
- Story agents fetch only fields needed for their document.
- Jira/Confluence evidence stores references instead of full pages.
- GitHub evidence stores diffs, IDs, check status, and CI URLs.
- Playwright records exact test outcomes instead of snapshots or full logs.
- The orchestrator routes integration work to the owning step agent rather than
  loading all external data into itself.

## Failure handling

| Failure | Result |
|---|---|
| MCP server missing | Framework validation reports the exact missing server |
| Jira/Confluence unavailable | Requirements or Architecture step is blocked; source content is requested from the user |
| GitHub MCP unavailable | Step 8 uses `gh auth status` and `gh` CLI |
| Browser unavailable | Verification records the Playwright gap and no mock replaces a real backend |
| Real backend unavailable | Dependent task remains blocked; no mock is represented as real integration |

## Validation

```powershell
npm run -s sdlc -- integrations
npm run -s sdlc -- validate --strict
npm run test:sdlc
```
