# Architecture — Epic: UI polish & navigation consistency

- **User Story:** EPMCDMETST-79002 / https://jiraeu.epam.com/browse/EPMCDMETST-79002
- **Requirements:** `docs/EPMCDMETST-79002/requirements.md` — Approved
- **Date:** 2026-12-14
- **Author:** **Not Found**
- **Status:** Approved

## 1. Overview

This story proposes presentation-only changes within the existing React single-page application. The architecture retains the existing `TodoApp` composition, React Router route structure, `AuthProvider`/`AuthContext` authentication state, Bootstrap stylesheet, Axios API module, and existing page components.

The proposed changes standardize:
- auth-aware Header links and active route styling;
- Welcome and Logout page calls to action;
- Bootstrap containers, spacing, headings, responsive tables/forms, and feedback alerts;
- visible Todo list loading, error/retry, and empty states;
- UI regression coverage for navigation and layout.

No backend or API contract changes are proposed.

## 2. Architecture Goals and Constraints

### Current
- React 18 is mounted by `src/App.jsx` and `src/main.jsx`.
- `src/components/TodoApp.jsx` owns route composition, authentication guarding, Header, routed pages, and Footer.
- `AuthProvider` exposes `isAuthenticated` and `username`; login currently sets the authentication state for the `darshan`/`dummy` demo credentials.
- `Header.jsx`, `Footer.jsx`, `Welcome.jsx`, `LogOut.jsx`, `Login.jsx`, `ListTodos.jsx`, and `UpdateTodoPage.jsx` are the relevant presentation components.
- React Router 7, Bootstrap 5.3.3, Axios 1.22.0, Formik 2.4.6, and Moment 2.30.1 are already installed.
- Vitest, Testing Library, and Playwright are present for unit/component and browser verification.

### Proposed
- Add route-aware presentation behavior in existing components rather than introducing a new UI framework or state-management layer.
- Keep authentication and protected-route decisions in `AuthProvider`, `AuthContext`, and `TodoApp`.
- Use existing Bootstrap classes and utilities for layout, navigation, alerts, responsiveness, and control labels.
- Add only presentation state required for list loading/error/empty states and active navigation.
- Preserve the existing Todo API calls and backend behavior.

### Constraints
- Preserve the existing Bootstrap layout and demo-friendly scope.
- Desktop and mobile navigation must remain usable.
- Controls must be keyboard-operable and expose appropriate labels and visible state.
- Frontend validation and feedback do not imply backend behavior changes.
- Confluence Gap Analysis content is **Not Found** and is not incorporated.

## 3. Component Architecture

```mermaid
flowchart TD
  APP["App / TodoApp — existing"]
  ROUTER["BrowserRouter / Routes — existing"]
  AUTH["AuthProvider / AuthContext — existing"]
  HEADER["Header — proposed auth-aware and active styling"]
  FOOTER["Footer — proposed consistent Bootstrap styling"]
  LOGIN["Login — existing layout; proposed shared page classes"]
  WELCOME["Welcome — proposed View Todos CTA"]
  LOGOUT["Logout — proposed confirmation/CTA"]
  LIST["ListTodos — proposed loading/error/empty states"]
  UPDATE["UpdateTodoPage — existing form; proposed shared layout/alerts"]
  API["TodoApi Axios module — existing"]

  APP --> ROUTER
  APP --> AUTH
  ROUTER --> HEADER
  ROUTER --> FOOTER
  AUTH --> HEADER
  ROUTER --> LOGIN
  ROUTER --> WELCOME
  ROUTER --> LOGOUT
  ROUTER --> LIST
  ROUTER --> UPDATE
  LIST --> API
  UPDATE --> API
```

## 4. Components and Responsibilities

