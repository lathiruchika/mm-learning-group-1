# Requirements — Add basic form validation and inline error messages

- **User Story:** EPMCDMETST-70633 / https://jiraeu.epam.com/browse/EPMCDMETST-70633
- **Date:** 2026-11-02
- **Author:** **Not Found**
- **Status:** Approved

## 1. Overview
Validate required fields in the Todo create/edit form and show clear inline errors so users can correct invalid values before submitting. Preserve the existing description minimum length and date validation rules. The login form is outside this story's scope.

## 2. Scope
**In scope**
- Todo create and edit form.
- Required-field and existing basic-format validation.
- Field-level error presentation and clearing errors when values are corrected.
- Safe handling of failures from the edit-load (GET), create (POST), and update (PUT) API requests.
- Validation of the required description and target-date values returned when loading a Todo for editing.

**Out of scope**
- Login form validation.
- Email-format validation: **Not Found**; the application has no email field.
- Complex server-side business-rule validation, as specified by the story.
- Backend API schema/contracts and backend availability: **Not Found**; no backend behavior or schema is assumed.

## 3. Functional Requirements
- **FR1 — Required description.** The description must contain at least 8 characters; otherwise, submission is blocked and a field-specific error is shown.
- **FR2 — Required target date.** The target date must be present and valid; otherwise, submission is blocked and a field-specific error is shown.
- **FR3 — Inline error presentation.** On submission with invalid values, highlight each invalid field and show its error beside that field.
- **FR4 — Clear corrected errors.** When a field is corrected so it satisfies its validation rule, clear that field's error without clearing errors for other invalid fields.
- **FR5 — Valid submission.** When all fields are valid, submit through the existing create or update flow and show no validation errors.
- **FR6 — Safe API failure messages.** If the edit-load GET, create POST, or update PUT request fails, show a generic, user-safe failure message for the relevant operation. Do not expose raw API response content, technical details, or other raw error details to the user.
- **FR7 — Retry edit load.** If the edit-load GET request fails, provide a Retry action that attempts to load the Todo again.
- **FR8 — Validate edit-load fields.** Before allowing an edit or save, verify that the API response contains non-null string values for the required description and target date, and that those values satisfy the existing description-length and date-validity rules. If a required value is missing, null, not a string, or invalid, block editing and saving, show a safe load error, and provide Retry.
- **FR9 — Resubmit after save failure.** If a create POST or update PUT request fails, retain the values entered in the form and allow the user to submit again.

## 4. Non-Functional Requirements
- **NFR1 — Accessible errors.** Associate each inline error with its field so assistive technology can identify which field the error describes.
- **Other non-functional constraints:** **Not Found**.

## 5. Acceptance Criteria
- **AC1** When a required field is empty on submission, highlight it and show an inline error. *(maps to US-AC1)*
- **AC2** Email-format validation is **Not Found** because the application has no email field. *(US-AC2 does not apply)*
- **AC3** When all required fields are valid, submit successfully with no validation errors. *(maps to US-AC3)*
- **AC4** When a user corrects a field, clear that field's error once its value is valid. *(maps to US-AC4)*
- **AC5** When an edit-load GET, create POST, or update PUT request fails, show a generic safe failure message for that operation without exposing raw API or technical error details. *(maps to confirmed user decision 1)*
- **AC6** When an edit-load GET request fails, provide a Retry action that reattempts the load. *(maps to confirmed user decision 2)*
- **AC7** When a create POST or update PUT request fails, retain the entered form values and allow the user to resubmit. *(maps to confirmed user decision 2)*
- **AC8** When the edit-load response omits a required description or target date, or provides either value as null, a non-string, or an invalid value, block editing and saving, show a safe load error, and provide Retry. *(maps to confirmed user decision 3)*

## 6. Dependencies
- Existing Formik-based Todo create/edit form.
- Existing Todo create and update API calls.
- Backend API contracts/schema and backend availability: **Not Found**.

## 7. Risks
- Frontend validation may differ from backend validation; backend validation behavior is **Not Found** and is not specified by these requirements.