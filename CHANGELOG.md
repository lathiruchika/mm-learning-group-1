# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- Central documentation for the implemented Agentic SDLC framework, including
  architecture, agent contracts, lifecycle, configuration, file inventory,
  and drift/self-maintenance procedures.
- Agentic SDLC framework: eight step agents plus the SDLC Orchestrator, shared
  workflow instructions, repository-wide Copilot instructions, prompts
  (`/new-story`, `/sdlc-status`, `/sdlc-next`, `/sync-docs`), and the
  `documentation-sync` skill.
- `npm run sdlc` CLI (`scripts/sdlc/`) for story state, approval gates,
  stale-approval detection, documentation drift, and framework validation.
- Copilot hooks for session context and a pre-tool guard (destructive commands,
  secrets, commit trailer, approved-document and per-agent edit scopes).
- Project configuration in `.github/sdlc.config.json`, story `state.json`,
  implementation-log template, and the cross-story knowledge base in
  `docs/_knowledge/`.
- CI quality gates, CODEOWNERS, and a pull request template.

### Changed
- Story documents moved to `docs/<STORY-ID>/`; the Jira MCP server
  configuration is committed and pinned to `mcp-atlassian==0.24.10`.
- EPMCDMETST-70633: improved Todo create/edit form validation with accessible
  inline errors, edit-load gating and retry, generic API failure feedback, and
  retained form values after failed save attempts.
- SDLC CLI draft status setting restores a missing status line for recognized
  story documents.
- EPMCDMETST-70633: updated dependencies and CI Node version to address
  high and critical audit findings; retained five moderate findings for review.