| Component | Status | Responsibility | Architecture impact |
|---|---|---|---|
| `TodoApp` | Existing | Compose authentication, routing, Header, routed content, and Footer. | Proposed to keep route composition and public/authenticated route guard behavior. |
| `AuthProvider` / `AuthContext` | Existing | Hold demo authentication state and username. | Header and route guards consume existing `isAuthenticated`; no new authentication design is proposed. |
| `Header` | Proposed change | Brand, auth-dependent navigation, active route section, mobile collapse, keyboard-operable controls. | Use existing React Router and Bootstrap navbar patterns; active styling should derive from the current route. |
| `Footer` | Proposed change | Consistent bottom page styling and spacing. | Add existing Bootstrap footer/container utilities only. |
| `Login` | Proposed style change | Login form and user-facing feedback. | Reuse the shared page container/heading pattern; retain existing login behavior. |
| `Welcome` | Proposed change | Concise welcome copy and explicit `View Todos` CTA for authenticated users. | Replace the generic “here” link with a clear Bootstrap link/button. |
| `LogOut` | Proposed change | Confirm logout and offer Login or Home CTA. | The route must remain renderable after authentication state changes; this is a route/guard presentation decision. |
| `ListTodos` | Proposed change | Todo table plus loading, error/retry, and empty states. | Introduce local rendering states and generic Bootstrap alerts/status markup around existing Axios retrieval. |
| `UpdateTodoPage` | Proposed style change | Existing create/edit form and load/save feedback. | Apply shared container, heading, spacing, responsive form, and Bootstrap alert classes; retain Formik behavior. |
| `TodoApi` | Existing | Axios calls for Todo retrieval and mutations. | No API or data-contract changes. |

## 5. Technology Choices

| Technology | Status | Rationale | Tradeoffs |
|---|---|---|---|
| React 18 and JSX components | Existing | Already provides the application component model and local presentation state. | Changes remain component-level; no framework migration. |
| React Router 7 | Existing | Already owns routes and authentication redirects. | Active-link styling and logout route behavior require explicit component/route decisions. |
| Bootstrap 5.3.3 | Existing | Satisfies the requirement to preserve and standardize the existing layout. | Utility/class consistency may require component updates but avoids redesign or new CSS framework cost. |
| Axios 1.22.0 | Existing | Existing Todo API module already handles retrieval and mutations. | No changes to network behavior are proposed. |
| Vitest / Testing Library | Existing | Existing unit/component test tooling can cover auth-dependent rendering and feedback. | Additional test setup would be scoped to presentation behavior. |
| Playwright | Existing | Existing browser tooling can verify responsive and navigation behavior. | Real-backend behavior may require external setup; API-route mocks remain explicitly mocked, per D-005. |

## 6. Data Flow

```mermaid
sequenceDiagram
  actor User
  participant Header
  participant Router as React Router
  participant Auth as AuthContext
  participant Page as Routed Page
  participant TodoAPI as TodoApi / Axios

  User->>Router: Navigate to route
  Router->>Auth: Read isAuthenticated
  Router->>Header: Render auth-dependent links
  Header-->>User: Show active section and available nav controls

  alt Authenticated route
    Router->>Page: Render protected page
  else
    Router-->>User: Redirect to Login
  end

  opt Todo list retrieval
    Page->>TodoAPI: GET retrieveTodosForAllUsers(username)
    TodoAPI-->>Page: loading state
    alt Success with todos
      TodoAPI-->>Page: Todo array
      Page-->>User: Render responsive table
    else Success with empty array
      Page-->>User: Render empty state
    else Failure
      Page-->>User: Render Bootstrap error alert and Retry
      User->>Page: Activate Retry
      Page->>TodoAPI: Repeat GET
    end
  end

  opt Logout
    User->>Header: Select Logout
    Header->>Auth: logout()
    Auth-->>Router: isAuthenticated becomes false
    Router->>Page: Render Logout confirmation
    Page-->>User: Login or Home CTA
  end
```

## 7. Requirements Traceability

