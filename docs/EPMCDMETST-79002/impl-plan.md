# Implementation Plan — Epic: UI polish & navigation consistency

- **User Story:** EPMCDMETST-79002 / https://jiraeu.epam.com/browse/EPMCDMETST-79002
- **Requirements:** `docs/EPMCDMETST-79002/requirements.md` — Approved
- **Architecture:** `docs/EPMCDMETST-79002/architecture.md` — Approved
- **Design Review:** `docs/EPMCDMETST-79002/design-review.md` — Approved
- **Date:** 2026-12-14
- **Author:** **Not Found**
- **Status:** Approved

## 1. Plan Summary

Implement the Epic as presentation-only changes in the existing React, React Router, and Bootstrap application. Work is split across the five direct subtasks and ordered to resolve the accepted design-review blockers first:

1. Fix logout route reachability and deterministic logout navigation.
2. Standardize the Header and Footer, including auth-aware links and active/mobile behavior.
3. Improve Welcome and Logout CTAs and page copy.
4. Apply shared page containers, spacing, responsive tables/forms, and Bootstrap alerts.
5. Add Todo list loading, error/retry, and empty states.
6. Add focused Vitest/Testing Library and Playwright coverage, execute the UI checklist, and validate the build/lint/test gates.

No backend/API contract changes are planned.

## 2. Planning Inputs and Constraints

- Approved requirements: `docs/EPMCDMETST-79002/requirements.md`
- Approved architecture: `docs/EPMCDMETST-79002/architecture.md`
- Approved design review: `docs/EPMCDMETST-79002/design-review.md`
- Repository knowledge: `docs/_knowledge/decisions.md`, `docs/_knowledge/lessons-learned.md`
- Existing implementation evidence:
  - `src/components/TodoApp.jsx`
  - `src/components/Header.jsx`
  - `src/components/Footer.jsx`
  - `src/components/Welcome.jsx`
  - `src/components/LogOut.jsx`
  - `src/components/Login.jsx`
  - `src/components/ListTodos.jsx`
  - `src/components/UpdateTodoPage.jsx`
  - `src/components/security/AuthProvider.jsx`
  - `src/components/api/TodoApi.js`
  - `test/UpdateTodoPage.test.jsx`
  - `e2e/todo-validation.spec.js`
- Configured commands:
  - lint: `npm run lint`
  - unit: `npm test`
  - E2E: `npm run test:e2e`
  - build: `npm run build`
  - audit: `npm audit`
- Constraints:
  - Preserve Bootstrap 5.3.3, React Router route structure, demo authentication, and existing Axios calls.
  - Do not change backend behavior or API contracts.
  - Keep changes minimal and demo-friendly.
  - Use mocked API routes for Playwright when real backend access is unavailable, and label those checks as mocked.
  - Frontend feedback only is validation; do not infer backend behavior.

## 3. Ordered Tasks

