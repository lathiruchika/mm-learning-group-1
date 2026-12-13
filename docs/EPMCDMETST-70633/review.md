# Pre-PR Review — Add basic form validation and inline error messages

- **User Story:** EPMCDMETST-70633 / https://jiraeu.epam.com/browse/EPMCDMETST-70633
- **Requirements:** `docs/EPMCDMETST-70633/requirements.md` — Approved
- **Scope Reviewed:** Local framework rebuild, SDLC framework, and Todo app lint fixes
- **Date:** 2026-12-13
- **Status:** Approved

## Findings
- **Medium - Dependency vulnerabilities remain:** `npm audit` reports 33 vulnerabilities: 4 critical, 17 high, 11 moderate, and 1 low. Evidence: `npm audit --audit-level=high`. The report includes axios, react-router-dom, Vitest, Vite, ESLint, and transitive packages.

## Checklist
| Area | Result | Evidence / gap |
|---|---|---|
| Correctness | Partial | E2E and unit coverage pass for existing frontend behavior; real backend behavior is **Not Found**. |
| Security | Medium risk | No secret was found in the reviewed output. The app still contains hard-coded demo credentials and HTTP localhost API configuration; real security requirements are outside this story. |
| Error Handling | Gap | API catch handlers log errors and do not consistently show a user-facing error. |
| Test Coverage | Partial | Vitest, Playwright, lint and build are available. 3 mocked Playwright flows pass; real backend integration is untested. |
| Code Clarity | Pass | The auth context split and hook dependency changes improve clarity and Fast Refresh behavior. |
| DRY Principle | Pass | No meaningful new duplication was introduced in this change. |
| Dependency Safety | Blocked | `npm audit` reports 33 vulnerabilities; updates require explicit approval and testing. |

## Open Questions and Test Gaps
- Real Spring Boot validation and persistence: **Not Found**.
- User-facing API failure behavior: not specified in the approved requirements.
- Approver identity: **Not Found**.

## Scope Summary
- Reviewed the framework rebuild and lint fixes plus the existing story implementation against the approved requirements and implementation plan.