| Requirement | Component or decision | Status |
|---|---|---|
| FR1 | `Header` brand; consistent existing Bootstrap navbar | Mapped |
| FR2 | `Header` auth branch for unauthenticated state; `TodoApp` route guard | Mapped |
| FR3 | `Header` auth branch for authenticated state | Mapped |
| FR4 | Proposed route-derived `NavLink` or equivalent active Bootstrap style in `Header` | Mapped |
| FR5 | `Header` does not render a raw username; existing welcome route parameter behavior remains separate | Mapped |
| FR6 | `Footer` consistent Bootstrap styling; `TodoApp` layout composition | Mapped |
| FR7 | `Welcome` explicit “View Todos” CTA | Mapped |
| FR8 | `LogOut` confirmation and Login or Home CTA; logout route guard decision | Mapped |
| FR9 | Concise copy in `Welcome` and `LogOut` | Mapped |
| FR10 | Shared Bootstrap container, heading, and spacing classes in Login, Welcome, ListTodos, and UpdateTodoPage | Mapped |
| FR11 | Existing table/form components plus Bootstrap responsive utilities | Mapped |
| FR12 | Bootstrap `alert` classes for applicable Login, delete/retrieval/save feedback | Mapped |
| FR13 | `ListTodos` local loading state around existing retrieval call | Mapped |
| FR14 | `ListTodos` local error state, generic alert, and Retry action | Mapped |
| FR15 | `ListTodos` empty-state rendering for a successful empty array | Mapped |
| NFR1 | Component/class changes only; no redesign or backend changes | Mapped |
| NFR2 | Retain existing `TodoApi` calls and route behavior | Mapped |
| NFR3 | Bootstrap navbar collapse/toggler and responsive container/table utilities | Mapped |
| NFR4 | Native links/buttons and existing form controls; active and feedback states are operable by keyboard | Mapped |
| NFR5 | Labels, visible focus from Bootstrap/browser behavior, and status/alert text | Mapped |
| NFR6 | Minimal changes in existing components and existing Bootstrap structure | Mapped |
| AC9 | Proposed Playwright/Vitest UI regression coverage for key navigation and layout behavior | Mapped |
| AC10 | Proposed list/loading/error/empty states and Bootstrap alert conventions | Mapped |
| AC11 | Proposed responsive Header and keyboard/label verification | Mapped |

## 8. Security and Quality Attributes

### Security
- Authentication remains frontend demo state and is not presented as production-grade authorization.
- Protected-route behavior remains in `TodoApp`; no credentials or secrets are added to the UI architecture.
- Todo API errors should continue to show generic user feedback without rendering backend/private error details.
- No backend or API authorization changes are proposed.

### Quality
- Presentation changes should remain scoped to existing component markup and Bootstrap classes.
- Loading, empty, error, delete, and save feedback should use consistent Bootstrap styles.
- Components should retain semantic headings, form labels, native controls, visible focus, and `role`/`aria` status where already used.
- Regression coverage should include auth states, active route state, Welcome/Logout CTAs, main-page containers, and representative desktop/mobile viewports.
- Build, lint, unit/component tests, and Playwright E2E tests remain the relevant verification commands from `package.json`.

## 9. Risks, Assumptions, and Open Decisions

- **Not Found:** Exact Epic Acceptance Criteria field; AC mapping uses the approved requirements document and direct subtask evidence.
- **Not Found:** Confluence Gap Analysis content; no Confluence requirements are included.
- **Not Found:** Footer copy or branding beyond the existing application name and consistent Bootstrap styling.
- **Not Found:** Checklist execution results and screenshots for EPMCDMETST-79007; this architecture defines coverage, not execution evidence.
- **Assumption — Recommended default:** the Logout route should remain visible after logout only for confirmation and should offer Login or Home CTAs. This avoids a protected-route redirect that hides the confirmation page.
- **Assumption — Recommended default:** active route styling will use React Router's route-aware link behavior and Bootstrap `active` classes, with no new routing library.
- **Risk:** changing logout timing or route guards may unintentionally make protected pages reachable or the Logout confirmation unreachable. The design review and implementation must validate the route sequence.
- **Risk:** adding a mobile navbar toggler without updating Header markup/test coverage could leave desktop behavior changed or mobile navigation hidden. Bootstrap navbar markup and keyboard behavior should be explicitly covered.
