# End-to-End SDLC Lifecycle

## Workflow

```mermaid
stateDiagram-v2
  [*] --> NotStarted
  NotStarted --> InProgress: set ... in_progress
  InProgress --> Draft: set ... draft
  Draft --> Approved: approve --by
  InProgress --> Blocked: set ... blocked
  InProgress --> Failed: set ... failed
  Blocked --> InProgress: unblock and resume
  Failed --> InProgress: fix and retry
  Approved --> Draft: reopen --by
  Draft --> Approved: approve --by
  Approved --> Stale: document/input/code changed
  Stale --> InProgress: reopen and reapprove
  Approved --> Complete: all eight steps approved
  Complete --> [*]
```

## Execution steps

1. **Resolve or create the story**
   - Use the requested ID or `/sdlc-status`.
   - Step 1 uses `npm run -s sdlc -- new`.
   - Only an existing story folder and matching `state.json` are discovered.

2. **Check the gate**
   - Every step except requirements must have approved, current inputs.
   - `check` fails if an input is missing, not approved, or stale.

3. **Set work in progress**
   - Use `set <ID> <step> in_progress`.
   - The agent reads shared knowledge and only its owned inputs.

4. **Draft**
   - The agent fills the template exactly and sets draft status.
   - `<STORY-ID>` and `<Story Title>` placeholders must be removed or marked
     `**Not Found**` where the CLI permits.

5. **Human review**
   - The agent shows the draft and waits for explicit approval.
   - The approval name is required for the CLI.

6. **Approval checkpoint**
   - `approve` verifies the gate and document placeholders.
   - It updates the document status to Approved.
   - It records document hash, input hashes, code hash for tracked steps,
     approver, timestamp, and history.

7. **Handoff**
   - The orchestrator or next-step handoff moves to the next agent.
   - No agent can assume that a user said "approved" if it was not recorded by
     the CLI.

## Staleness and checkpoints

A step becomes stale, not merely changed, when:

- Its document hash differs after approval.
- An input document differs from the hash recorded at approval.
- An input step becomes stale or not approved.
- A tracked code path changes after an implementation-level approval.

Reopening an approved step returns it to draft and marks downstream approved
steps stale. Reapproval must occur in order.

## Failures and retries

| Category | Recording | Retry or recovery |
|---|---|---|
| Gate failure | No state change; agent reports blockers | Approve or reopen the missing/stale input |
| Missing source | `blocked` with note | Paste/export source or restore MCP |
| External dependency unavailable | `blocked` with exact reason | Restore service and set in_progress |
| Check failure | `failed` with command/outcome | Fix within scope and rerun |
| Guard denial | Denied tool call; state unchanged | Explain denial and ask for user action |
| MCP unavailable | Blocked in the owning step | Use documented fallback or ask for pasted evidence |
| Human approval rejected | Stay in draft/in_progress | Revise and show again |

## Agent lifecycle contract

In addition to story workflow states, each self-contained agent declares the
agent lifecycle `created → initialized → ready → executing → completed` or
`executing → error`, with `stopped` as an explicit terminal action.

The lifecycle is metadata in the agent frontmatter, not a JavaScript base-class
requirement. The CLI validates the declaration and reports health:

- `healthy`: initialized, ready, or completed
- `degraded`: executing or stopped
- `unhealthy`: execution error or missing contract

Story lifecycle failures and agent execution failures are separate: story
failures are recorded through the SDLC CLI, while agent execution failures are
represented by the standardized error result or thrown contract error.

## Completion

Completion means all eight effective step statuses are approved. The status
output prints the PR URL if recorded. Completion does not mean:

- The real Spring Boot backend was tested.
- A mocked Playwright result is real integration.
- All dependency audit findings are fixed.
- GitHub/CI environment behavior was exercised if not available.

Those items remain Known Limitations or blocked verification evidence.

## Example repository state

Story `EPMCDMETST-70633` is complete in `state.json`. It demonstrates a
Partially Verified implementation: Vitest, lint, build, mocked Playwright, and
SDLC tests passed where evidence was captured, while real-backend validation
remains blocked. The review and verification documents retain those limitations.
