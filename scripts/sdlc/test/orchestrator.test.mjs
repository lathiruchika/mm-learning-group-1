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

test('uses configured reliability defaults and permits per-execution overrides', async () => {
  const orchestrator = new AgentOrchestrator({
    agents,
    config: {
      orchestratorReliability: {
        retries: 4,
        retryDelayMs: 1,
        backoffMultiplier: 2,
        timeoutMs: 100,
      },
    },
  });
  assert.equal(orchestrator.reliability.retries, 4);

  const plan = orchestrator.plan('implement', {
    subtasks: [{ id: 'code', request: 'implement code', requiredCapabilities: ['code.implement'] }],
  });
  let attempts = 0;
  const result = await orchestrator.execute(orchestrator.schedule(plan), {
    approvedAgentIds: ['test.code'],
    retries: 1,
    executor: async () => {
      attempts += 1;
      if (attempts === 1) throw Object.assign(new Error('temporary'), { transient: true });
      return { status: 'completed' };
    },
  });
  assert.equal(result.status, 'completed');
  assert.equal(attempts, 2);
});

test('distinguishes transient retries from permanent failures', async () => {
  const orchestrator = new AgentOrchestrator({ agents });
  const plan = orchestrator.plan('implement', {
    subtasks: [{ id: 'code', request: 'implement code', requiredCapabilities: ['code.implement'] }],
  });

  let transientAttempts = 0;
  const transient = await orchestrator.execute(orchestrator.schedule(plan), {
    approvedAgentIds: ['test.code'],
    retries: 2,
    retryDelayMs: 1,
    backoffMultiplier: 2,
    timeoutMs: 100,
    executor: async () => {
      transientAttempts += 1;
      if (transientAttempts < 3) throw Object.assign(new Error('temporary timeout'), { code: 'ETIMEDOUT', transient: true });
      return { status: 'completed' };
    },
  });
  assert.equal(transient.status, 'completed');
  assert.equal(transientAttempts, 3);

  let permanentAttempts = 0;
  const permanent = await orchestrator.execute(orchestrator.schedule(plan), {
    approvedAgentIds: ['test.code'],
    retries: 5,
    executor: async () => {
      permanentAttempts += 1;
      return Promise.reject(Object.assign(new Error('invalid credentials'), { code: 'UNAUTHORIZED' }));
    },
  });
  assert.equal(permanent.status, 'failed');
  assert.equal(permanentAttempts, 1);
});

test('enforces execution timeouts and cancellation', async () => {
  const orchestrator = new AgentOrchestrator({ agents });
  const plan = orchestrator.plan('implement', {
    subtasks: [{ id: 'code', request: 'implement code', requiredCapabilities: ['code.implement'] }],
  });
  const timedOut = await orchestrator.execute(orchestrator.schedule(plan), {
    approvedAgentIds: ['test.code'],
    timeoutMs: 5,
    executor: async () => new Promise((resolve) => setTimeout(() => resolve({ status: 'completed' }), 50)),
  });
  assert.equal(timedOut.status, 'failed');
  assert.match(timedOut.failed[0].responses[0].error, /timed out/i);

  const cancellation = new AbortController();
  const cancelledPromise = orchestrator.execute(orchestrator.schedule(plan), {
    approvedAgentIds: ['test.code'],
    timeoutMs: 100,
    signal: cancellation.signal,
    executor: async () => new Promise((resolve) => setTimeout(() => resolve({ status: 'completed' }), 50)),
  });
  cancellation.abort();
  const cancelled = await cancelledPromise;
  assert.equal(cancelled.status, 'failed');
  assert.match(cancelled.failed[0].responses[0].error, /cancel/i);
});

test('runs health checks before agent execution', async () => {
  const orchestrator = new AgentOrchestrator({ agents });
  const plan = orchestrator.plan('implement', {
    subtasks: [{ id: 'code', request: 'implement code', requiredCapabilities: ['code.implement'] }],
  });
  let executed = false;
  const unhealthy = await orchestrator.execute(orchestrator.schedule(plan), {
    approvedAgentIds: ['test.code'],
    timeoutMs: 100,
    healthCheck: async () => { throw new Error('agent unavailable'); },
    executor: async () => { executed = true; return { status: 'completed' }; },
  });
  assert.equal(executed, false);
  assert.equal(unhealthy.status, 'failed');
  assert.equal(unhealthy.failed[0].responses[0].kind, 'health_check');
});

