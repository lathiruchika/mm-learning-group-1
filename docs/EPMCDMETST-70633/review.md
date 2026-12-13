# Pre-PR Review — Add basic form validation and inline error messages

- **User Story:** EPMCDMETST-70633 / https://jiraeu.epam.com/browse/EPMCDMETST-70633
- **Requirements:** `docs/EPMCDMETST-70633/requirements.md` — Approved
- **Scope Reviewed:** Full staged and unstaged working-tree diff against `HEAD`; `main` local branch; story source, tests, implementation log, and approved design inputs
- **Date:** 2026-12-13
- **Status:** Approved

## Findings

### High — Hard-coded client-side login credential remains
- **Location:** `src/components/security/AuthProvider.jsx:13`
- **Evidence:** The login gate compares against the literal username and password and stores authentication only in React state. This file is outside the approved story code diff.
- **Impact:** The frontend bundle exposes the credential and the client-side login gate is not a security boundary; backend authentication/authorization behavior is **Not Found**.
- **Fix:** Replace this demo credential check with a server-side authentication and authorization flow. Remove and rotate the credential if it has any use beyond a disposable demo.

### High — The dependency audit reports 33 vulnerabilities
- **Location:** `package.json:17-37`; `package-lock.json`
- **Evidence:** `npm audit` completed with exit code 1 and reported 33 vulnerabilities: 4 critical, 17 high, 11 moderate, and 1 low. The dependency tree includes findings in Axios, React Router, Vite/esbuild, Vitest/tooling, Moment, and transitive packages. The package and lockfile are outside this story's implementation diff except that they remain in the current repository.
- **Impact:** The repository contains known vulnerable dependency versions; reachability and deployment impact were not established. Aggregate severity is not evidence that every advisory is exploitable in this application.
- **Fix:** Triage the advisories by actual runtime/tooling usage, then update approved dependency versions and the lockfile and rerun lint, unit, build, E2E, and audit. No `npm audit fix` or force fix was run.

### Medium — Plain-HTTP localhost API configuration has deployment ambiguity
- **Location:** `src/components/api/TodoApi.js:4`
- **Evidence:** The Axios client is hard-coded to `http://localhost:8080`. This is existing application configuration and is not in the implementation diff.
- **Impact:** Data may be sent without transport encryption outside local development. The requirements do not specify deployment transport, and whether a real backend or HTTPS endpoint exists is **Not Found**.
- **Fix:** Configure the API origin through environment or deployment configuration and require HTTPS outside local development when that deployment model is applicable.

### Fixed story findings
- **FR8/AC8 edit-load guard:** `src/components/UpdateTodoPage.jsx:25-38` validates the response envelope, required string types, description minimum length, and target-date validity before initializing Formik. The edit form is gated in `src/components/UpdateTodoPage.jsx:98-106` while loading or after failure. Unit coverage exists at `test/UpdateTodoPage.test.jsx:202-239`.
- **FR6/AC5 operation feedback:** `src/components/UpdateTodoPage.jsx:45-74` now catches GET/POST/PUT outcomes and renders generic create/update/load feedback. Raw error details are not rendered. POST/PUT coverage is at `test/UpdateTodoPage.test.jsx:289-358`.
- **FR7/AC6 retry:** `src/components/UpdateTodoPage.jsx:40-42` and `src/components/UpdateTodoPage.jsx:100-104` retry failed or invalid edit loads; `test/UpdateTodoPage.test.jsx:245-287` covers GET rejection and invalid-load retry.
- **FR9/AC7 value retention:** `src/components/UpdateTodoPage.jsx:45-74` leaves Formik values intact on rejected writes and permits resubmission. Tests at `test/UpdateTodoPage.test.jsx:289-358` cover both POST and PUT rejection, retained values, and retry.
- **Test gap DR-5:** `test/UpdateTodoPage.test.jsx:202-358` now adds missing/null/non-string/invalid edit-value, loading, GET/POST/PUT failure, Retry, and resubmission cases. The suite is 25/25 passing.

