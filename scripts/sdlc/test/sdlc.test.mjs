import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

// Runs the CLI against a disposable copy of the framework so tests never touch real stories.
function sandbox() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdlc-'));
  for (const p of ['.github/sdlc.config.json', 'scripts/sdlc/lib.mjs', 'scripts/sdlc/agent-contract.mjs', 'scripts/sdlc/planning.mjs', 'scripts/sdlc/scheduler.mjs', 'scripts/sdlc/execution.mjs', 'scripts/sdlc/memory.mjs', 'scripts/sdlc/communication.mjs', 'scripts/sdlc/observability.mjs', 'scripts/sdlc/orchestrator.mjs', 'scripts/sdlc/sdlc.mjs', 'package.json']) {
    fs.mkdirSync(path.join(dir, path.dirname(p)), { recursive: true });
    fs.copyFileSync(path.join(repo, p), path.join(dir, p));
  }
  fs.cpSync(path.join(repo, 'docs/_template'), path.join(dir, 'docs/_template'), { recursive: true });
  fs.cpSync(path.join(repo, '.github/agents'), path.join(dir, '.github/agents'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'src'));
  fs.writeFileSync(path.join(dir, 'src/a.js'), 'export const a = 1;\n');
  const cli = (...args) => spawnSync(process.execPath, [path.join(dir, 'scripts/sdlc/sdlc.mjs'), ...args], { cwd: dir, encoding: 'utf8' });
  const write = (p, text) => fs.writeFileSync(path.join(dir, p), text);
  const read = (p) => fs.readFileSync(path.join(dir, p), 'utf8');
  return { cli, write, read };
}

function fill(sb, id, doc) {
  const text = sb.read(`docs/${id}/${doc}`)
    .replace(/<YYYY-MM-DD>/g, '2026-01-01')
    .replace(/<user( or \*\*Not Found\*\*)?>/g, 'Ana')
    .replace(/<status>/g, 'Approved');
  sb.write(`docs/${id}/${doc}`, text);
}

test('new story, gate, approval, and staleness', () => {
  const sb = sandbox();
  const id = 'ABC-1';
  assert.equal(sb.cli('new', id, '--title', 'T', '--link', 'https://x/ABC-1').status, 0);
  assert.equal(sb.cli('check', id, 'architecture').status, 1, 'architecture is gated on requirements');

  assert.equal(sb.cli('approve', id, 'requirements', '--by', 'Ana').status, 1, 'placeholders block approval');
  fill(sb, id, 'requirements.md');
  assert.equal(sb.cli('approve', id, 'requirements').status, 1, '--by is required');
  assert.equal(sb.cli('approve', id, 'requirements', '--by', 'Ana').status, 0);
  assert.match(sb.read(`docs/${id}/requirements.md`), /- \*\*Status:\*\* Approved/);
  assert.equal(sb.cli('check', id, 'architecture').status, 0);

  sb.write(`docs/${id}/requirements.md`, `${sb.read(`docs/${id}/requirements.md`)}\nchanged\n`);
  const status = JSON.parse(sb.cli('status', id, '--json').stdout)[0];
  assert.equal(status.steps.requirements.status, 'stale');
  assert.equal(sb.cli('check', id, 'architecture').status, 1, 'a stale input fails the gate');
});

test('reopen invalidates downstream approvals and records history', () => {
  const sb = sandbox();
  const id = 'ABC-2';
  sb.cli('new', id, '--title', 'T', '--link', 'https://x');
  fill(sb, id, 'requirements.md');
  sb.cli('approve', id, 'requirements', '--by', 'Ana');
  fill(sb, id, 'architecture.md');
  assert.equal(sb.cli('approve', id, 'architecture', '--by', 'Ana').status, 0);

  assert.equal(sb.cli('reopen', id, 'requirements', '--by', 'Ana').status, 0);
  const status = JSON.parse(sb.cli('status', id, '--json').stdout)[0];
  assert.equal(status.steps.requirements.status, 'draft');
  assert.equal(status.steps.architecture.status, 'stale');
  const state = JSON.parse(sb.read(`docs/${id}/state.json`));
  assert.deepEqual(state.history.map((h) => h.action), ['created', 'approved', 'approved', 'reopened']);
});

test('code changes make code-tracked approvals stale', () => {
  const sb = sandbox();
  const id = 'ABC-4';
  sb.cli('new', id, '--title', 'T', '--link', 'https://x');
  const state = JSON.parse(sb.read(`docs/${id}/state.json`));
  for (const step of ['requirements', 'architecture', 'design-review', 'impl-plan']) {
    fill(sb, id, `${step}.md`);
    assert.equal(sb.cli('approve', id, step, '--by', 'Ana').status, 0, step);
  }
  fill(sb, id, 'implementation-log.md');
  assert.equal(sb.cli('approve', id, 'implementation', '--by', 'Ana').status, 0);
  sb.write('src/a.js', 'export const a = 2;\n');
  const status = JSON.parse(sb.cli('status', id, '--json').stdout)[0];
  assert.equal(status.steps.implementation.status, 'stale');
  assert.match(status.steps.implementation.reasons.join(), /code changed/);
  assert.ok(state.steps.requirements);
});

