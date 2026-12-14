# Pre-PR Review — Epic: UI polish & navigation consistency

- **User Story:** EPMCDMETST-79002 / https://jiraeu.epam.com/browse/EPMCDMETST-79002
- **Requirements:** `docs/EPMCDMETST-79002/requirements.md` — Approved
- **Scope Reviewed:** working tree and local `main` diff for `src/components`, `e2e`, `test`, and changed tracked files
- **Date:** 2026-12-14
- **Status:** Approved

## Findings

### [Medium] Delete failures are not surfaced to the user

- **Evidence:** `src/components/ListTodos.jsx:43-51` handles only the successful delete promise path. It calls `deleteTodoApi(...)` and shows a success `message`, but there is no `.catch(...)` or equivalent rejected-promise handling.
- **Impact:** A failed delete leaves the user with no error feedback and can produce an unhandled promise rejection; FR12's applicable feedback requirement and the implementation plan's delete-failure behavior are therefore not fully covered.
- **Recommendation:** Add generic Bootstrap `alert-danger` feedback for delete failures, keep the existing success/status behavior, prevent refresh after failure, and add both unit and mocked browser coverage for the rejected delete case.

### [Medium] Dependency audit reports 5 moderate vulnerabilities

- **Evidence:** `npm audit` completed with exit code 1 and reported 5 moderate findings under the transitive chain `eslint -> file-entry-cache -> flat-cache -> rimraf -> glob`; the fix offered by npm is a breaking `eslint@10.17.0` forced upgrade.
- **Impact:** The repository has known moderate dependency advisories in development tooling. The unapproved breaking upgrade could alter lint behavior and cannot be applied as an audit fix in this review.
- **Recommendation:** Scope the findings to direct versus transitive dependencies, then explicitly approve a compatible ESLint/tooling upgrade or an accepted-risk disposition. Do not run `npm audit fix` or `npm audit fix --force` until that scope is approved.

## Checklist
| Area | Result | Evidence / gap |
|---|---|---|
| Correctness | Partial | Logout route reachability, Header auth/active behavior, Welcome/Logout CTAs, Todo loading/error/empty states, and page containers have implementation evidence. Delete-failure behavior remains incomplete. |
| Security | Pass | No hard-coded credentials or secrets were added by this diff; reviewed source has no new sensitive output or private error-detail rendering. The existing demo credentials remain in `src/components/security/AuthProvider.jsx`. |
| Error Handling | Partial | List retrieval and update/create/load API failures use generic feedback and retry/load behavior where implemented. `src/components/ListTodos.jsx:43-51` has no delete-failure handler. |
| Test Coverage | Partial | `npm test`: 37/37 passed; `npm run test:e2e`: 6/6 mocked Playwright tests passed. Missing coverage includes delete failure, keyboard `Tab`/`Enter`/`Space` activation, focus-visible state, real-backend behavior, and screenshots. |
| Code Clarity | Pass | Changed components use straightforward existing React/Bootstrap patterns and focused local presentation state. No meaningful clarity defect was found. |
| DRY Principle | Pass | Shared component behavior is local and concise; no repository-risk duplication was found. |
| Dependency Safety | Fail | `npm audit` completed and found 5 moderate transitive vulnerabilities. No dependency changes or audit fixes are present. |

## Open Questions and Test Gaps

- **Not Found:** Real backend availability and real-API verification for Todo retrieval/delete/create/update flows.
- **Not Found:** Screenshot locations or executed UI regression screenshots for EPMCDMETST-79007.
- **Not Found:** Explicit keyboard activation/focus-visible assertions for `Tab`, `Enter`, `Space`, or browser focus behavior.
- Add a delete rejection test and assert a generic user-visible failure alert and no success/refresh behavior.
- Add Update Todo load/save failure assertions for create and edit paths in mocked browser coverage; focused unit coverage exists for GET/POST/PUT failure behavior.
- Confirm whether the moderate `npm audit` findings are acceptable in their current dev-tool scope or require an approved dependency upgrade.

## Scope Summary

- Reviewed approved requirements, architecture, design review, implementation plan, implementation log, and the working diff.
- Changed production paths: `src/components/Header.jsx`, `src/components/TodoApp.jsx`, `src/components/Welcome.jsx`, `src/components/LogOut.jsx`, `src/components/Login.jsx`, `src/components/ListTodos.jsx`, `src/components/UpdateTodoPage.jsx`, and `src/components/Footer.jsx`.
- Added/changed focused coverage: `test/Header.test.jsx` and `test/PagePresentation.test.jsx` are untracked; `e2e/todo-validation.spec.js` is modified.
- Validation: lint passed, unit tests passed 37/37, Playwright passed 6/6 using mocked API routes, and dependency audit completed with 5 moderate findings.