test('checkpoints completed tasks and resumes partial execution without repeats', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'orchestrator-resume-'));
  const memoryStore = new MemoryStore({ root });
  const orchestrator = new AgentOrchestrator({ agents, memoryStore });
  const plan = orchestrator.plan('implement and verify', {
    subtasks: [
      { id: 'code', request: 'implement code', requiredCapabilities: ['code.implement'] },
      { id: 'verify', request: 'verify tests', requiredCapabilities: ['verification.test'] },
    ],
  });
  let calls = 0;
  const partial = await orchestrator.execute(orchestrator.schedule(plan), {
    approvedAgentIds: ['test.code', 'test.verify'],
    resume: true,
    retries: 0,
    executor: async ({ agent }) => {
      calls += 1;
      if (agent.id === 'test.verify') throw Object.assign(new Error('temporary failure'), { transient: true });
      return { status: 'completed' };
    },
  });
  assert.equal(partial.status, 'partial');
  assert.equal(calls, 2);

  calls = 0;
  const resumed = await orchestrator.execute(orchestrator.schedule(plan), {
    approvedAgentIds: ['test.code', 'test.verify'],
    resume: true,
    executor: async () => {
      calls += 1;
      return { status: 'completed' };
    },
  });
  assert.equal(resumed.status, 'completed');
  assert.equal(calls, 1);
});

test('isolates failed tasks and blocks dependent tasks while allowing independent work', async () => {
  const orchestrator = new AgentOrchestrator({ agents });
  const plan = orchestrator.plan('implement', {
    subtasks: [
      { id: 'code', request: 'implement code', requiredCapabilities: ['code.implement'] },
      { id: 'verify', request: 'verify tests', requiredCapabilities: ['verification.test'], dependencies: ['code'] },
    ],
    dependencies: { code: [], verify: ['code'] },
  });
  const schedule = orchestrator.schedule(plan);
  const result = await orchestrator.execute(schedule, {
    approvedAgentIds: ['test.code', 'test.verify'],
    mode: 'sequential',
    executor: async ({ agent }) => {
      if (agent.id === 'test.code') throw new Error('authorization failed');
      return { status: 'completed' };
    },
  });
  assert.equal(result.status, 'failed');
  assert.equal(result.failed[0].responses[0].status, 'failed');
  assert.equal(result.failed.some((item) => item.responses.some((response) => response.status === 'blocked')), true);
});

test('idempotency keys reuse completed task output and isolate repeated submissions', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'orchestrator-idempotency-'));
  const memoryStore = new MemoryStore({ root });
  const orchestrator = new AgentOrchestrator({ agents, memoryStore });
  const plan = orchestrator.plan('implement', {
    subtasks: [{ id: 'code', request: 'implement code', requiredCapabilities: ['code.implement'] }],
  });
  let calls = 0;
  const first = await orchestrator.execute(orchestrator.schedule(plan), {
    approvedAgentIds: ['test.code'],
    idempotencyKey: 'submission-1',
    executor: async () => {
      calls += 1;
      return { status: 'completed', value: 'created-once' };
    },
  });
  assert.equal(first.status, 'completed');
  assert.equal(calls, 1);

  const repeated = await orchestrator.execute(orchestrator.schedule(plan), {
    approvedAgentIds: ['test.code'],
    idempotencyKey: 'submission-1',
    executor: async () => {
      calls += 1;
      return { status: 'completed', value: 'must-not-run' };
    },
  });
  assert.equal(repeated.status, 'completed');
  assert.equal(calls, 1);
  assert.equal(repeated.completed[0].agents[0].response.value, 'created-once');

  const differentKey = await orchestrator.execute(orchestrator.schedule(plan), {
    approvedAgentIds: ['test.code'],
    idempotencyKey: 'submission-2',
    executor: async () => {
      calls += 1;
      return { status: 'completed', value: 'created-for-new-key' };
    },
  });
  assert.equal(differentKey.status, 'completed');
  assert.equal(calls, 2);
});
