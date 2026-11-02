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

**Out of scope**
- Login form validation.
- Email-format validation: **Not Found**; the application has no email field.
- Complex server-side business-rule validation, as specified by the story.

## 3. Functional Requirements
- **FR1 — Required description.** The description must contain at least 8 characters; otherwise, submission is blocked and a field-specific error is shown.
- **FR2 — Required target date.** The target date must be present and valid; otherwise, submission is blocked and a field-specific error is shown.
- **FR3 — Inline error presentation.** On submission with invalid values, highlight each invalid field and show its error beside that field.
- **FR4 — Clear corrected errors.** When a field is corrected so it satisfies its validation rule, clear that field's error without clearing errors for other invalid fields.
- **FR5 — Valid submission.** When all fields are valid, submit through the existing create or update flow and show no validation errors.

## 4. Non-Functional Requirements
- **NFR1 — Accessible errors.** Associate each inline error with its field so assistive technology can identify which field the error describes.
- **Other non-functional constraints:** **Not Found**.

## 5. Acceptance Criteria
- **AC1** When a required field is empty on submission, highlight it and show an inline error. *(maps to US-AC1)*
- **AC2** Email-format validation is **Not Found** because the application has no email field. *(US-AC2 does not apply)*
- **AC3** When all required fields are valid, submit successfully with no validation errors. *(maps to US-AC3)*
- **AC4** When a user corrects a field, clear that field's error once its value is valid. *(maps to US-AC4)*

## 6. Dependencies
- Existing Formik-based Todo create/edit form.
- Existing Todo create and update API calls.

## 7. Risks
- Frontend validation rules may differ from backend validation; align them with the existing API behavior during implementation.