# Self-Maintenance and Drift Policy

## Canonical sources

When documentation and implementation disagree:

1. `.github/sdlc.config.json` is canonical for commands, step order, code
   paths, integrations, and governance.
2. Agent frontmatter and instructions are canonical for agent behavior.
3. Source code and test files are canonical for application behavior.
4. `docs/<STORY-ID>/state.json` is canonical for a story's effective status.
5. Story documents are the evidence/decision record, not a second execution
   engine.

## Detection

Run before approving architecture/design/verification and after code changes:

```powershell
npm run -s sdlc -- drift EPMCDMETST-70633
npm run -s sdlc -- validate --strict
npm run test:sdlc
```

CI also runs validation and drift. Drift checks:

- Missing repository paths referenced in backticks
- Package scripts referenced as `npm run`
- `**Not Found**` claims contradicted by configured scripts

Validation checks:

- Agent and prompt frontmatter
- Agent names against the central step config
- MCP server registration
- Template availability and required headings
- State/story consistency
- Status-line/state agreement
- Approver presence and stale approvals

The current repository may report historical drift in story documents even
while framework validation passes. Drift and validation are separate checks.

## Targeted update scope

Update only the impacted files:

| Change | Update |
|---|---|
| Add/remove step or agent | Config, agent directory, instructions, lifecycle, inventory |
| Change CLI command | `sdlc.mjs`, tests, config, README/copilot instructions, maintenance |
| Change agent write scope | Agent frontmatter, guard scope, agent contract documentation |
| Change integration | Config, MCP registration, integration instructions/skill, architecture |
| Change package scripts/dependencies | README, copilot instructions, implementation plans, inventory |
| Change application component/API | Component inventory and any affected story evidence |
| Change story document | Story doc only; reopen/approve the owning step if approved |
| Change tests or CI | Inventory, lifecycle, verification evidence, workflow docs |
| Add reusable decision/lesson | Knowledge files only, after approval |

Do not modify requirements meanings during a documentation sync. Requirement
changes must start in the requirements workflow.

## Approved story document workflow

For an approved story document:

1. Report the exact file/line, current statement, evidence, and proposed text.
2. Ask the user to agree to the correction.
3. Reopen the owning step with approver name.
4. Edit only the approved change.
5. Show the changed document.
6. Approve the document again.
7. Reapprove downstream stale approvals in step order.

For unapproved files such as README, central docs, instructions, or draft story
documents, show the proposed text and obtain approval before editing.

## Change history

Maintain project history in `CHANGELOG.md` under `[Unreleased]` or the next
release. Framework behavior changes should add one concise Added/Changed/
Fixed entry. Story-specific changes remain in story documents and implementation
logs.

Each framework documentation update should:

- Add or update the affected central file.
- Update README links if an entry point or file name changes.
- Update the inventory only for added/removed/renamed files.
- Run validation and targeted tests.
- Record unresolved drift as a note on the relevant story step.

## Known limitations

- `drift` is text/reference-based and cannot prove every semantic contradiction.
- `validate` warns or fails based on exact repository structure and frontmatter;
  it does not prove external MCP availability.
- Real backend integration cannot be verified without backend source/runtime.
- Mocked Playwright tests are not real integration evidence.
- Chat handoff behavior is tool/platform dependent and should be verified in
  the target VS Code/Copilot environment.
