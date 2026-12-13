# Implementation Plan — Add basic form validation and inline error messages

- **User Story:** EPMCDMETST-70633 / https://jiraeu.epam.com/browse/EPMCDMETST-70633
- **Requirements:** `docs/EPMCDMETST-70633/requirements.md` — Approved
- **Architecture:** `docs/EPMCDMETST-70633/architecture.md` — Approved
- **Design Review:** `docs/EPMCDMETST-70633/design-review.md` — Approved
- **Date:** 2026-12-13
- **Author:** **Not Found**
- **Status:** Approved

## 1. Plan Summary
Complete the approved Todo create/edit validation story in the existing `UpdateTodoPage`, prioritizing the revised FR6–FR9 failure and recovery behavior alongside the existing FR1–FR5 field validation. Add focused mocked unit coverage for malformed edit responses, GET retry, safe operation feedback, and retained save values/resubmission. All story implementation and frontend verification tasks are P1; dependencies define their execution order. Real-backend verification remains IP-05 and is blocked because the external Spring Boot Todo API and its availability are **Not Found**.

## 2. Planning Inputs and Constraints
- Inputs are the approved requirements, architecture, and design review. Design-review findings DR-1 through DR-5 are observations to plan against, not requests or authorization for design changes. The approved architecture remains unchanged.
- Reuse the existing React/Formik `UpdateTodoPage`, Axios functions in `src/components/api/TodoApi.js`, current API endpoints, Moment date-validity rule, and existing components; no new runtime service, library, or backend change is planned.
- The edit-load gate must validate the response envelope and the required `description` and `targetDate` values before enabling an editable form. Both values must be non-null strings and satisfy existing description-length and date-validity rules.
- Use generic, operation-specific user feedback for GET/POST/PUT failures. Do not display raw API response content or technical error details.
- Mocked checks verify frontend behavior only and must be described as mocked; they do not prove real API availability, schema, or persistence (D-004, D-005).
- Configured validation commands confirmed in `.github/sdlc.config.json` and `package.json`: `npm test` (Vitest), `npm run test:e2e` (Playwright), `npm run lint`, and `npm run build`. Relevant existing tests are `test/UpdateTodoPage.test.jsx` and `e2e/todo-validation.spec.js`.
- The real Spring Boot Todo API is external, expected at `http://localhost:8080`; backend source, schema, availability, and failure contract are **Not Found**.
- Separate client-credential and dependency-audit findings are outside this story plan and are excluded.

## 3. Ordered Tasks

| ID | Priority | Task / Deliverable | Component / Files | Depends on | Completion Criteria |
|---|---|---|---|---|---|
| IP-01 | P1 | Complete required-field validation and independent post-submit error clearing, preserving the 8-character description minimum and existing valid-date rule. | `src/components/UpdateTodoPage.jsx` | None | Missing/invalid values block POST/PUT; valid values pass to the existing submit flow. After invalid submit, correcting one field clears only that field's error once valid. |
| IP-02 | P1 | Ensure invalid fields and inline messages remain visually and programmatically associated. | `src/components/UpdateTodoPage.jsx` | IP-01 | Each invalid field is highlighted and exposes `aria-invalid` and `aria-describedby` pointing to its own inline error. |
| IP-03 | P1 | Add/maintain focused validation tests for FR1–FR5 and run local quality checks. | `test/UpdateTodoPage.test.jsx` | IP-01, IP-02 | Tests cover blocked invalid submission, accessible per-field errors, independent clearing, and valid create/update handler calls. `npm test`, `npm run lint`, and `npm run build` pass. |
| IP-04 | P1 | Verify valid create/update frontend flows using the existing Playwright API-route mocks. | `e2e/todo-validation.spec.js` | IP-01, IP-02 | `npm run test:e2e` verifies valid mocked POST and PUT flows. Report these as mocked frontend checks, not real-backend verification. |
| IP-06 | P1 | Validate the edit GET response before initializing or enabling the editable form; gate edit and save while loading or after a rejected/invalid load. | `src/components/UpdateTodoPage.jsx` | IP-01 | Missing response/data envelope or missing, null, non-string, too-short description, or invalid/non-string target date cannot populate an editable form or trigger PUT. Invalid loads expose safe load state and remain recoverable by Retry (IP-08). |
| IP-07 | P1 | Add generic, operation-specific user feedback for edit GET, create POST, and update PUT failures, without rendering raw response/error details. | `src/components/UpdateTodoPage.jsx` | IP-06 | Each rejected operation shows user-safe feedback for that operation. Raw response/error content is not exposed. A failed GET remains gated; failed saves do not navigate away or reset values. |
| IP-08 | P1 | Provide Retry for a failed or invalid edit GET; repeat the existing retrieve-one request and keep editing gated until valid data loads. | `src/components/UpdateTodoPage.jsx` | IP-06, IP-07 | Retry repeats the GET. Rejected and invalid responses keep edit/save unavailable and show safe load feedback; a subsequent valid response initializes the form and enables editing. |
| IP-09 | P1 | Preserve entered create/edit values after POST/PUT failure and allow resubmission. | `src/components/UpdateTodoPage.jsx` | IP-07 | After either save operation rejects, the entered description/date remain visible and editable; a subsequent submit can issue the same operation with the retained values. |
| IP-10 | P1 | Add focused mocked unit tests for the revised load, failure, retry, and resubmission behavior. | `test/UpdateTodoPage.test.jsx` | IP-06, IP-07, IP-08, IP-09 | `npm test` covers rejected GET and retry, malformed/missing/null/non-string/invalid required edit values, load/save gating, generic GET/POST/PUT feedback without raw details, and POST/PUT value retention plus resubmission. Mocks are explicitly test doubles and are not treated as backend evidence. |
| IP-05 | P1 | Verify valid create/update behavior against the real Spring Boot Todo API. | Existing Todo create/edit flow and external API | IP-01–IP-04, IP-06–IP-10; external API availability | **Blocked / Not Found:** real API verification cannot start until the external service is available. Once access is provided, confirm the real service responds at `http://localhost:8080` using an existing Todo endpoint (for example, `GET /users/<username>/todos`), then verify the real create/update flow without treating mocks as evidence. |

