# Architecture — Add basic form validation and inline error messages

- **User Story:** EPMCDMETST-70633 / https://jiraeu.epam.com/browse/EPMCDMETST-70633
- **Requirements:** `docs/EPMCDMETST-70633/requirements.md` — Approved
- **Date:** 2026-11-02
- **Author:** **Not Found**
- **Status:** Approved

## 1. Overview
Add client-side validation and accessible inline errors to the existing Todo create/edit form. Preserve the current description and target-date rules, and submit valid values through the existing API client. Login and complex server-side business validation are outside this story's scope.

## 2. Architecture Goals and Constraints
- Fulfill FR1–FR5 and NFR1 in the approved requirements.
- Keep the existing React, Formik, and Axios boundaries.
- Do not introduce a new service, library, or backend change.
- Treat frontend validation as form feedback; backend validation behavior is **Not Found** and must not be inferred.

## 3. Component Architecture
```mermaid
flowchart LR
    Learner --> Router["React Router<br/>Existing"]
    Router --> Page["UpdateTodoPage<br/>Existing"]
    Page --> Formik["Formik form and validation<br/>Existing"]
    Formik --> Feedback["Field-associated inline errors<br/>Proposed behavior within the form"]
    Formik -->|valid values| Page
    Page --> Api["TodoApi Axios client<br/>Existing"]
    Api --> Backend["Spring Boot REST API<br/>Documented in README; source not in repository"]
```

## 4. Components and Responsibilities

| Component | Responsibility | Status |
|---|---|---|
| React Router | Routes authenticated users to the Todo create/edit page. | Current |
| `UpdateTodoPage` | Loads an existing Todo for editing and submits create/update values. | Current |
| Formik form | Holds form values, validates description/date, and revalidates fields after an invalid submit. | Current; revalidation-on-change behavior proposed |
| Inline error presentation | Highlights invalid fields and associates each message with its field. | Proposed within the existing form |
| `TodoApi` Axios client | Sends Todo retrieval, create, and update requests. | Current |
| Spring Boot REST API | Receives Todo API requests. | Documented in README; implementation details **Not Found** |

## 5. Technology Choices

| Technology | Status | Rationale and tradeoffs |
|---|---|---|
| React | Existing | Retain the current UI framework and page structure. |
| Formik | Existing | Already manages the Todo form and validation; extending it avoids a second form mechanism. |
| Axios | Existing | Keep the current API request path for create and update. |
| Spring Boot REST API | Existing per README | The frontend already integrates with it; backend validation rules are **Not Found** here. |

## 6. Data Flow
For edit mode, the page retrieves the Todo through `TodoApi` and initializes the form. On submit, Formik validates the description and target date. Invalid values produce field-associated errors and stop submission. After an invalid submission, changes revalidate the corresponding field; its error clears once valid, while errors for other invalid fields remain. Valid values are passed to the `UpdateTodoPage` submit handler, which continues through the existing create or update request.

```mermaid
sequenceDiagram
    actor Learner
    participant Page as UpdateTodoPage
    participant Form as Formik form
    participant API as TodoApi (Axios)
    participant Backend as Spring Boot REST API

    opt Edit existing Todo
        Page->>API: GET Todo by user and id
        API->>Backend: GET /users/{username}/todos/{id}
        Backend-->>API: Todo data
        API-->>Page: Todo data
        Page->>Form: Initialize values
    end

    Learner->>Form: Submit
    Form->>Form: Validate description and target date
    alt Invalid values
        Form-->>Learner: Show field-associated errors; do not call API
    else Valid values
        Form->>Page: Submit values
        alt Create
            Page->>API: POST /users/{username}/todos
        else Update
            Page->>API: PUT /users/{username}/todos/{id}
        end
        API->>Backend: Send Todo request
        Backend-->>API: Response
        API-->>Page: Completion
        Page-->>Learner: Navigate to Todo list on success
    end
```

## 7. Requirements Traceability

| Requirement | Component or decision |
|---|---|
| FR1 — Required description, minimum 8 characters | Formik validation in the Todo form |
| FR2 — Required, valid target date | Formik validation in the Todo form |
| FR3 — Highlight invalid fields and show inline errors | Proposed field-associated feedback in the Todo form |
| FR4 — Clear each error when its field becomes valid | After an invalid submission, revalidate changed fields and clear only the corresponding error when valid |
| FR5 — Submit valid values through create/update | Existing `UpdateTodoPage` and `TodoApi` flow |
| AC2 — Email validation | Not applicable: no email field is present |
| NFR1 — Associate errors with fields | Proposed accessible field/error association |

## 8. Security and Quality Attributes
- Field validation improves client-side usability; it does not establish backend enforcement.
- Error messages should be programmatically associated with their fields, as required by NFR1.
- No new security, performance, or availability constraints are specified; additional quality requirements are **Not Found**.

## 9. Risks, Assumptions, and Open Decisions
- Backend validation rules and error responses are **Not Found**; frontend/backend rule alignment remains a risk identified in the requirements.
- Persistence and deployment architecture are **Not Found** and are not changed by this story.
- The backend is treated as an existing Spring Boot REST API based on the repository README; its implementation is not present here.