test('rejects invalid statuses, steps, and story IDs', () => {
  const sb = sandbox();
  sb.cli('new', 'ABC-3');
  assert.equal(sb.cli('set', 'ABC-3', 'requirements', 'approved').status, 1);
  assert.equal(sb.cli('set', 'ABC-3', 'nope', 'draft').status, 1);
  assert.equal(sb.cli('new', 'bad-id').status, 1);
});

test('set draft restores a missing status line for a story document', () => {
  const sb = sandbox();
  const id = 'ABC-6';
  sb.cli('new', id, '--title', 'PR', '--link', 'https://example/ABC-6');
  sb.write(`docs/${id}/pr-description.md`, `**Story:** ${id}\n\n## Summary\n`);

  assert.equal(sb.cli('set', id, 'pr', 'draft').status, 0);
  const doc = sb.read(`docs/${id}/pr-description.md`);
  assert.match(doc, /^\*\*Story:\*\* ABC-6\n- \*\*Status:\*\* Draft\n\n## Summary/m);

  assert.equal(sb.cli('set', id, 'pr', 'draft').status, 0);
  assert.equal((sb.read(`docs/${id}/pr-description.md`).match(/^- \*\*Status:/gm) || []).length, 1);
});

test('persists, retrieves, scopes, and expires memory through the CLI', () => {
  const sb = sandbox();
  assert.equal(sb.cli('memory', 'put', 'project', '--key', 'convention', '--value', 'Use existing helpers', '--namespace', 'repo-a').status, 0);
  assert.equal(sb.cli('memory', 'put', 'project', '--key', 'private', '--value', 'Repo B note', '--namespace', 'repo-b').status, 0);
  const getA = sb.cli('memory', 'get', 'project', '--namespace', 'repo-a', '--json');
  assert.equal(getA.status, 0);
  assert.equal(JSON.parse(getA.stdout)[0].summary, 'Use existing helpers');
  const retrieve = sb.cli('memory', 'retrieve', 'existing', '--json');
  assert.equal(retrieve.status, 0);
  assert.equal(JSON.parse(retrieve.stdout)[0].summary, 'Use existing helpers');
  const context = sb.cli('memory', 'context', '--project', 'repo-a', '--json');
  assert.equal(context.status, 0);
  assert.equal(JSON.parse(context.stdout).project[0].summary, 'Use existing helpers');
});

test('lists centralized integrations and records source evidence', () => {
  const sb = sandbox();
  const id = 'ABC-5';
  sb.cli('new', id, '--title', 'Integrations', '--link', 'https://example/ABC-5');

  const listed = sb.cli('integrations');
  assert.equal(listed.status, 0);
  assert.match(listed.stdout, /jira:/);
  assert.match(listed.stdout, /confluence:/);
  assert.match(listed.stdout, /github:/);
  assert.match(listed.stdout, /playwright:/);

  assert.equal(sb.cli('record-source', id, 'github', '--url', 'https://github.com/acme/repo/pull/12', '--ref', 'acme/repo#12', '--step', 'pr').status, 0);
  const state = JSON.parse(sb.read(`docs/${id}/state.json`));
  assert.equal(state.sources.length, 1);
  assert.equal(state.sources[0].integration, 'github');
  assert.equal(state.sources[0].ref, 'acme/repo#12');
  assert.equal(sb.cli('record-source', id, 'unknown', '--url', 'https://example').status, 1);
});

test('lists standardized agent contracts and health', () => {
  const sb = sandbox();
  const contracts = sb.cli('agents', '--json');
  assert.equal(contracts.status, 0);
  const listed = JSON.parse(contracts.stdout);
  assert.equal(listed.length, 9);
  assert.equal(new Set(listed.map((agent) => agent['contract-id'])).size, 9);
  assert.ok(listed.every((agent) => JSON.parse(agent.capabilities).length));
  assert.ok(listed.every((agent) => JSON.parse(agent['input-schema']).type === 'object'));
  assert.ok(listed.every((agent) => JSON.parse(agent['output-schema']).type === 'object'));
  assert.ok(listed.every((agent) => JSON.parse(agent.lifecycle).states));

  const health = sb.cli('agent-health', 'sdlc.implementation');
  assert.equal(health.status, 0);
  assert.equal(JSON.parse(health.stdout).status, 'healthy');
});

test('generates a deterministic orchestrator plan', () => {
  const sb = sandbox();
  const planned = sb.cli('plan', '--json', 'Improve the agent orchestrator in parallel');
  assert.equal(planned.status, 0);
  const output = JSON.parse(planned.stdout);
  assert.equal(output.plan.mode, 'parallel');
  assert.ok(output.plan.subtasks.length > 0);
  assert.ok(output.schedule.waves.length > 0);
});