P1 denotes story-required work, not execution order. Follow dependencies: IP-01 precedes field presentation and validation; IP-06 precedes generic GET handling and retry; IP-07 precedes save resubmission; IP-10 follows all failure/recovery behavior. IP-05 remains blocked despite its priority.

## 4. Blocked Tasks

| Task ID | Blocker | Unblock condition | Impact |
|---|---|---|---|
| IP-05 | The external Spring Boot Todo API is not in this repository. Backend source, schema, availability, and endpoint response contract are **Not Found**; current reachability is unconfirmed. | Provide/start the real Todo service at `http://localhost:8080` and confirm it is reachable by receiving a response from an existing Todo endpoint such as `GET /users/<username>/todos`. Steps 5 and 7 can then run real-service verification separately from mocks. | Real backend create/update behavior and persistence cannot be verified. Frontend implementation, unit checks, and mocked Playwright checks remain independently testable. |

## 5. Parallel Work
- After IP-01 and IP-02, the FR1–FR5 unit-check track (IP-03) and existing mocked Playwright flow check (IP-04) can be validated independently.
- IP-06 can proceed after IP-01; it does not depend on the real backend and may be implemented while the IP-03/IP-04 checks are prepared, avoiding simultaneous changes to the same test file.
- IP-07, IP-08, and IP-09 depend on the edit-load guard and safe operation feedback as listed; IP-10 follows those implementation tasks.
- IP-05 is independent of mocked checks but cannot proceed until its real-service unblock condition is met.

## 6. Requirement and Review Traceability

| Requirement / Finding | Task |
|---|---|
| FR1 — Required description, minimum 8 characters | IP-01, IP-03 |
| FR2 — Required, valid target date | IP-01, IP-03 |
| FR3 — Highlight invalid fields and show inline errors | IP-02, IP-03 |
| FR4 — Clear corrected errors independently | IP-01, IP-03 |
| FR5 — Submit valid values through existing flow | IP-01, IP-03, IP-04, IP-05 |
| FR6 — Safe generic GET/POST/PUT failure feedback | IP-07, IP-10 |
| FR7 — Retry edit-load GET | IP-08, IP-10 |
| FR8 — Validate edit response and gate editing/saving; safe error and Retry | IP-06, IP-08, IP-10 |
| FR9 — Retain form values and allow resubmission after save failure | IP-09, IP-10 |
| NFR1 — Associate each inline error with its field | IP-02, IP-03 |
| AC1 — Required-field error on submit | IP-01, IP-02, IP-03 |
| AC2 — Email validation is not applicable; no email field | No implementation task; remains out of scope |
| AC3 — Valid values submit without validation errors | IP-01, IP-03, IP-04, IP-05 |
| AC4 — Correcting a field clears its valid error | IP-01, IP-03 |
| AC5 — Safe generic feedback on GET/POST/PUT failure | IP-07, IP-10 |
| AC6 — Retry a failed edit GET | IP-08, IP-10 |
| AC7 — Retain values and resubmit after save failure | IP-09, IP-10 |
| AC8 — Invalid/missing edit fields block editing/saving and offer safe error/Retry | IP-06, IP-08, IP-10 |
| DR-1 — Observation: guard malformed/missing edit-load responses | IP-06, IP-10 |
| DR-2 — Observation: safe feedback for each API operation | IP-07, IP-10 |
| DR-3 — Observation: retry failed/invalid edit loads | IP-08, IP-10 |
| DR-4 — Observation: preserve values and resubmit after save failure | IP-09, IP-10 |
| DR-5 — Observation: add focused failure/recovery coverage | IP-10 |

## 7. Validation Plan
- Run configured `npm test` for `test/UpdateTodoPage.test.jsx`, including existing FR1–FR5 coverage and focused mocked FR6–FR9 cases from IP-10.
- Run configured `npm run test:e2e` for the existing Playwright create/update success paths. Any API-route interception is mocked frontend verification only.
- Run configured `npm run lint` and `npm run build` after implementation changes.
- Assert malformed edit responses never initialize an editable form or permit PUT; rejected/invalid GET flows show generic feedback and Retry; retry only enables editing after valid required values load.
- Assert POST and PUT errors show safe operation feedback without raw response/technical details, preserve the entered values, and permit a subsequent submit.
- Keep IP-05 blocked until the real external API is confirmed reachable; do not substitute mocked responses for real-backend verification.

## 8. Open Questions and **Not Found** Items
- Real Spring Boot API source, schema, failure contract, current availability, and real-backend credentials/access: **Not Found**. These do not block frontend implementation or mocked tests; they block IP-05.
- Exact user-facing generic message wording: **Not Found**. Messages must remain generic, operation-specific, and free of raw API/technical details.
- Confirmed validation commands: `npm test`, `npm run test:e2e`, `npm run lint`, and `npm run build`.
- No new design decisions are proposed; DR-1 through DR-5 remain review observations.
