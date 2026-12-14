import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AgentOrchestrator } from '../orchestrator.mjs';
import { MemoryStore } from '../memory.mjs';

const agents = [
  { 'contract-id': 'test.plan', name: 'Planner', description: 'Break work into plans', capabilities: ['plan.decompose'], status: 'healthy', configuration: { humanApprovalRequired: false }, outputSchema: { type: 'object', required: ['status'], properties: { status: { type: 'string' } } } },
  { 'contract-id': 'test.code', name: 'Coder', description: 'Implement code', capabilities: ['code.implement'], status: 'healthy', configuration: { humanApprovalRequired: false }, outputSchema: { type: 'object', required: ['status'], properties: { status: { type: 'string' } } } },
  { 'contract-id': 'test.verify', name: 'Verifier', description: 'Verify tests', capabilities: ['verification.test'], status: 'healthy', configuration: { humanApprovalRequired: false }, outputSchema: { type: 'object', required: ['status'], properties: { status: { type: 'string' } } } },
];

test('discovers and registers agents deterministically', () => {
  const orchestrator = new AgentOrchestrator({ agents });
  assert.deepEqual(orchestrator.registry.map((agent) => agent['contract-id']), ['test.plan', 'test.code', 'test.verify']);
  orchestrator.register({ 'contract-id': 'test.alpha', name: 'Alpha', capabilities: ['code.validate'], status: 'healthy' });
  assert.deepEqual(orchestrator.registry.map((agent) => agent['contract-id']), ['test.alpha', 'test.code', 'test.plan', 'test.verify']);
});

test('plans subtasks with explicit dependencies and sequential or parallel waves', () => {
  const orchestrator = new AgentOrchestrator({ agents });
  const sequential = orchestrator.plan('plan implement and verify', {
    subtasks: [
      { id: 'plan', request: 'create plan', requiredCapabilities: ['plan.decompose'] },
      { id: 'code', request: 'implement code', requiredCapabilities: ['code.implement'] },
    ],
    mode: 'sequential',
  });
  assert.deepEqual(sequential.subtasks[1].dependencies, ['plan']);
  assert.equal(orchestrator.schedule(sequential).waves.length, 2);

  const parallel = orchestrator.plan('verify code', {
    subtasks: [
      { id: 'code', request: 'implement code', requiredCapabilities: ['code.implement'] },
      { id: 'verify', request: 'verify tests', requiredCapabilities: ['verification.test'] },
    ],
    dependencies: { code: [], verify: [] },
    mode: 'parallel',
  });
  assert.equal(orchestrator.schedule(parallel).waves.length, 1);
  assert.equal(orchestrator.schedule(parallel).waves[0].length, 2);
});

test('rejects unknown dependencies and dependency cycles', () => {
  const orchestrator = new AgentOrchestrator({ agents });
  const badPlan = orchestrator.plan('work', { subtasks: [{ id: 'a', request: 'work', requiredCapabilities: [] }], dependencies: { a: ['missing'] } });
  assert.throws(() => orchestrator.schedule(badPlan), /unknown dependency/);

  const cycle = orchestrator.plan('work', {
    subtasks: [
      { id: 'a', request: 'work', requiredCapabilities: [] },
      { id: 'b', request: 'work', requiredCapabilities: [] },
    ],
    dependencies: { a: ['b'], b: ['a'] },
  });
  assert.throws(() => orchestrator.schedule(cycle), /dependency cycle/);
});

test('executes parallel work, validates output, retries, and consolidates failures', async () => {
  const memoryStore = new MemoryStore({ root: fs.mkdtempSync(path.join(os.tmpdir(), 'orchestrator-execute-')) });
  const orchestrator = new AgentOrchestrator({ agents, memoryStore });
  const plan = orchestrator.plan('implement and verify', {
    subtasks: [
      { id: 'code', request: 'implement code', requiredCapabilities: ['code.implement'] },
      { id: 'verify', request: 'verify tests', requiredCapabilities: ['verification.test'] },
    ],
  });
  const schedule = orchestrator.schedule(plan);
  let attempts = 0;
  const result = await orchestrator.execute(schedule, {
    approvedAgentIds: ['test.code', 'test.verify'],
    retries: 1,
    executor: async ({ agent }) => {
      attempts += 1;
      if (agent.id === 'test.verify' && attempts === 1) throw new Error('temporary failure');
      return { status: 'completed' };
    },
  });
  assert.equal(result.status, 'completed');
  assert.equal(result.completed.length, 2);

  const invalid = await orchestrator.execute(orchestrator.schedule(orchestrator.plan('implement', {
    subtasks: [{ id: 'code', request: 'implement code', requiredCapabilities: ['code.implement'] }],
  })), {
    approvedAgentIds: ['test.code'],
    executor: async () => ({ wrong: true }),
  });
  assert.equal(invalid.status, 'failed');
  assert.match(invalid.failed[0].responses[0].error, /invalid agent output/);
});

test('passes summarized context to executors and records execution summaries', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'orchestrator-memory-'));
  const memoryStore = new MemoryStore({ root });
  memoryStore.put({ scope: 'project', namespace: 'repo', key: 'convention', content: 'Use existing helpers' });
  const orchestrator = new AgentOrchestrator({ agents, memoryStore });
  const plan = orchestrator.plan('implement', {
    subtasks: [{ id: 'code', request: 'implement code', requiredCapabilities: ['code.implement'], metadata: { projectId: 'repo', storyId: 'STORY-1' } }],
  });
  let received;
  const result = await orchestrator.execute(orchestrator.schedule(plan), {
    approvedAgentIds: ['test.code'],
    executor: async ({ context }) => {
      received = context;
      return { status: 'completed' };
    },
  });
  assert.equal(result.status, 'completed');
  assert.equal(received.project[0].summary, 'Use existing helpers');
  assert.equal(memoryStore.retrieve({ scopes: ['historical'], query: 'completed' }).length, 1);
});

test('permission failures are deterministic and no agent is executed', async () => {
  const memoryStore = new MemoryStore({ root: fs.mkdtempSync(path.join(os.tmpdir(), 'orchestrator-permission-')) });
  const orchestrator = new AgentOrchestrator({ agents: agents.map((agent) => (
    agent['contract-id'] === 'test.code'
      ? { ...agent, configuration: { humanApprovalRequired: true } }
      : agent
  )), memoryStore });
  const plan = orchestrator.plan('implement', {
    subtasks: [{ id: 'code', request: 'implement code', requiredCapabilities: ['code.implement'] }],
  });
  const schedule = orchestrator.schedule(plan);
  let called = false;
  const result = await orchestrator.execute(schedule, {
    executor: async () => { called = true; return { status: 'completed' }; },
  });
  assert.equal(called, false);
  assert.equal(result.status, 'failed');
  assert.equal(result.failed[0].responses[0].status, 'blocked');
});
