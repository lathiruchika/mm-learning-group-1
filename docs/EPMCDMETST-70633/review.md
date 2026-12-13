# Pre-PR Review — Add basic form validation and inline error messages

- **User Story:** EPMCDMETST-70633 / https://jiraeu.epam.com/browse/EPMCDMETST-70633
- **Requirements:** `docs/EPMCDMETST-70633/requirements.md` — Approved
- **Scope Reviewed:** Story implementation and subsequent dependency, CI, and scanner remediation on the feature branch; approved design inputs and implementation log
- **Date:** 2026-12-13
- **Status:** Approved

## Findings

### High — Hard-coded client-side login credential remains
- **Location:** `src/components/security/AuthProvider.jsx:13`
- **Evidence:** The login gate compares against the literal username and password and stores authentication only in React state. This file is outside the approved story code diff.
- **Impact:** The frontend bundle exposes the credential and the client-side login gate is not a security boundary; backend authentication/authorization behavior is **Not Found**.
- **Fix:** Replace this demo credential check with a server-side authentication and authorization flow. Remove and rotate the credential if it has any use beyond a disposable demo.

### Medium — Five moderate dependency findings remain
- **Location:** `package-lock.json`; ESLint's transitive dependency chain.
- **Evidence:** After the approved dependency refresh, `npm audit --audit-level=high` exited 0 and reported five moderate findings involving `glob` and its dependents. The earlier audit reported 33 vulnerabilities, including high and critical findings; that is historical evidence, not the current audit result.
- **Impact:** The CI high/critical audit threshold is satisfied locally, but moderate dependency findings remain. Actual exploitability is **Not Found**.
- **Fix:** Review the remaining advisories and ESLint upgrade compatibility separately. No forced audit remediation was run.

### Observation — Secret-scan exception and CI remain unverified
- **Location:** `.gitleaksignore`; `docs/EPMCDMETST-70633/verification.md:56` in commit `bc9a430`.
- **Evidence:** The CI secret scan reported a `generic-api-key` finding on ordinary documentation prose. The new exception matches only that finding's commit, path, rule, and line. Gitleaks is not installed locally, so the exception has not been tested with the scanner.
- **Impact:** The secret-scan gate must be verified by a new CI run; the exception does not suppress other fingerprints.
- **Fix:** Verify the exception and remaining scanner results in CI before merging.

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
| Dependency Safety | Partial | `npm audit --audit-level=high` exited 0 after dependency updates; 5 moderate findings remain. GitHub CI on Node 22 has not yet run against the changes. |

## Open Questions and Test Gaps
- **IP-05 is blocked / Not Found:** the external Spring Boot Todo API, schema, real endpoint behavior, availability, and credentials were not provided. Real create/edit persistence and backend validation cannot be verified.
- Real-backend reachability command and result: **Not Found**. No real request was made and no real API evidence was fabricated.
- Backend error and validation contracts: **Not Found**. Frontend generic handling is implemented, but server behavior cannot be confirmed.
- Playwright tests are route-mocked in `e2e/todo-validation.spec.js`; they verify frontend behavior only, not real backend persistence or availability.
- Approver identity for the implementation/documentation state is present in the SDLC state, but no review approver identity is requested by this document until user approval.
- CI has not rerun with the dependency upgrades or exact-fingerprint secret-scan exception. The five moderate audit findings remain open.

## Scope Summary
- Gate: `npm run -s sdlc -- check EPMCDMETST-70633 review` exited 0: `OK: all inputs of "review" are approved and current.`
- Review step was set to `in_progress` with `npm run -s sdlc -- set EPMCDMETST-70633 review in_progress`.
- Current branch: `feature/EPMCDMETST-70633-basic-form-validation`; dependency, CI, documentation, scanner exception, and workflow-state changes are local and uncommitted.
- `npm run lint` — exit 0, no findings.
- `npm test` — exit 0, 25/25 tests passed.
- `npm run build` — exit 0, 243 modules transformed.
- `npm run test:e2e` — exit 0, 3/3 Playwright tests passed using route mocks.
- `npm run test:sdlc` — exit 0, 15/15 tests passed.
- `npm audit --audit-level=high` — exit 0; five moderate findings remain.
- `npm run -s sdlc -- validate --strict` reported three stale downstream approvals; those approvals require refresh before the framework CI gate can pass.
- These checks ran locally on Node 24; CI Node 22 and GitHub checks remain unverified for the changes.
- This review refresh owns only `docs/EPMCDMETST-70633/review.md`; source, tests, other story documents, and state were not edited directly. Workflow state was changed only through the SDLC CLI to `in_progress` and will be changed to `draft` through the CLI.
