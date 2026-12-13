# Decisions

Reusable decisions that apply across stories. Agents for Steps 1–4 read this
file before proposing requirements, architecture, or plans. Append new entries
only after user approval (normally proposed by the PR agent at Step 8).

| ID | Date | Decision | Rationale | Source |
|---|---|---|---|---|
| D-001 | 2026-12-13 | Each story's documents live in `docs/<STORY-ID>/`; templates in `docs/_template/` define their formats. | Reusable per-story workflow; one definition of each format. | Framework |
| D-002 | 2026-12-13 | Workflow state and approvals live in `docs/<STORY-ID>/state.json`, changed only through `npm run -s sdlc`. | Machine-checkable gates, approval audit trail, stale-approval detection. | Framework |
| D-003 | 2026-12-13 | Project commands, branch, and step order live in `.github/sdlc.config.json`. | Agents stay stack-agnostic; one place to adapt the framework. | Framework |
| D-004 | 2026-12-13 | Frontend validation is user feedback only; backend validation behavior is not assumed. | The Spring Boot backend is outside this repository. | EPMCDMETST-70633 |
| D-005 | 2026-12-13 | Mock-backed checks are labeled as mocked and never replace real-backend verification. | Prevents false integration claims. | EPMCDMETST-70633 |
