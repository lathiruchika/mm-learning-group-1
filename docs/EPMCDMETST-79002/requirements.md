# Requirements — Epic: UI polish & navigation consistency

- **User Story:** EPMCDMETST-79002 / https://jiraeu.epam.com/browse/EPMCDMETST-79002
- **Date:** 2026-12-14
- **Author:** **Not Found**
- **Status:** Approved

## 1. Overview

Improve the existing Todo application's professional appearance and navigation consistency using the existing Bootstrap layout. The Epic covers auth-aware Header navigation and active state, clear Welcome and Logout calls to action, consistent page containers and spacing, a consistently styled Footer, and a UI regression checklist. This work shall not introduce a major redesign or backend behavior changes.

Evidence:
- Epic summary and description: https://jiraeu.epam.com/browse/EPMCDMETST-79002
- Direct subtasks: EPMCDMETST-79003 through EPMCDMETST-79007
- Epic acceptance criteria: **Not Found** — the Epic description contains scope/out-of-scope text but no separate Jira Acceptance Criteria field or comments.
- Confluence Gap Analysis: **Not Found** — linked content is not supplied and will not be inferred.

## 2. Scope

**In scope**

- Authentication-dependent Header navigation and active link state.
- Consistent Bootstrap styling for Header and Footer.
- Clear Welcome page CTA for viewing Todos.
- Clear Logout page confirmation and Login or Home CTA.
- Consistent Bootstrap container width, heading hierarchy, spacing, and responsive alignment across Login, Welcome, List Todos, and Update Todo pages.
- Responsive desktop/mobile usability and keyboard-operable controls.
- Bootstrap alert styling for applicable user-facing feedback.
- Todo loading, error/retry, and empty states, as agreed for the Epic.
- UI regression coverage for Header visibility, active state, page CTAs, and layout consistency.

**Out of scope**

- 404 page changes.
- Major redesign or wholesale visual restyling.
- Backend changes or changes to backend behavior.
- Confluence-derived requirements where the linked Gap Analysis is unavailable.
- Any subtask requirement that is not explicit in Jira and cannot be traced to an FR or AC.

## 3. Functional Requirements

- **FR1:** The Header shall display a consistent application brand/name in the existing application layout.
  - Trace: Epic scope and EPMCDMETST-79006 deliverable.
- **FR2:** When the user is unauthenticated, the Header shall show Login and may show Home, and shall not show Todos or Logout.
  - Trace: EPMCDMETST-79003 acceptance criteria.
- **FR3:** When the user is authenticated, the Header shall show links for Todos and Logout and may show Welcome.
  - Trace: EPMCDMETST-79003 acceptance criteria.
- **FR4:** The Header shall visually indicate the active route section using consistent Bootstrap navigation styles.
  - Trace: EPMCDMETST-79003 acceptance criteria and notes.
- **FR5:** The Header shall not display a raw username unless explicitly intended; if displayed, it shall use consistent styling.
  - Trace: EPMCDMETST-79003 acceptance criteria.
- **FR6:** The Footer shall use consistent Bootstrap styling and shall work with the updated Header navigation rules.
  - Trace: EPMCDMETST-79006 deliverable.
- **FR7:** The Welcome page shall show a clear CTA/link labeled “View Todos” for an authenticated user.
  - Trace: EPMCDMETST-79004 acceptance criteria.
- **FR8:** The Logout page shall confirm logout and provide a Login CTA or Home CTA.
  - Trace: EPMCDMETST-79004 acceptance criteria.
- **FR9:** Welcome and Logout copy shall remain concise and consistent.
  - Trace: EPMCDMETST-79004 acceptance criteria.
- **FR10:** Login, Welcome, List Todos, and Update Todo pages shall use a consistent Bootstrap container width with consistent heading hierarchy and spacing.
  - Trace: EPMCDMETST-79005 acceptance criteria.
- **FR11:** Tables and forms shall remain aligned and responsive for common viewport sizes using Bootstrap utilities/classes.
  - Trace: EPMCDMETST-79005 acceptance criteria and notes.
- **FR12:** Applicable user-facing feedback shall use Bootstrap alert styling.
  - Trace: Epic scope; approved recommendation (3).
- **FR13:** The Todo list shall show a loading state while Todos are retrieved.
  - Trace: Epic scope “clearer empty/error states placement”; approved recommendation (2).
- **FR14:** The Todo list shall show a clear error state with retry/recovery feedback when retrieval fails.
  - Trace: Epic scope “clearer empty/error states placement”; approved recommendation (2).
- **FR15:** The Todo list shall show a clear empty state when no Todos are available.
  - Trace: Epic scope “clearer empty/error states placement”; approved recommendation (2).

## 4. Non-Functional Requirements

- **NFR1:** The UI shall preserve the existing Bootstrap layout and shall not introduce a major redesign.
  - Trace: Epic out-of-scope text and EPMCDMETST-79005 note.
- **NFR2:** The implementation shall not introduce backend/API behavior changes.
  - Trace: Epic out-of-scope text.
