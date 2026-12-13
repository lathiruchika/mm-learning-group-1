---
description: "Continue a story with the next SDLC step."
agent: "SDLC Orchestrator"
argument-hint: "Story ID"
---
Continue story ${input:storyId:Story ID}.

Run `npm run -s sdlc -- next <ID>`. If the next step is ready, hand off to its
agent (or delegate to it as a subagent if available) with the story ID. If it
is not ready, explain the blocker and what I must do to clear it.
