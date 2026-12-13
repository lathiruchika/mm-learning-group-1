---
description: "Show where a story is in the SDLC, why, and which agent runs next."
agent: "SDLC Orchestrator"
argument-hint: "Story ID (optional)"
---
Report the SDLC status for story ${input:storyId:Story ID, or leave empty for all stories}.

Run `npm run -s sdlc -- status` (with the ID if given) and
`npm run -s sdlc -- drift`. Summarize each story's current step, stale or
blocked steps with reasons, and drift. Recommend the single next action and
the agent to use. Do not change any files or state.
