import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { globToRegExp } from '../lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const guard = path.join(root, 'scripts', 'sdlc', 'hooks', 'guard.mjs');

function run(event, ...args) {
  const res = spawnSync(process.execPath, [guard, ...args], { input: JSON.stringify(event), cwd: root, encoding: 'utf8' });
  assert.equal(res.status, 0, res.stderr);
  return JSON.parse(res.stdout || '{}');
}

const shell = (command) => ({ toolName: 'powershell', toolArgs: { command } });
const edit = (p, text = 'x') => ({ toolName: 'edit', toolArgs: { path: p, old_str: 'a', new_str: text } });

test('blocks destructive git commands', () => {
  for (const cmd of ['git push --force origin main', 'git reset --hard HEAD~1', 'git clean -fd', 'npm audit fix', 'git commit --no-verify -m "x"']) {
    assert.equal(run(shell(cmd)).permissionDecision, 'deny', cmd);
  }
});

test('requires the Copilot trailer on inline commit messages', () => {
  assert.equal(run(shell('git commit -m "docs: x"')).permissionDecision, 'deny');
  const ok = run(shell('git commit -m "docs: x" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"'));
  assert.equal(ok.permissionDecision, undefined);
});

test('allows ordinary commands and reads', () => {
  assert.deepEqual(run(shell('npm test')), {});
  assert.deepEqual(run({ toolName: 'view', toolArgs: { path: 'docs/x/state.json' } }), {});
});

test('blocks secrets in edits and commands', () => {
  const token = `ghp_${'a'.repeat(36)}`;
  assert.equal(run(edit('src/x.js', `const t = "${token}";`)).permissionDecision, 'deny');
  assert.equal(run(shell(`curl -H "Authorization: ${token}"`)).permissionDecision, 'deny');
  assert.deepEqual(run(edit('src/x.js', 'if (password === "dummy") {}')), {});
});

test('blocks direct state.json edits', () => {
  assert.equal(run(edit('docs/ABC-1/state.json')).permissionDecision, 'deny');
});

test('enforces --allow scopes, including apply_patch paths', () => {
  assert.deepEqual(run(edit('docs/ABC-1/review.md'), '--allow', 'docs/*/review.md'), {});
  assert.equal(run(edit('src/App.jsx'), '--allow', 'docs/*/review.md').permissionDecision, 'deny');
  const patch = { toolName: 'apply_patch', toolArgs: { input: '*** Begin Patch\n*** Update File: src/App.jsx\n*** End Patch' } };
  assert.equal(run(patch, '--allow', 'docs/*/review.md').permissionDecision, 'deny');
});

test('accepts VS Code-compatible payloads', () => {
  const res = run({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'git reset --hard' } });
  assert.equal(res.permissionDecision, 'deny');
});

test('fails open on malformed input', () => {
  const res = spawnSync(process.execPath, [guard], { input: 'not json', cwd: root, encoding: 'utf8' });
  assert.equal(res.status, 0);
  assert.equal(res.stdout, '{}');
});

test('glob matching', () => {
  assert.ok(globToRegExp('src/**').test('src/components/a.jsx'));
  assert.ok(globToRegExp('docs/*/review.md').test('docs/ABC-1/review.md'));
  assert.ok(!globToRegExp('docs/*/review.md').test('docs/ABC-1/sub/review.md'));
});
