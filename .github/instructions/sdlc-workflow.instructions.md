---
description: "Shared conventions for the story-based agentic SDLC workflow: per-story docs folder, story ID resolution, document set, approval gates, and Not Found rules."
applyTo: "docs/**"
---

# Story-Based SDLC Workflow

Every SDLC agent in `.github/agents/` follows these conventions. Agent files
contain only step-specific behavior; story-specific facts live in the story's
own documents.

## Story folder

All documents for a user story live in `docs/<STORY-ID>/`, where `<STORY-ID>`
is the tracker key (e.g. `EPMCDMETST-70633`). Skeletons for new stories are in
`docs/_template/`. Files outside story folders (e.g. `docs/capstone.md`) are
not story documents.

| Step | Agent | Document | Status values |
|---|---|---|---|
| 1 Requirements | GithubRequirements Analyst | `requirements.md` | Draft, Approved |
| 2 Architecture | Github Architecture Analyst | `architecture.md` | Draft, Approved |
| 3 Design review | Github Design Review Analyst | `design-review.md` | Draft, Approved |
| 4 Planning | Github Implementation Planner | `impl-plan.md` | Draft, Approved |
| 5 Implementation | Github Implementation Agent | none (reads `impl-plan.md`) | — |
| 6 Review | Github Pre-PR Review Analyst | `review.md` | Draft, Final |
| 7 Verify | Github Verification Agent | `verification.md` | Draft, Final |
| 8 PR | Github PR Creation Agent | `pr-description.md` | Draft, Submitted |

## Resolving the story

1. Use the story ID from the user's request when given.
2. Otherwise list folders under `docs/` (excluding `_template`). If exactly one
   exists, propose it; if several exist, ask the user which one. Never guess
   between stories.
3. Confirm `docs/<STORY-ID>/` exists. Only Step 1 may create it, by copying
   `docs/_template/`.
4. Read and write only that story's folder. Never edit another story's
   documents.

## Rules for every step

- Each step requires its predecessors' documents in the same story folder to
  be marked `Approved`; if not, stop and ask the user to finish that step.
- Story-specific facts (task IDs, blocked tasks, external services, test
  commands) come from the story's documents, never from agent files.
- Reference documents with repository-relative paths including the story
  folder, e.g. `docs/EPMCDMETST-70633/requirements.md`.
- Mark anything unknown or not applicable as `**Not Found**`; never invent it.
- Show drafts to the user and wait for explicit approval before saving final
  content, editing production code, committing, pushing, or opening a PR.
- Commit only when the user asks, staging only the story's approved files, with
  message scope `<type>(<STORY-ID>): ...` and the trailer
  `Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>`.
- Never include secrets or sensitive values in any document.
