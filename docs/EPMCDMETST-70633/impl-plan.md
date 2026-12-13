# Implementation Plan — Add basic form validation and inline error messages

- **User Story:** EPMCDMETST-70633 / https://jiraeu.epam.com/browse/EPMCDMETST-70633
- **Requirements:** `docs/EPMCDMETST-70633/requirements.md` — Approved
- **Architecture:** `docs/EPMCDMETST-70633/architecture.md` — Approved
- **Design Review:** `docs/EPMCDMETST-70633/design-review.md` — Approved
- **Date:** 2026-11-02
- **Author:** **Not Found**
- **Status:** Approved

## 1. Plan Summary
Implement the approved client-side validation behavior in the existing Todo create/edit form, add accessible inline errors, and verify the flows using repository-supported checks. All implementation tasks are P1 because they support the story's acceptance criteria. Frontend API-flow verification can use a temporary in-memory mock; verification against the real Spring Boot backend remains blocked until that service is available.

## 2. Planning Inputs and Constraints
- Scope comes from the approved requirements, architecture, and design review.
- The existing form is in `src/components/UpdateTodoPage.jsx`, uses Formik, and calls the existing create/update API flow.
- The API client in `src/components/api/TodoApi.js` uses `http://localhost:8080`.
- `package.json` provides `npm run lint` and `npm run build`.
- Automated test tooling is configured: Vitest uses `test/**/*.test.{js,jsx}` and Playwright uses `e2e/`; unit and E2E commands are available in `package.json`.
- Backend setup and availability are **Not Found** in this repository.
- A disposable in-memory mock on `localhost:8080` can verify the frontend request flow only; it does not verify real backend behavior or persistence.

## 3. Ordered Tasks

| ID | Priority | Task / Deliverable | Component / Files | Depends on | Completion Criteria |
|---|---|---|---|---|---|
| IP-01 | P1 | Implement required description/date validation and post-submit per-field revalidation. Preserve the 8-character description minimum and valid-date rule. | `src/components/UpdateTodoPage.jsx` | None | Empty or invalid values block submission. After an invalid submit, correcting one field clears only that field's error once valid; other invalid-field errors remain. Valid values reach the existing submit handler. |
| IP-02 | P1 | Present each validation error beside and accessibly associated with its field; visually identify invalid fields. | `src/components/UpdateTodoPage.jsx` | IP-01 | Each invalid field has a clear inline message, invalid styling/state, and a programmatic association between field and error. |
| IP-03 | P1 | Verify invalid-field behavior and run available repository checks. | Todo create/edit form; package scripts | IP-01, IP-02 | Manually verify required/invalid values, correction and independent error clearing, and that invalid submission does not call the API. `npm run lint` and `npm run build` pass. |
| IP-04 | P1 | Verify successful Todo creation and update through the frontend API flow using a disposable in-memory mock. | `src/components/UpdateTodoPage.jsx`; `src/components/api/TodoApi.js`; temporary mock | IP-01, IP-02 | After implementation, valid create and edit submissions send the expected POST/PUT requests and the mock-backed list reflects the saved Todo. This verifies frontend flow only, not the real backend. |
| IP-05 | P1 | Verify Todo creation and update against the real Spring Boot API. | `src/components/UpdateTodoPage.jsx`; `src/components/api/TodoApi.js`; configured backend | IP-01, IP-02; backend must be reachable | Valid create and edit submissions succeed against the real API and return to the Todo list without validation errors. **Blocked** until the backend is available at `http://localhost:8080`. |

Priority: P1 means required to satisfy the approved story. Dependencies determine execution order; IP-03 and mock-based IP-04 can proceed in parallel after IP-01 and IP-02. Real-backend IP-05 additionally requires the backend to be reachable.

## 4. Blocked Tasks

| Task ID | Blocked by | Unblock condition | Impact |
|---|---|---|---|
| IP-05 | The Spring Boot API at `http://localhost:8080` is not included in this repository; whether it is running is **Not Found**. | Start or provide access to the API and confirm the Todo endpoints are reachable. | Real backend create/edit integration cannot be verified; client-side implementation, local checks, and mock-based API-flow verification can proceed. |

Automated unit/integration test tooling is available through Vitest and Playwright; future test additions should remain within the approved task scope.

## 5. Parallel Work
- IP-03 and IP-04 may run independently after IP-01 and IP-02.
- IP-05 can proceed after IP-01 and IP-02 only when the real backend is reachable; it is separate from the mock-based IP-04 check.
- IP-01 must precede IP-02 because error presentation relies on the validation state.

## 6. Requirement and Review Traceability

| Requirement / Finding | Task |
|---|---|
| FR1 — Required description, minimum 8 characters | IP-01 |
| FR2 — Required, valid target date | IP-01 |
| FR3 — Highlight invalid fields and show inline errors | IP-02 |
| FR4 — Clear each error when its field becomes valid | IP-01, IP-03 |
| FR5 — Submit valid values successfully | IP-01, IP-04, IP-05 |
| NFR1 — Associate errors with fields | IP-02 |
| AC1 — Required-field error on submit | IP-01, IP-02, IP-03 |
| AC2 — Email validation not applicable; no email field | No implementation task |
| AC3 — Valid submission succeeds without validation errors | IP-01, IP-04, IP-05 |
| AC4 — Corrected field error disappears | IP-01, IP-03 |
| DR-1 — Specify revalidation after invalid submit | IP-01 |
| DR-2 — Preserve `UpdateTodoPage` as submit intermediary | IP-04, IP-05 |

## 7. Validation Plan
- Run `npm run lint`.
- Run `npm run build`.
- Manually verify invalid description/date handling, field-specific inline errors, accessible field/error association, independent error clearing, and blocked submission for invalid values.
- Verify valid create and edit requests through the app using the temporary mock after IP-01 and IP-02; this does not establish backend integration.
- Verify valid create and edit submissions against the real API in IP-05; this remains blocked until the backend is reachable.
- Automated test commands: `npm test` for Vitest unit tests and `npm run test:e2e` for Playwright E2E tests.

## 8. Open Questions and **Not Found** Items
- Backend startup/setup and current availability for IP-05: **Not Found**.
- Automated test framework, test files, and test commands are available and have been exercised for this story.
- Author: **Not Found**.