- **NFR3:** Header and navigation behavior shall remain usable at desktop and mobile widths.
  - Trace: approved recommendation (3) and EPMCDMETST-79005 responsive viewport criterion.
- **NFR4:** Navigation controls and form actions shall be operable by keyboard.
  - Trace: approved recommendation (3).
- **NFR5:** Interactive controls shall have appropriate labels and visible state/feedback for basic accessibility.
  - Trace: approved recommendation (3).
- **NFR6:** UI changes shall remain minimal and demo-friendly.
  - Trace: EPMCDMETST-79004 notes.

## 5. Acceptance Criteria

- **AC1:** Given the user is not authenticated, when the Header is displayed, it shows Login and optionally Home and does not show Todos or Logout.
  - Jira mapping: EPMCDMETST-79003; exact Jira AC is present.
- **AC2:** Given the user is authenticated, when the Header is displayed, it shows Todos and Logout and may show Welcome.
  - Jira mapping: EPMCDMETST-79003; exact Jira AC is present.
- **AC3:** Given the user is on a route, when the Header renders, the current section is visually indicated with Bootstrap active-link styling.
  - Jira mapping: EPMCDMETST-79003; exact Jira AC and note are present.
- **AC4:** Given the Welcome page loads for an authenticated user, it shows a clear CTA/link to “View Todos.”
  - Jira mapping: EPMCDMETST-79004; exact Jira AC is present.
- **AC5:** Given the Logout page loads after logout, it confirms logout and provides a CTA to Login or Home.
  - Jira mapping: EPMCDMETST-79004; exact Jira AC is present.
- **AC6:** Welcome and Logout copy is concise and consistent across pages.
  - Jira mapping: EPMCDMETST-79004; exact Jira AC is present.
- **AC7:** Given a main page—Login, Welcome, List Todos, or Update Todo—renders, content is contained within a consistent Bootstrap container width.
  - Jira mapping: EPMCDMETST-79005; exact Jira AC is present.
- **AC8:** Headings use consistent hierarchy and spacing, and tables/forms are aligned and responsive for common viewport sizes.
  - Jira mapping: EPMCDMETST-79005; exact Jira AC is present.
- **AC9:** The UI regression checklist covers Header link visibility by auth state, active nav state, Welcome/Logout CTAs, and layout consistency across key pages.
  - Jira mapping: EPMCDMETST-79007 deliverable and description; exact checklist result, execution notes, and screenshots are not yet present.
- **AC10:** Applicable user feedback uses Bootstrap alert styling, and Todo loading, error/retry, and empty states are visibly distinct in the existing page layout.
  - Jira mapping: Epic scope and approved recommendations; exact Epic AC field is **Not Found**.
- **AC11:** Header and navigation shall remain usable at desktop and mobile widths, with keyboard-operable controls and basic accessible labels/focus.
  - Jira mapping: approved recommendation (3); exact Jira AC is **Not Found**.

### Epic/Subtask Coverage Matrix

| Subtask Key | Summary | Status | FR/AC Mapping | Evidence or Blocker |
|---|---|---|---|---|
| EPMCDMETST-79003 | Standardize Header navigation and active state for authenticated vs unauthenticated users | Open | FR2–FR5; AC1–AC3 | Description and Acceptance Criteria are available; comments: none. |
| EPMCDMETST-79004 | Improve Welcome and Logout pages with clear call-to-actions | Open | FR7–FR9; AC4–AC6 | Description and Acceptance Criteria are available; comments: none. |
| EPMCDMETST-79005 | Add consistent page-level layout (container/spacing) across main screens | Open | FR10–FR11; AC7–AC8 | Description and Acceptance Criteria are available; comments: none. |
| EPMCDMETST-79006 | FE: Update Header/Footer components for consistent styling and navigation rules | Open | FR1–FR6; AC1–AC3 | Description and deliverable are available; comments: none; detailed Acceptance Criteria: **Not Found**. |
| EPMCDMETST-79007 | QA: UI regression checklist for navigation and layout consistency | Open | AC9 | Description and deliverable are available; comments: none; checklist execution results/screenshots: **Not Found**. |

## 6. Dependencies

- Existing React/Bootstrap application routes and authentication state.
- Existing Header, Footer, Welcome, Login, Logout, List Todos, and Update Todo components.
- Existing Todo API behavior for list, create, edit, and delete flows.
- Jira Epic and direct-subtask evidence: https://jiraeu.epam.com/browse/EPMCDMETST-79002
- Confluence Gap Analysis: **Not Found** — page content was not supplied.

## 7. Risks

- **R1:** EPMCDMETST-79006 has no detailed Jira Acceptance Criteria; implementation acceptance must use mapped Epic/subtask evidence and approved recommendations.
- **R2:** EPMCDMETST-79007 requires execution notes/screenshots that are not yet present, so checklist execution evidence remains **Not Found**.
- **R3:** The linked Confluence Gap Analysis is unavailable; no Confluence requirements are included or inferred.
- **R4:** Applying “minor” layout improvements may be interpreted inconsistently; implementation must preserve the existing Bootstrap structure and avoid major redesign.
