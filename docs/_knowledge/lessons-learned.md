# Lessons Learned

Observations from completed or in-progress stories that should change how the
next story is run. Append entries only after user approval.

| ID | Date | Lesson | Action for future stories | Source |
|---|---|---|---|---|
| L-001 | 2026-12-13 | Test tooling (Vitest, Playwright) was added after the plan was approved, so the approved plan still says it is **Not Found**. | Run `npm run -s sdlc -- drift` before approving Steps 3, 4, and 7; reopen documents when tooling changes. | EPMCDMETST-70633 |
| L-002 | 2026-12-13 | Approvals were tracked only in chat, so approver names are **Not Found**. | Always approve with `npm run -s sdlc -- approve ... --by "<name>"`. | EPMCDMETST-70633 |