| ID | Priority | Subtask / Finding | Deliverable and component files | Dependencies | Verifiable completion criteria |
|---|---|---|---|---|---|
| IP-1 | P0 | DR-1; FR8; AC5; EPMCDMETST-79004 | Make `/logout` publicly renderable in `src/components/TodoApp.jsx` and keep Header logout navigation deterministic after `authContext.logout()`; update `src/components/Header.jsx` or existing logout flow only as required. | None | Logout can be reached after the auth state becomes false; the Logout page renders confirmation plus Login or Home CTA; no protected-route redirect hides it. |
| IP-2 | P0 | DR-3; FR2–FR5; FR1; NFR3–NFR5; AC1–AC3; AC11; EPMCDMETST-79003; EPMCDMETST-79006 | Update `src/components/Header.jsx` with consistent brand styling, auth-dependent links, route-derived active links using Bootstrap `active` classes, and Bootstrap navbar toggler markup that remains keyboard-operable and usable on desktop/mobile. | IP-1 is preferred first because logout and auth-state behavior must agree | Unauthenticated Header shows Login and optionally Home, hides Todos/Logout, and authenticated Header shows Todos/Logout and optionally Welcome; current route is visibly active; mobile toggler exposes native keyboard-operable links; no raw username is rendered unless explicitly approved. |
| IP-3 | P1 | FR7–FR9; AC4–AC6; EPMCDMETST-79004 | Update `src/components/Welcome.jsx` and `src/components/LogOut.jsx` with concise copy and clear Bootstrap CTA(s), including a “View Todos” link for authenticated Welcome. | IP-1, IP-2 | Welcome shows an accessible “View Todos” CTA; Logout confirms logout and provides Login or Home; copy is concise and consistent. |
| IP-4 | P1 | FR10–FR11; AC7–AC8; EPMCDMETST-79005 | Apply consistent Bootstrap container width, heading hierarchy, spacing, responsive alignment, and table/form utilities to `src/components/Login.jsx`, `src/components/Welcome.jsx`, `src/components/ListTodos.jsx`, and `src/components/UpdateTodoPage.jsx`. | IP-2 for shared navigation dimensions; no dependency on IP-5/6 | Main pages use consistent container and heading spacing at representative desktop/mobile widths; List table and Todo form retain responsive alignment and native controls. |
| IP-5 | P0 | DR-2; FR13–FR15; AC10 | Add local loading, success-with-rows, success-with-empty-array, and retrieval-failure states plus Retry behavior to `src/components/ListTodos.jsx` around `retrieveTodosForAllUsers(username)`; preserve existing Todo API calls. | IP-4 for layout placement | Loading is visible while retrieval is pending; failed retrieval shows a generic Bootstrap error alert and Retry; Retry repeats retrieval; successful empty results show a clear empty state; populated results retain the responsive table. |
| IP-6 | P1 | FR6; EPMCDMETST-79006 | Standardize `src/components/Footer.jsx` with the existing Bootstrap container/footer classes and spacing consistent with the updated Header/layout. | IP-2, IP-4 | Footer renders consistently below page content with existing Bootstrap styling and no navigation behavior conflicts. |
| IP-7 | P1 | FR12; AC10; NFR5 | Apply Bootstrap alert/status styling to applicable Login, delete/retrieval/save feedback in `src/components/Login.jsx`, `src/components/ListTodos.jsx`, and `src/components/UpdateTodoPage.jsx` while retaining generic text and existing behavior. | IP-4; IP-5 for list feedback | Applicable feedback uses Bootstrap `alert` classes or appropriate status markup; save/delete/load/error text is visible and does not expose backend/private error details. |
| IP-8 | P1 | AC9; AC11; DR-4 | Extend Vitest/Testing Library coverage in `test/` for auth-dependent Header rendering, active route markup, Welcome/Logout CTAs, and key page containers/feedback. Create or extend test files only; no new test framework is required. | IP-1 through IP-7 as relevant | Focused component tests pass under `npm test`; auth states and key presentation markup are asserted; existing Update Todo tests remain passing. |
| IP-9 | P1 | AC9; AC11; DR-4 | Extend `e2e/todo-validation.spec.js` or another existing Playwright spec for auth-state navigation, active navigation, CTAs, loading/error/empty list states, and representative desktop/mobile behavior. API routes remain mocked and explicitly labeled. | IP-1 through IP-7; IP-8 for test conventions | `npm run test:e2e` passes for the focused Epic scenarios or reports exact failures; mocked backend behavior is never described as real integration. |
| IP-10 | P2 | AC9; EPMCDMETST-79007 | Create and execute the UI regression checklist for Header auth visibility, active state, Welcome/Logout CTAs, layout consistency, responsive desktop/mobile usability, keyboard controls, and basic labels/focus; record execution notes and screenshots when available. | IP-8, IP-9 | Checklist execution covers every AC9 item and AC11 representative behavior; exact results and screenshot locations are recorded or any unavailable item is marked **Not Found** with a blocker. |
| IP-11 | P1 | NFR1–NFR6 | Run configured lint, unit tests, E2E tests, and build validation after implementation. | IP-8, IP-9, IP-10 | `npm run lint`, `npm test`, `npm run test:e2e`, and `npm run build` each complete or report exact command/output; no command is substituted or invented. |
| IP-12 | P2 | all FR/NFR/AC and DR-1–DR-4 | Perform the implementation traceability and scope review for the final implementation log and changed files. | IP-11 | Every in-scope FR/NFR/AC and accepted DR finding has a traceable implementation/test result; out-of-scope and **Not Found** items remain explicitly identified. |

## 4. Blocked Tasks

