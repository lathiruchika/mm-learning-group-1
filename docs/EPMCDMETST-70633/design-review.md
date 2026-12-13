# Design Review — Add basic form validation and inline error messages

- **User Story:** EPMCDMETST-70633 / https://jiraeu.epam.com/browse/EPMCDMETST-70633
- **Requirements:** `docs/EPMCDMETST-70633/requirements.md` — Approved
- **Architecture:** `docs/EPMCDMETST-70633/architecture.md` — Approved
- **Date:** 2026-12-13
- **Reviewer:** **Not Found**
- **Status:** Approved

## 1. Review Summary
The approved architecture maps FR1–FR9 and NFR1 to the existing React, Formik, and Axios boundaries, and its two diagrams agree on `UpdateTodoPage` owning API calls. The main risks are that the repository's current form does not yet implement the revised edit-load guard, safe operation feedback, or Retry behavior, and the existing tests do not exercise those failure paths. These are implementation and verification gaps against the approved design; no architecture changes were made or agreed in this review.

Per user direction, the findings below are review observations only. No fixes or design changes are requested at this stage.

## 2. Review Scope and Inputs
- Approved revised requirements and architecture for EPMCDMETST-70633.
- Shared decisions D-004 and D-005 and lessons L-001 and L-002.
- Relevant repository evidence: `src/components/UpdateTodoPage.jsx`, `src/components/api/TodoApi.js`, `test/UpdateTodoPage.test.jsx`, `e2e/todo-validation.spec.js`, `package.json`, and `README.md`.
- Ran `npm run -s sdlc -- check EPMCDMETST-70633 design-review`: passed; approved inputs are current.
- Ran `npm run -s sdlc -- drift EPMCDMETST-70633`: reported 8 path-reference items. Manual verification found the referenced source/test files exist; the references include line suffixes such as `:20-22`, and `scripts/sdlc/sdlc.mjs` (lines 251–253) checks the entire backtick token as a path. This is a checker false positive, not confirmed documentation drift.
- Real backend schema and availability are **Not Found**; mocked API behavior is not treated as real backend evidence.

## 3. Findings

| ID | Severity | Evidence | Impact | Recommendation | Observation disposition |
|---|---|---|---|---|---|
| DR-1 | High | Requirements FR8/AC8 require missing, null, non-string, and invalid loaded values to block editing/saving. Architecture §§4, 6, and 7 describe validating required values before enabling the form. Current `src/components/UpdateTodoPage.jsx` directly reads `response.data.description` and `response.data.targetDate` in the GET success handler, catches failures only by logging, and renders the Formik form without a visible load gate. | An absent or malformed response envelope can throw before required-value validation; users may see or submit an empty/partial edit form while loading or after a failed load. | Guard the response envelope and both required fields before assigning or enabling the editable form. Keep edit submission unavailable while loading or after a failed/invalid load, and expose only the generic load error specified by FR6. | Observation only; no fix or design change is requested in this review. The item may be considered in Step 4 planning against FR8/AC8. |
| DR-2 | High | FR6/AC5 require safe user feedback for GET, POST, and PUT failures. Architecture §§3, 4, 6, and 8 assign generic operation feedback to `UpdateTodoPage`. In `src/components/UpdateTodoPage.jsx`, GET and POST rejections only call `console.log`; the PUT chain has no rejection handler. | A user receives no relevant failure message and cannot distinguish an unsuccessful save/load from a successful operation. The current edit flow also has no user-facing way to recover from a failed load. | Handle each operation's rejection at the page boundary and render a generic operation-specific message. Never render raw response/error details. Test each operation independently. | Observation only; no fix or design change is requested in this review. The item may be considered in Step 4 planning against FR6/AC5. |
| DR-3 | High | FR7/FR8 and AC6/AC8 require Retry after a failed GET or invalid required edit-load values. Architecture §§3, 4, and 6 propose Retry in `UpdateTodoPage`. No Retry control or retry state exists in `src/components/UpdateTodoPage.jsx`. | A user cannot recover from a transient GET failure or correct a bad response by reloading the Todo without leaving the flow. | Provide a Retry action that repeats the same edit GET, remains blocked while retrying, and only enables editing after the response passes all required-value checks. Cover both request rejection and invalid/missing response values. | Observation only; no fix or design change is requested in this review. The item may be considered in Step 4 planning against FR7/FR8 and AC6/AC8. |
| DR-4 | Medium | FR9/AC7 require retaining entered values and allowing resubmission after POST/PUT failure. Architecture §§4 and 6 specify this behavior. The current form does not reset or navigate on rejected saves, but its tests do not assert value preservation or successful resubmission after either rejection (`test/UpdateTodoPage.test.jsx`). | A future failure handler or form-state change could discard user input or leave the form unable to resubmit without detection. | Keep current Formik values on rejection and add tests for both POST and PUT: show safe feedback, retain edited values, and allow a second submit with the same values. | Observation only; no fix or design change is requested in this review. The item may be considered in Step 4 planning against FR9/AC7. |
| DR-5 | Medium | `test/UpdateTodoPage.test.jsx` covers validation, error clearing, and successful create/update calls; `e2e/todo-validation.spec.js` covers validation and mocked successful POST/PUT flows. Neither covers malformed GET data, GET/POST/PUT failures, Retry, safe messages, or value preservation. Architecture §5 identifies Vitest/Testing Library and Playwright but does not state test cases for FR6–FR9. | The revised failure and recovery requirements could be missed while the existing happy-path tests continue to pass. | Add focused unit tests with mocked API outcomes for required edit-response types, GET failure and retry, generic POST/PUT failure feedback, and retained values/resubmission. Use E2E mocks only for frontend behavior and label results as mocked, consistent with D-005. | Observation only; no fix or design change is requested in this review. The item may be considered in Step 4 planning against FR6–FR9. |

## 4. Agreed Design Decisions
- No new design decisions were agreed during this review.
- The findings are recorded as review observations only. No fixes or design changes were requested at this stage, and the approved architecture remains unchanged.
- Any implementation work considered next belongs in Step 4 planning against the approved requirements; this review does not itself authorize code changes.

## 5. Architecture Changes
- None. `architecture.md` was not modified.
- The architecture's requirement traceability covers FR1–FR9 and NFR1. Its component/data-flow descriptions consistently place GET/POST/PUT handling and Retry in `UpdateTodoPage`.

## 6. Implementation Readiness
The architecture is aligned with the revised requirements, and existing dependencies provide the required UI and test tooling (`package.json`). DR-1 through DR-5 are observations to consider in Step 4 planning; no fixes were made or requested in this review. Real-backend verification remains separate from frontend tests and is unavailable from repository evidence.

## 7. Open Risks and **Not Found** Items
- Backend response schema beyond the two required fields, backend validation, availability, and failure contract: **Not Found** (`requirements.md` §2 and `architecture.md` §§2, 5, 8–9; `README.md`).
- Exact generic message wording: **Not Found** (`architecture.md` §9); the approved constraint is operation-specific, generic, and excludes raw technical/API details.
- Real-backend verification: **Not Found**; existing E2E API routes are mocked (`e2e/todo-validation.spec.js`).
- Reviewer identity: **Not Found**.
- The drift command's 8 reported path items were manually verified as line-qualified references to existing files, not confirmed drift (`scripts/sdlc/sdlc.mjs`, lines 251–253).