## Checklist
| Area | Result | Evidence / gap |
|---|---|---|
| Correctness | Pass for approved frontend requirements | The implementation satisfies FR1–FR9 and NFR1 in the current frontend checks: edit-load gating and validation at `UpdateTodoPage.jsx:25-38`; save handling at `:45-74`; field associations at `:120-150`. IP-05 real-backend verification is blocked and remains **Not Found**. |
| Security | Findings | Remaining baseline observations: hard-coded client login credential at `AuthProvider.jsx:13` and plain-HTTP API origin at `TodoApi.js:4`. No secret-pattern match was found in the reviewed changed source/test files; this is not a full repository secret audit. |
| Error Handling | Pass for frontend scope | GET rejection and invalid-load state are gated with safe feedback and Retry at `UpdateTodoPage.jsx:40-42,98-104`; POST/PUT rejection retains values and shows operation-specific feedback at `:45-74`. Real backend failure contracts are **Not Found**. |
| Test Coverage | Pass for frontend mocked scope | `npm test` passed 25/25. `npm run test:e2e` passed 3/3 mock-routed Playwright tests. Unit tests cover malformed edit loads, GET retry, safe GET/POST/PUT feedback, and POST/PUT retained values/resubmission. IP-05 real-backend validation remains blocked; no real service was used. |
| Code Clarity | Pass | Field labels, inline errors, load states, and operation feedback are direct and scoped to `UpdateTodoPage.jsx`; no material clarity risk found. |
| DRY Principle | Pass | No material duplication risk was found in the reviewed implementation or tests. |
| Dependency Safety | Failed audit | `npm audit` exited 1 with 33 vulnerabilities (4 critical, 17 high, 11 moderate, 1 low). No audit remediation was run. |

## Open Questions and Test Gaps
- **IP-05 is blocked / Not Found:** the external Spring Boot Todo API, schema, real endpoint behavior, availability, and credentials were not provided. Real create/edit persistence and backend validation cannot be verified.
- Real-backend reachability command and result: **Not Found**. No real request was made and no real API evidence was fabricated.
- Backend error and validation contracts: **Not Found**. Frontend generic handling is implemented, but server behavior cannot be confirmed.
- Playwright tests are route-mocked in `e2e/todo-validation.spec.js`; they verify frontend behavior only, not real backend persistence or availability.
- Approver identity for the implementation/documentation state is present in the SDLC state, but no review approver identity is requested by this document until user approval.

## Scope Summary
- Gate: `npm run -s sdlc -- check EPMCDMETST-70633 review` exited 0: `OK: all inputs of "review" are approved and current.`
- Review step was set to `in_progress` with `npm run -s sdlc -- set EPMCDMETST-70633 review in_progress`.
- Repository state: local `main` with the story and workflow documents staged/unstaged in the working tree; the implementation diff is primarily `src/components/UpdateTodoPage.jsx` and `test/UpdateTodoPage.test.jsx`. The working-tree diff also contains the approved story documents and workflow-managed state changes.
- Git status is not a clean/PR-ready branch state: `main` and implementation/story changes are present locally. No commits, branches, pushes, or PR operations were performed.
- `npm run lint` — exit 0, no findings.
- `npm test` — exit 0, 25/25 tests passed.
- `npm run build` — exit 0, 229 modules transformed.
- `npm run test:e2e` — exit 0, 3/3 Playwright tests passed using route mocks.
- `npm audit` — exit 1, 33 vulnerabilities (1 low, 11 moderate, 17 high, 4 critical). No fix was run.
- This review refresh owns only `docs/EPMCDMETST-70633/review.md`; source, tests, other story documents, and state were not edited directly. Workflow state was changed only through the SDLC CLI to `in_progress` and will be changed to `draft` through the CLI.