| Task | Blocker | Unblock condition | Impact |
|---|---|---|---|
| IP-10 | Checklist execution screenshots and exact execution environment are not yet evidenced in the repository; real Todo API availability is **Not Found**. | Start the Vite app and, if real-backend verification is requested, confirm `http://localhost:8080` responds; otherwise record the Playwright checklist as mocked per D-005. | IP-10 cannot claim real-backend checklist evidence until the service is reachable. Mocked navigation/layout evidence can proceed. |
| IP-11 (real-backend Playwright scenarios, if later requested) | No confirmed reachable backend at `http://localhost:8080`; current Playwright evidence may use route mocks. | Confirm `GET http://localhost:8080/users/darshan/todos` or a documented equivalent endpoint is reachable and authenticated demo data is available. | Real-backend E2E verification remains blocked; configured mocked E2E and local unit/build/lint validation can still proceed. |

No task that is not yet implementation-ready is marked ready: IP-10 and real-backend portions of IP-11 remain blocked exactly until the listed unblock conditions are met.

## 5. Parallel Work

- After IP-1 establishes logout routing, IP-2 (Header) and IP-3 (Welcome/Logout copy) can proceed in parallel.
- IP-4 (shared layout) can proceed alongside IP-2/IP-3; IP-5 (Todo list states) depends on layout placement but can be developed in parallel once IP-4 starts.
- IP-6 (Footer) can proceed independently with IP-2/IP-4.
- IP-7 (feedback styling) should follow IP-4/IP-5 so Bootstrap alert placement is consistent.
- IP-8 unit tests and IP-9 E2E tests can be split after component interfaces stabilize, but both should follow the relevant implementation tasks.
- IP-10 follows passing UI implementation/tests; IP-11 follows all validation additions; IP-12 follows IP-11.

## 6. Requirement and Review Traceability

| Approved item | Task(s) |
|---|---|
| FR1–FR6 | IP-2, IP-6 |
| FR7–FR9 | IP-3 |
| FR10–FR11 | IP-4 |
| FR12 | IP-7 |
| FR13–FR15 | IP-5 |
| NFR1–NFR2 | IP-1–IP-7; IP-12 |
| NFR3–NFR5 | IP-2, IP-4, IP-8, IP-9, IP-10 |
| NFR6 | IP-1–IP-7 |
| AC1–AC3 | IP-1, IP-2, IP-8, IP-9 |
| AC4–AC6 | IP-3, IP-8, IP-9 |
| AC7–AC8 | IP-4, IP-8, IP-9 |
| AC9 | IP-8, IP-9, IP-10 |
| AC10 | IP-5, IP-7, IP-8, IP-9 |
| AC11 | IP-2, IP-4, IP-8, IP-9, IP-10 |
| DR-1 | IP-1 |
| DR-2 | IP-5 |
| DR-3 | IP-2 |
| DR-4 | IP-8, IP-9, IP-10 |

Subtask coverage:

- EPMCDMETST-79003: IP-1, IP-2
- EPMCDMETST-79004: IP-1, IP-3
- EPMCDMETST-79005: IP-4, IP-5, IP-7
- EPMCDMETST-79006: IP-2, IP-6
- EPMCDMETST-79007: IP-8, IP-9, IP-10

## 7. Validation Plan

| Validation | Configured command | Scope | Requirement/finding coverage |
|---|---|---|---|
| Lint | `npm run lint` | Existing source and tests | Code quality and NFR1/NFR2 |
| Unit/component tests | `npm test` | Existing Vitest/Testing Library suite, including Update Todo and added presentation coverage | FR2–FR15, AC1–AC10, DR-1–DR-4 |
| Browser tests | `npm run test:e2e` | Existing Playwright suite with route mocks and planned Epic navigation/layout cases | AC9, AC11, DR-3, DR-4 |
| Production build | `npm run build` | Vite build | NFR1, NFR2 |
| Dependency audit | `npm audit` | Dependency audit only | No implementation task assumes dependency or package changes; run as configured but do not change dependencies without approval |

Validation details:

- `npm run lint`
- `npm test`
- `npm run test:e2e`
- `npm run build`
- `npm audit`

No real-browser or external-service claim may be made unless the real backend and UI are shown reachable. Playwright mocks must remain explicitly labeled as mocked.

## 8. Open Questions and **Not Found** Items

- **Not Found:** exact Epic Acceptance Criteria field beyond the approved requirements mapping.
- **Not Found:** Confluence Gap Analysis content.
- **Not Found:** Footer copy or branding beyond the existing application name and consistent Bootstrap styling.
- **Not Found:** UI checklist execution results and screenshots for EPMCDMETST-79007 before implementation and execution.
- **Not Found:** confirmed real backend availability at `http://localhost:8080`.
- **Not Found:** implementation author name.
