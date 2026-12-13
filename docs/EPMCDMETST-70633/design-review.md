# Design Review — Add basic form validation and inline error messages

- **User Story:** EPMCDMETST-70633 / https://jiraeu.epam.com/browse/EPMCDMETST-70633
- **Requirements:** `docs/EPMCDMETST-70633/requirements.md` — Approved
- **Architecture:** `docs/EPMCDMETST-70633/architecture.md` — Approved
- **Date:** 2026-11-02
- **Reviewer:** **Not Found**
- **Status:** Approved

## 1. Review Summary
The architecture reuses the existing React, Formik, and Axios boundaries and maps the stated requirements. Two findings were accepted and the architecture was revised to clarify FR4 revalidation timing and correct the submission path in the component diagram.

## 2. Review Scope and Inputs
- Approved requirements and architecture documents.
- Todo form implementation in `src/components/UpdateTodoPage.jsx`.
- Todo API client in `src/components/api/TodoApi.js`.
- Review limited to the story's Todo create/edit validation flow.

## 3. Findings

| ID | Severity | Evidence | Impact | Recommendation | Disposition |
|---|---|---|---|---|---|
| DR-1 | Medium | Requirements FR4 requires corrected-field errors to disappear. Architecture §7 previously mapped FR4 without specifying revalidation timing. `UpdateTodoPage.jsx` disables Formik validation on change and blur. | Without explicit timing, an implementation could leave errors visible after a user fixes a field. | Specify revalidation after an invalid submit; clear a field's error when valid while retaining errors on other invalid fields. | Accepted; architecture revised |
| DR-2 | Low | Architecture §3 previously showed Formik connected directly to `TodoApi`, while §6 and `UpdateTodoPage.jsx` show the page's submit handler calling the API. | The component diagram and data flow disagreed about submission ownership. | Show Formik submitting to `UpdateTodoPage`, which then calls `TodoApi`. | Accepted; architecture revised |

## 4. Agreed Design Decisions
- **DR-1:** After an invalid submission, revalidate changed fields; clear only the corresponding field's error when valid. Accepted by the user and added to the architecture.
- **DR-2:** Route valid form submission through `UpdateTodoPage` before `TodoApi`. Accepted by the user and reflected in the component diagram.

## 5. Architecture Changes
Applied to `docs/EPMCDMETST-70633/architecture.md`:
- Updated the component diagram to show Formik passing valid values to `UpdateTodoPage`, which calls `TodoApi`.
- Clarified in the responsibilities, data flow, and traceability sections that changed fields are revalidated after an invalid submission and only their own errors clear when valid.

## 6. Implementation Readiness
The design review is approved and the identified architecture gaps are addressed. No design-review finding blocks implementation. Backend validation details and automated test setup remain open risks noted below.

## 7. Open Risks and **Not Found** Items
- Backend validation rules and error responses: **Not Found**.
- Automated test tooling: Vitest (`npm test`) and Playwright (`npm run test:e2e`) are configured in `package.json` and verified in this story.
- Reviewer identity: **Not Found**.