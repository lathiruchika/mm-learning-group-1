import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ObservabilityStore } from '../observability.mjs';

function tempStore() {
  let current = new Date('2026-12-14T12:00:00.000Z');
  return {
    store: new ObservabilityStore({
      root: fs.mkdtempSync(path.join(os.tmpdir(), 'sdlc-observability-')),
      now: () => current,
    }),
  };
}

test('records distributed spans, structured logs, and execution metrics', () => {
  const { store } = tempStore();
  const traceId = store.traceId();
  const workflow = store.startSpan({
    traceId,
    kind: 'workflow',
    name: 'workflow.execution',
    workflowId: 'STORY-1',
    frameworkVersion: '1.2.0',
  });
  const agent = store.startSpan({
    traceId,
    parentSpanId: workflow.spanId,
    kind: 'agent',
    name: 'agent:test',
    workflowId: 'STORY-1',
    taskId: 'task-1',
    agentId: 'test.agent',
    frameworkVersion: '1.2.0',
  });
  store.log({
    level: 'info',
    event: 'agent.completed',
    traceId,
    spanId: agent.spanId,
    workflowId: 'STORY-1',
    taskId: 'task-1',
    agentId: 'test.agent',
    frameworkVersion: '1.2.0',
    message: 'Agent execution completed',
  });
  store.endSpan(agent, {
    status: 'completed',
    retries: 2,
    inputTokens: 100,
    outputTokens: 40,
    model: 'test-model',
    toolCalls: 3,
    costUsd: 0.004,
    outputQuality: 0.9,
    accuracy: 0.95,
    reliability: 0.98,
    taskCompletion: 1,
  });
  store.endSpan(workflow, { status: 'completed', taskCompletion: 1 });

  assert.equal(store.readJsonl('logs.jsonl').length, 1);
  assert.equal(store.readJsonl('spans.jsonl').length, 4);
  assert.equal(store.readJsonl('metrics.jsonl').length, 2);
  const report = store.report();
  assert.equal(report.totals.executions, 2);
  assert.equal(report.totals.inputTokens, 100);
  assert.equal(report.totals.outputTokens, 40);
  assert.equal(report.totals.toolCalls, 3);
  assert.equal(report.totals.retries, 2);
  assert.equal(report.modelUsage['test-model'], 1);
  assert.equal(report.byFrameworkVersion[0].frameworkVersion, '1.2.0');
});

test('aggregates workflow and framework comparisons', () => {
  const { store } = tempStore();
  store.endSpan(store.startSpan({
    traceId: store.traceId(),
    name: 'agent:a',
    kind: 'agent',
    workflowId: 'STORY-A',
    taskId: 'one',
    agentId: 'agent.a',
    frameworkVersion: '1.0.0',
  }), { status: 'completed', retries: 1, totalTokens: 10, toolCalls: 1, costUsd: 0.1, outputQuality: 0.8 });
  store.endSpan(store.startSpan({
    traceId: store.traceId(),
    name: 'agent:b',
    kind: 'agent',
    workflowId: 'STORY-B',
    taskId: 'two',
    agentId: 'agent.b',
    frameworkVersion: '2.0.0',
  }), { status: 'failed', retries: 3, inputTokens: 20, outputTokens: 5, toolCalls: 2, costUsd: 0.2, outputQuality: 0.4 });

  const report = store.report();
  assert.equal(report.byWorkflow.length, 2);
  assert.equal(report.byFrameworkVersion.length, 2);
  assert.equal(report.totals.failed, 1);
  assert.equal(report.totals.retries, 4);
  assert.equal(report.totals.taskCompletionRate, 0.5);
  assert.deepEqual(store.report({ frameworkVersion: '2.0.0' }).byWorkflow.map((item) => item.workflowId), ['STORY-B']);
});
