---
description: "Central integration policy for Jira, Confluence, GitHub, and Playwright MCP/tool access in every SDLC agent."
applyTo: "**"
---

# Central Integrations

`.github/sdlc.config.json` is the integration registry. `.vscode/mcp.json`
registers the MCP servers. Agents must read these files instead of duplicating
integration names, credentials, URLs, tool names, or fallback behavior.

## Selection policy

| Integration | Use for | MCP server | Allowed SDLC steps |
|---|---|---|---|
| Jira | Issue summary, description, comments, fields, acceptance criteria | `jira` | requirements |
| Confluence | Page content and linked requirements | `jira` | requirements, architecture |
| GitHub | Repository, issues, PRs, commits, checks, workflows | `github` | implementation, review, verification, pr |
| Playwright | Browser navigation and interaction | `playwright` | implementation, verification |

Use the MCP integration when it is available. If it is unavailable or
unreachable, mark the dependent work `blocked`, record the exact reason, and
use the integration's fallback:

- Jira: ask the user to paste the Summary, Description, Acceptance Criteria,
  and relevant comments; for Epic sources, also ask the user to paste every
  direct child subtask/issue's key, summary, description, status, comments,
  and acceptance criteria; never fabricate Jira content or subtask coverage.
- Confluence: ask the user to export or paste the relevant page.
- GitHub: use `gh` CLI for repository, check, issue, and PR operations.
- Playwright: use `npm run test:e2e`; label browser API-route mocks as mocked.

## Evidence and token economy

- Record external evidence once with
  `npm run -s sdlc -- record-source <ID> <integration> --url <URL> --ref <id> --step <step> --title "<title>"`.
- In documents, cite one URL/reference per source rather than copying complete
  Jira or Confluence pages.
- Fetch only the issue/page fields required for the step. Do not copy
  attachments, conversations, or unrelated pages into context.
- GitHub evidence should use current diffs, commit/PR IDs, check runs, and CI
  URLs rather than full repository dumps.
- Playwright evidence should contain the exact command, test name, pass/fail
  count, and whether API responses were mocked.

## Governance

- Jira and Confluence are read-only in this workflow.
- GitHub read operations are allowed across permitted steps. PR creation,
  branch creation, pushes, and commits require explicit human approval.
- Playwright browser actions must stay inside the approved browser flow.
  Do not enter credentials, create external data, or download secrets.
- Never place Jira, Confluence, GitHub, or browser credentials in a document,
  command, state file, commit, or agent output.
- MCP outages are tool-unavailable errors, not a reason to invent evidence.

## Epic/subtask coverage for Jira requirements

- The Github Requirements Analyst must treat direct child discovery as mandatory
  only after Jira issue type evidence confirms the source is an Epic.
- Use the Jira read-only `issue.search` and `issue.get` operations to retrieve
  direct child subtasks/issues. Fetch each subtask's key, summary, description,
  status, comments, and acceptance criteria as available.
- A subtask query failure or unavailable Jira MCP is a requirements blocker.
  Record the exact reason and request all missing subtask fields from the user.
- Every direct child must be listed in the requirements subtask coverage
  matrix and mapped to at least one `FR<n>` and/or `AC<n>`. Unmapped or
  evidence-incomplete subtasks remain `**Not Found**`/blocked; do not infer
  coverage or approve the requirements document while incomplete.
