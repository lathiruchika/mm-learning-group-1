# Architecture — Add basic form validation and inline error messages

- **User Story:** EPMCDMETST-70633 / https://jiraeu.epam.com/browse/EPMCDMETST-70633
- **Requirements:** `docs/EPMCDMETST-70633/requirements.md` — Approved
- **Date:** 2026-12-13
- **Author:** **Not Found**
- **Status:** Approved

## 1. Overview
Extend the existing authenticated Todo create/edit page to validate required description and target-date values, present accessible field-level errors, and safely handle edit-load and save failures. Keep the existing React, Formik, Axios, and API request paths. The page will reject invalid edit-load values before initializing an editable form, and provide retry for failed or invalid edit loads. Save failures will show generic operation-specific feedback while retaining form values for resubmission. The backend is outside this repository; its schema and behavior remain **Not Found**.

## 2. Architecture Goals and Constraints
- Satisfy FR1–FR9 and NFR1 in the approved requirements, including the revised API failure, retry, and edit-load response validation behaviors.
- Reuse the current `UpdateTodoPage`, Formik form, Axios-based `TodoApi`, and existing create/update endpoints; add no new runtime service, library, integration, or backend change.
- Preserve the current description minimum length (8 characters) and Moment-based target-date validity rule.
- Keep user-facing API failure messages generic and do not render raw response or technical error details.
- Treat browser-side validation as user feedback only. Backend validation behavior is **Not Found**, consistent with shared decision D-004.
- Keep mocked checks explicitly identified as mocked; they do not prove real backend behavior (decision D-005).
- The repository now includes Vitest/Testing Library and Playwright; these are existing validation tools, not runtime architecture dependencies (lesson L-001).

## 3. Component Architecture
```mermaid
flowchart LR
    User["User"] --> Router["React Router<br/>Current"]
    Router --> Page["UpdateTodoPage<br/>Current page; proposed failure/load-state handling"]
    Page --> Form["Formik Todo form<br/>Current; proposed load validation and safe submit feedback"]
    Form --> Errors["Field-level accessible errors<br/>Current presentation; proposed required rules and independent clearing"]
    Page --> Status["Operation feedback and edit-load Retry<br/>Proposed within UpdateTodoPage"]
    Form -->|valid values| Page
    Page --> Api["TodoApi Axios client<br/>Current"]
    Api --> Backend["Todo REST API<br/>External; expected per README, implementation/schema Not Found"]
```

## 4. Components and Responsibilities

| Component | Responsibility | Status |
|---|---|---|
| React Router / authenticated route | Routes authenticated users to `/list-todos/:id`; the `-1` route value selects create mode. | Current |
| `UpdateTodoPage` | Owns create/edit mode, retrieves edit data, builds the Todo payload, submits create/update calls, and navigates to the Todo list after success. Add guarded edit-load state, generic operation failure feedback, and a Retry action; prevent edit/save until required loaded values pass checks. | Current responsibilities; failure/load behavior proposed |
| Formik Todo form | Holds `description` and `targetDate`, validates on submit, and calls the existing submit handler for valid values. Enforce string/type and existing content validity rules before allowing submission; retain values after save failure and revalidate a corrected field independently after an invalid submit. | Formik and basic validators current; complete required/type handling, failure retention behavior, and error-clearing behavior proposed |
| Field-level error presentation | Highlights an invalid field and associates its inline error using `aria-invalid` and `aria-describedby`. | Current implementation; required validation coverage aligned with requirements |
| Operation feedback / Retry | Displays safe generic feedback for failed GET, POST, or PUT; offers Retry for failed or invalid edit-load data. | Proposed within `UpdateTodoPage`; no separate service/component required |
| `TodoApi` Axios client | Exposes existing retrieve-one, create, and update request functions. | Current |
| Todo REST API | Receives existing GET/POST/PUT requests. README describes an expected Spring Boot API at `http://localhost:8080`; backend source, schema, availability, and failure contract are **Not Found**. | External dependency; implementation not in repository |

## 5. Technology Choices

| Technology | Status | Rationale and tradeoffs |
|---|---|---|
| React | Existing | Retain the current UI framework and page state handling. Reusing the page avoids adding a new frontend service boundary. |
| React Router | Existing | Retain current authenticated create/edit routes and the existing create-mode route value. |
| Formik | Existing | Continue managing form values and validation. It supports the existing submit flow and field-level errors; ensure failed requests do not discard its entered values. |
| Axios | Existing | Retain the existing `TodoApi` request functions. Handle rejection at the page boundary to show safe, operation-specific UI feedback without exposing raw error details. |
| Moment | Existing | Reuse the current target-date validity check; tradeoff is retaining the existing date-validation behavior rather than introducing a new date library or rule. |
| Bootstrap | Existing | Reuse current invalid-field styling and inline-feedback classes. |
| Vitest / Testing Library and Playwright | Existing validation tooling | The package scripts and dependencies exist. Use tests as frontend checks; mocked Playwright API responses remain mock-backed and do not establish backend behavior. |
| Todo REST API | Existing integration as described by README; backend is external | Preserve existing endpoints. API schema, server validation, availability, and detailed failure responses are **Not Found**; no backend changes or assumptions are proposed. |

## 6. Data Flow
In edit mode, `UpdateTodoPage` calls the existing GET function. Before populating an editable Formik form, the page checks that the response contains non-null string `description` and `targetDate` values and that the description has at least 8 characters and the date passes the existing validity rule. A failed request or invalid required field blocks editing and saving, presents generic safe load feedback, and offers Retry. In create mode, the existing initial form values are used.

