---
name: sdlc-integrations
description: "Central routing and evidence policy for Jira, Confluence, GitHub, and Playwright MCP/tools across the agentic SDLC."
---

# SDLC Integrations

Use this skill before reading Jira or Confluence, operating GitHub, or using
Playwright. It prevents agents from reimplementing integration routing and
credential rules.

## Read the registry

Read `.github/sdlc.config.json` → `integrations` and
`.vscode/mcp.json` → `servers`. Confirm the requested operation is allowed for
the current step.

## Jira

Use the `atlassian` MCP server to fetch only:

- issue key, summary, description
- acceptance criteria or linked requirements
- relevant status/comments needed to resolve ambiguity

Use `npm run -s sdlc -- record-source <ID> jira --url <issue URL> --ref <key> --step requirements`.

Fallback: ask the user to paste the same fields. Mark the step blocked if the
source is not available and do not infer missing acceptance criteria.

## Confluence

Use the `atlassian` MCP server to fetch only the named page and necessary child
pages or links. Do not import an entire space.

Use `npm run -s sdlc -- record-source <ID> confluence --url <page URL> --ref <page ID> --step requirements`.

Fallback: ask the user to paste or export the relevant page.

## GitHub

Prefer the `github` MCP server for read operations and PR inspection. Use the
`gh` CLI when MCP is unavailable or for the approved PR workflow.

Allowed evidence:

- repository/branch/diff/commit
- issue or PR metadata
- workflow/check status
- PR URL and CI URL

Record an issue or PR only with `record-source`. PR creation is Step 8 and
requires explicit approval.

## Playwright

Prefer Playwright MCP for interactive browser diagnosis and Playwright CLI for
repeatable suites. Use the smallest page/test flow needed.

For this repository:

```text
npm run test:e2e
npm run dev
npm run build
```

Label `page.route` API mocks as mocked. Never claim real backend integration
from browser mocks.

Record evidence with:

`npm run -s sdlc -- record-source <ID> playwright --ref "<command>: <pass/fail>" --step verification`.
