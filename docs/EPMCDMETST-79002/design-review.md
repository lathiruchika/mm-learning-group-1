# Design Review — Epic: UI polish & navigation consistency

- **User Story:** EPMCDMETST-79002 / https://jiraeu.epam.com/browse/EPMCDMETST-79002
- **Requirements:** `docs/EPMCDMETST-79002/requirements.md` — Approved
- **Architecture:** `docs/EPMCDMETST-79002/architecture.md` — Approved
- **Date:** 2026-12-14
- **Reviewer:** Ruchika
- **Status:** Approved

## 1. Review Summary

The architecture preserves the existing React, React Router, Bootstrap, Axios, and demo-auth stack and maps the approved requirements. Repository evidence confirms no architecture drift. Four implementation-level gaps remain: the logout route is protected even though logout changes authentication, the Todo list has no loading/error/empty rendering, the Header does not implement route-active or mobile navigation behavior, and the proposed regression coverage has no repository evidence for the Epic's navigation/layout cases.

**Approved disposition:** DR-1 through DR-4 are Accepted. No architecture.md changes were approved; the findings remain implementation-level risks and requirements for the implementation plan.

## 2. Review Scope and Inputs

- Reviewed `docs/EPMCDMETST-79002/requirements.md` and `docs/EPMCDMETST-79002/architecture.md`.
- Reviewed `docs/_knowledge/decisions.md` and `docs/_knowledge/lessons-learned.md`.
- Reviewed `package.json`, `src/components/TodoApp.jsx`, `src/components/Header.jsx`, `src/components/LogOut.jsx`, `src/components/Welcome.jsx`, `src/components/ListTodos.jsx`, `src/components/Footer.jsx`, `src/components/Login.jsx`, `src/components/UpdateTodoPage.jsx`, `src/components/security/AuthProvider.jsx`, `src/components/api/TodoApi.js`, `test/UpdateTodoPage.test.jsx`, and `e2e/todo-validation.spec.js`.
- Ran `npm run -s sdlc -- drift EPMCDMETST-79002`; no repository drift was found.

## 3. Findings

### DR-1 — Logout confirmation can be unreachable — Blocker

- **Evidence:** `FR8` and `AC5` require a Logout page that confirms logout and provides Login or Home. `architecture.md` §6 and §9 recommend keeping the route renderable after logout. However, `src/components/TodoApp.jsx` wraps `/logout` in `AuthenticatedRoute`, and `src/components/Header.jsx` calls `authContext.logout()` before navigating to `/logout`; `AuthenticatedRoute` redirects when `isAuthenticated` becomes false.
- **Impact:** The user can remain on `/login` or be redirected rather than seeing the required confirmation, making `FR8`/`AC5` unimplementable under the current route guard.
- **Recommendation:** Make the Logout route publicly renderable and have the navigation action perform logout and route to `/logout` in a deterministic sequence.
- **Proposed disposition:** Revise architecture — recommended default. Explicit route behavior must be recorded before implementation.
- **Disposition:** Accepted — Ruchika agreed to accept the finding. No architecture.md change is authorized by this approval.

### DR-2 — Todo list loading, error/retry, and empty states are not in the component design — High

- **Evidence:** `FR13`, `FR14`, `FR15`, and `AC10` require distinct loading, error/retry, and empty states. `architecture.md` §4 assigns these states to `ListTodos`, but `src/components/ListTodos.jsx` initializes only `todos` and `message`, performs a promise call with no loading/error state, maps an empty array to an empty table, and logs retrieval failures.
- **Impact:** API latency, failures, and successful empty results do not meet visible UI requirements.
- **Recommendation:** Define local list-state values and exact rendering/Retry behavior for loading, success-with-rows, success-with-empty-array, and retrieval failure. Mark Bootstrap `alert` and status markup consistently.
- **Proposed disposition:** Revise architecture — recommended default. Add explicit states and retry behavior to the component responsibility and sequence diagram.
- **Disposition:** Accepted — Ruchika agreed to accept the finding. No architecture.md change is authorized by this approval.

### DR-3 — Header active and mobile navigation behavior is not implemented or fully specified — High

- **Evidence:** `FR3`, `FR4`, `NFR3`, `NFR4`, and `AC3`/`AC11` require auth-aware links, active route indication, mobile usability, and keyboard-operable controls. `src/components/Header.jsx` uses static `Link` elements, no active-route class or `NavLink`, and two `collapse navbar-collapse` regions with no navbar toggler in the markup. `architecture.md` §4 proposes route-derived active styling and a mobile collapse but does not specify markup or test behavior.
- **Impact:** Active state may be absent and mobile navigation may be hidden or inaccessible. The implementation could otherwise change desktop behavior inconsistently.
- **Recommendation:** Define React Router `NavLink`/equivalent active behavior and Bootstrap navbar toggler markup with native keyboard-operable controls. Add representative desktop/mobile regression checks.
- **Proposed disposition:** Revise architecture — recommended default, because this is not just styling but the required navigation behavior.
- **Disposition:** Accepted — Ruchika agreed to accept the finding. No architecture.md change is authorized by this approval.

### DR-4 — Epic navigation and layout regression coverage is not evidenced — High

- **Evidence:** `AC9` requires a UI regression checklist for auth-state link visibility, active state, CTAs, and layout consistency. `AC11` also requires representative desktop/mobile behavior and keyboard/basic accessibility checks. `architecture.md` §8 proposes regression coverage, but `e2e/todo-validation.spec.js` currently covers form validation and mocked create/edit flows and does not cover Header auth states, active state, Logout/Welcome CTAs, responsive layout, or the checklist. `test/UpdateTodoPage.test.jsx` is limited to update/create form behavior.
- **Impact:** Implementation could pass existing tests while failing core Epic navigation and layout acceptance criteria.
- **Recommendation:** Add Vitest/Testing Library coverage for auth-dependent Header rendering and key page markup, plus Playwright coverage for active navigation, Welcome/Logout CTAs, and desktop/mobile layout. Record checklist execution and screenshots when the UI is available.
- **Proposed disposition:** Revise architecture — recommended default. Add test coverage and evidence expectations to the architecture quality and traceability sections.
- **Disposition:** Accepted — Ruchika agreed to accept the finding. No architecture.md change is authorized by this approval.

## 4. Agreed Design Decisions

DR-1 through DR-4 are Accepted by Ruchika. The accepted findings require implementation planning and implementation verification to address the recorded logout routing, Todo list states, Header behavior, and navigation/layout regression coverage risks. No architecture.md revision is authorized.

## 5. Architecture Changes

No architecture.md changes are recorded or made. Ruchika accepted the findings without authorizing architecture revisions.

## 6. Implementation Readiness

**Ready for implementation planning:** the accepted design-review findings and implementation gaps are documented. The implementation plan shall trace and address DR-1 through DR-4; architecture.md remains approved and unchanged. The repository currently has no drift, and React/Bootstrap/tooling choices match `package.json`.

## 7. Open Risks and **Not Found** Items

- **Not Found:** Exact Epic acceptance criteria field; mapped requirements remain the approved `requirements.md` content.
- **Not Found:** Confluence Gap Analysis content.
- **Not Found:** Footer copy or branding beyond the existing application name and consistent Bootstrap styling.
- **Not Found:** Checklist execution results and screenshots for EPMCDMETST-79007.