On submit, Formik applies the required description and date rules. Invalid values stop the request and show associated field errors; after submit, correcting one field clears only that field's error once valid. Valid values use the existing create POST or update PUT. On request failure, the page displays generic operation-specific feedback and leaves the entered form values available to resubmit. On success, the existing flow navigates to the Todo list.

```mermaid
sequenceDiagram
    actor User
    participant Page as UpdateTodoPage (current; proposed load/error handling)
    participant Form as Formik Todo form (current; proposed full validation)
    participant API as TodoApi / Axios (current)
    participant Backend as Todo REST API (external; contract Not Found)

    opt Edit mode
        Page->>API: GET Todo by username and id
        API->>Backend: GET existing Todo endpoint
        alt Request succeeds with valid required values
            Backend-->>API: Todo response
            API-->>Page: response data
            Page->>Page: Check description/date are non-null strings and valid
            Page->>Form: Initialize editable values
        else Request fails or required values are missing, wrong type, or invalid
            Backend-->>API: Response or failure (details Not Found)
            API-->>Page: Data or rejected request
            Page-->>User: Generic safe load error and Retry; editing/saving blocked
            User->>Page: Retry
            Page->>API: Repeat GET
        end
    end

    User->>Form: Submit
    Form->>Form: Validate required description and target date
    alt Invalid values
        Form-->>User: Field-specific associated errors; no write request
        User->>Form: Correct a field
        Form->>Form: Revalidate corrected field; preserve other invalid-field errors
    else Valid values
        Form->>Page: Submit values
        alt Create mode
            Page->>API: POST existing create endpoint
        else Edit mode
            Page->>API: PUT existing update endpoint
        end
        API->>Backend: Send Todo request
        alt Save succeeds
            Backend-->>API: Success response
            API-->>Page: Completion
            Page-->>User: Navigate to Todo list
        else Save fails
            Backend-->>API: Failure (contract/details Not Found)
            API-->>Page: Rejected request
            Page-->>User: Generic safe operation error; retain values for resubmission
        end
    end
```

## 7. Requirements Traceability

| Requirement | Component or decision |
|---|---|
| FR1 — Required description, minimum 8 characters | Formik validation in the Todo form; non-string values are rejected before length validation. |
| FR2 — Required, valid target date | Formik validation using the existing Moment validity rule; require a non-empty string. |
| FR3 — Highlight invalid fields and show an error beside each | Existing field-level presentation in the Formik form, using Bootstrap invalid styling and field-specific messages. |
| FR4 — Clear corrected errors independently | Formik revalidates the changed field after submit; only its error is cleared once valid. |
| FR5 — Submit valid values through existing flow | `UpdateTodoPage` and existing `TodoApi` create POST/update PUT functions. |
| FR6 — Safe messages on GET/POST/PUT failures | Proposed error handling within `UpdateTodoPage`; display generic operation-specific messages without raw API/technical details. |
| FR7 — Retry edit-load GET after failure | Proposed Retry action in `UpdateTodoPage`, which invokes the existing retrieve-one request again. |
| FR8 — Validate required edit-load fields; block invalid loads and provide safe error/Retry | Proposed response checks and load state in `UpdateTodoPage` before initializing/enabling Formik editing. |
| FR9 — Retain values and permit resubmission after save failure | Formik values remain available; proposed page error handling does not reset or navigate on rejected POST/PUT. |
| NFR1 — Associate each inline error with its field | Existing field markup uses `aria-invalid` and field-specific `aria-describedby`; maintain this association for required errors. |
| AC1 — Empty required field shows highlighted inline error | Formik field validation and inline presentation (FR1–FR3). |
| AC2 — Email validation does not apply; no email field | No email validation is proposed; requirements mark this acceptance criterion not applicable. |
| AC3 — Valid fields submit without validation errors | Formik valid-submit path to existing create/update flow (FR5). |
| AC4 — Clear a corrected field's error when valid | Independent post-submit field revalidation (FR4). |
| AC5 — Safe generic message for GET/POST/PUT failure | Proposed page-level operation feedback (FR6). |
| AC6 — Retry failed edit-load GET | Proposed edit-load Retry action (FR7). |
| AC7 — Retain values and allow resubmission after save failure | Formik state and proposed page-level error handling (FR9). |
| AC8 — Invalid/missing edit-load fields block editing/saving and offer safe error/Retry | Proposed edit response checks and load state (FR8). |

## 8. Security and Quality Attributes
- API error details must not be rendered to the user; use generic safe messages for the relevant GET, POST, or PUT operation.
- Inline field errors must remain programmatically associated with their fields, as required by NFR1.
- Frontend validation provides user feedback and is not a substitute for backend validation. Backend enforcement and failure contract are **Not Found** (decision D-004).
- Mock-backed tests must be reported as mocked and do not verify real API persistence or backend behavior (decision D-005).
- Other performance, availability, and security constraints are **Not Found**.

## 9. Risks, Assumptions, and Open Decisions
- **Not Found:** Backend response schema, server-side validation behavior, failure response shape, and API availability. The design validates the two required response values stated in FR8 without assuming other backend fields or behavior.
- **Not Found:** Exact user-facing generic message wording. This does not change the architecture; messages must remain operation-specific and must not expose raw API or technical details.
- Frontend validation may differ from backend rules; this risk is explicit in the approved requirements.
- The Spring Boot backend is not present in the repository. No backend architecture or change is proposed.
