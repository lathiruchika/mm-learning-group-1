import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MemoryStore } from '../memory.mjs';

function tempStore(now) {
  return new MemoryStore({ root: fs.mkdtempSync(path.join(os.tmpdir(), 'sdlc-memory-')), now });
}

test('stores isolated scopes and versions updates', () => {
  const now = () => new Date('2026-12-14T12:00:00.000Z');
  const store = tempStore(now);
  store.put({ scope: 'project', namespace: 'repo-a', key: 'decision', content: 'Use REST', tags: ['api'] });
  const second = store.put({ scope: 'project', namespace: 'repo-a', key: 'decision', content: 'Use GraphQL', tags: ['api'] });
  store.put({ scope: 'project', namespace: 'repo-b', key: 'decision', content: 'Private project note' });

  assert.equal(second.version, 2);
  assert.equal(second.versions[0].content, 'Use REST');
  assert.deepEqual(store.get('project', { namespace: 'repo-a', key: 'decision' }).map((entry) => entry.content), ['Use GraphQL']);
  assert.deepEqual(store.get('project', { namespace: 'repo-b', key: 'decision' }).map((entry) => entry.content), ['Private project note']);
});

test('retrieval ranks relevant summaries and expires records', () => {
  let now = new Date('2026-12-14T12:00:00.000Z');
  const store = tempStore(() => now);
  store.put({ scope: 'task', namespace: 'task-1', key: 'auth', content: 'Authentication implementation notes', tags: ['security'] });
  store.put({ scope: 'task', namespace: 'task-1', key: 'short-lived', content: 'Temporary note', ttlSeconds: 60 });

  assert.equal(store.retrieve({ query: 'authentication', scopes: ['task'] })[0].key, 'auth');
  now = new Date('2026-12-14T12:02:00.000Z');
  assert.equal(store.get('task', { namespace: 'task-1', key: 'short-lived' }).length, 0);
  assert.equal(store.prune('task'), 1);
});

test('buildContext returns scoped summaries and execution history', () => {
  const store = tempStore(() => new Date('2026-12-14T12:00:00.000Z'));
  store.put({ scope: 'user', namespace: 'ana', key: 'preference', content: 'Prefer concise summaries' });
  store.put({ scope: 'agent', namespace: 'reviewer', key: 'review-style', content: 'Check security and errors' });
  store.recordExecution({
    workflowId: 'STORY-1',
    taskId: 'task-1',
    agentId: 'reviewer',
    status: 'completed',
    summary: 'Review completed',
  });

  const context = store.buildContext({
    projectId: 'repo',
    userId: 'ana',
    workflowId: 'STORY-1',
    taskId: 'task-1',
    agentId: 'reviewer',
  });
  assert.equal(context.user[0].summary, 'Prefer concise summaries');
  assert.equal(context.agent[0].summary, 'Check security and errors');
  assert.equal(context.historical[0].summary, 'Review completed');
});
