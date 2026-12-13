---
description: "Start a new user story in the agentic SDLC (Step 1: requirements)."
agent: "Github Requirements Analyst"
argument-hint: "JIRA/Confluence URL, file path, or pasted story text"
---
Start a new story with the agentic SDLC workflow.

Story source: ${input:story:JIRA/Confluence URL, file path, or pasted text}

Read the story, confirm the story ID, create the story folder with
`npm run -s sdlc -- new`, ask your clarifying questions, and draft
`requirements.md`. Do not approve or commit until I approve.
