# Story Template

Do not copy this folder by hand. Create a story with:

```
npm run -s sdlc -- new <STORY-ID> --title "<title>" --link <tracker URL>
```

This copies every template except this README into `docs/<STORY-ID>/`, fills
in the story ID, and creates `state.json`. Replace the remaining `<...>`
placeholders (or mark them **Not Found**); `approve` refuses documents that
still contain them. See `.github/instructions/sdlc-workflow.instructions.md`
for the workflow and the agent that owns each file.
