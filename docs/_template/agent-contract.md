# Agent Contract Template

Copy this frontmatter block into a new `.github/agents/<name>.agent.md` file.
Keep the contract inside the agent file; do not add it to `.github/sdlc.config.json`.

```yaml
---
description: "Describe the agent's purpose."
name: "Project Agent Name"
contract-id: "project.agent-name"
capabilities: ["capability.one", "capability.two"]
input-schema: {"type":"object","properties":{"storyId":{"type":"string"}},"required":["storyId"]}
output-schema: {"type":"object","properties":{"document":{"type":"string"},"status":{"type":"string"}},"required":["document","status"]}
configuration: {"kind":"step","step":"step-id","writeScope":["docs/*/owned-file.md"],"humanApprovalRequired":true}
lifecycle: {"initial":"created","states":["created","initialized","ready","executing","completed","error","stopped"]}
execution: {"method":"copilot-agent","entrypoint":"agent markdown"}
error-handling: {"strategy":"ask","fallback":"Stop and report the exact blocker"}
health-status: "healthy"
health-probe: "validate"
tools: [read, edit, search, execute]
handoffs: []
---
```

## Contract fields

| Field | Purpose |
|---|---|
| `contract-id` | Unique agent identity |
| `name` / `description` | VS Code discovery metadata |
| `capabilities` | JSON array of capability identifiers |
| `input-schema` / `output-schema` | Language-neutral JSON schemas |
| `configuration` | Write scope, kind, approval requirements, and project-specific options |
| `lifecycle` | Agent lifecycle states |
| `execution` | Execution method and entrypoint |
| `error-handling` | Failure strategy and fallback |
| `health-status` / `health-probe` | Static status and validation probe |

The Markdown body below the frontmatter remains responsible for business logic,
constraints, approach, tools, and handoffs.
