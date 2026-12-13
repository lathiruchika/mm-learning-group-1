---
name: documentation-sync
description: "Detect and resolve drift between SDLC story documents, README, copilot-instructions, and the actual repository (paths, commands, dependencies, Not Found claims), reopening approved documents only with user approval."
---

# Documentation Sync

Keeps documentation truthful as the code changes. This is the capstone's
"Automated Documentation Sync" capability, used by Steps 3 and 7 and by the
`/sync-docs` prompt.

## When to use

- Before approving architecture, design review, or verification.
- After implementation changes commands, dependencies, file paths, or behavior.
- When `npm run -s sdlc -- status` shows a stale approval or a drift note.

## Procedure

1. **Collect evidence (read-only).**
   - `npm run -s sdlc -- drift [STORY-ID]` — missing referenced paths, unknown
     `npm run` scripts, and **Not Found** claims contradicted by the repository
     (probes in `.github/sdlc.config.json` → `drift.notFoundProbes`).
   - `npm run -s sdlc -- validate` — template sections, status consistency,
     stale approvals, and framework configuration.
   - Compare `README.md` and `.github/copilot-instructions.md` with
     `package.json` scripts, dependencies, and the source layout.
2. **Report** a table: file:line, current statement, repository evidence,
   proposed text, and whether the file is an approved story document.
3. **Fix unapproved files** (README, instructions, draft story docs) only after
   the user approves the proposed text.
4. **Approved story documents** need the owning step:
   - Ask the user to agree to the change.
   - `npm run -s sdlc -- reopen <ID> <step> --by "<name>" --note "doc sync: <reason>"`.
   - Apply the agreed edit, show it, then
     `npm run -s sdlc -- approve <ID> <step> --by "<name>"`.
   - Re-approve downstream steps that became stale, in step order, each with
     user approval; `npm run -s sdlc -- status <ID>` lists them.
5. **Unresolved items:** `npm run -s sdlc -- note <ID> <step> "<drift>"` so they
   appear in status and in the PR's Known Limitations.

## Rules

- Never change what a requirement means during a sync; only correct facts about
  the repository. Requirement changes go through Step 1.
- Never mark something verified that was not exercised; keep **Not Found** when
  evidence is genuinely absent.
- Never include secrets in reports or edits.
