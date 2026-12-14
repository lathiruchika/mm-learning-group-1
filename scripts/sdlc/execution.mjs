function validateValue(value, schema, label, errors) {
  if (!schema || typeof schema !== 'object') return;
  if (schema.type === 'object' && (typeof value !== 'object' || value === null || Array.isArray(value))) {
    errors.push(`${label} must be an object`);
    return;
  }
  if (schema.type === 'array' && !Array.isArray(value)) {
    errors.push(`${label} must be an array`);
    return;
  }
  if (schema.type === 'string' && typeof value !== 'string') errors.push(`${label} must be a string`);
  if (schema.type === 'number' && typeof value !== 'number') errors.push(`${label} must be a number`);
  if (schema.type === 'boolean' && typeof value !== 'boolean') errors.push(`${label} must be a boolean`);
  if (schema.required && Array.isArray(schema.required) && typeof value === 'object' && value !== null) {
    for (const key of schema.required) {
      if (!(key in value)) errors.push(`${label}.${key} is required`);
    }
  }
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${label} is not an allowed value`);
}

import { summarizeValue } from './memory.mjs';
import { createAgentMessage, createStructuredResponse, validateAgentMessage } from './communication.mjs';
import fs from 'node:fs';
import path from 'node:path';

function frameworkVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    return pkg.version || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

function telemetryFor(response) {
  if (!response || typeof response !== 'object') return {};
  const telemetry = response.observability || response.telemetry || response.metrics || {};
  const usage = telemetry.usage || response.usage || {};
  const evaluation = telemetry.evaluation || response.evaluation || {};
  return {
    inputTokens: Number(usage.inputTokens ?? usage.promptTokens ?? 0),
    outputTokens: Number(usage.outputTokens ?? usage.completionTokens ?? 0),
    model: telemetry.model || response.model || null,
    toolCalls: Number(telemetry.toolCalls ?? response.toolCalls ?? 0),
    costUsd: Number(telemetry.costUsd ?? response.costUsd ?? telemetry.cost ?? 0),
    outputQuality: telemetry.outputQuality ?? telemetry.quality ?? response.outputQuality ?? response.quality,
    accuracy: evaluation.accuracy ?? telemetry.accuracy,
    reliability: evaluation.reliability ?? telemetry.reliability,
    taskCompletion: evaluation.taskCompletion ?? telemetry.taskCompletion,
  };
}

const PERMANENT_ERROR_CODES = new Set([
  'PERMANENT',
  'INVALID_AGENT_OUTPUT',
  'HUMAN_APPROVAL_REQUIRED',
  'AGENT_NOT_FOUND',
  'TOOL_NOT_AUTHORIZED',
  'AUTHENTICATION_FAILED',
  'UNAUTHORIZED',
  'FORBIDDEN',
]);

export function classifyFailure(error) {
  if (!error) return 'permanent';
  if (typeof error === 'object' && (error.permanent === true || error.transient === false)) return 'permanent';
  const code = typeof error === 'object'
    ? String(error.code || error.errorCode || '').toUpperCase()
    : '';
  if (PERMANENT_ERROR_CODES.has(code)) return 'permanent';
  if (typeof error === 'object' && error.transient === true) return 'transient';
  const text = typeof error === 'object'
    ? String(error.message || error.error || '')
    : String(error);
  if (/\b(temporary|transient|timeout|timed out|econnreset|econnrefused|enotfound|eai_again|network|429|408|500|502|503|504)\b/i.test(text)) return 'transient';
  return 'permanent';
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function withTimeout(promise, timeoutMs, signal) {
  if (signal?.aborted) throw Object.assign(new Error('Workflow cancelled'), { code: 'CANCELLED' });
  let timer;
  let cancelListener;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('Agent execution timed out'), { code: 'ETIMEDOUT', transient: true })), timeoutMs);
    if (signal) {
      cancelListener = () => reject(Object.assign(new Error('Workflow cancelled'), { code: 'CANCELLED' }));
      signal.addEventListener('abort', cancelListener, { once: true });
    }
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
    if (signal && cancelListener) signal.removeEventListener('abort', cancelListener);
  }
}

export function validateAgentOutput(response, agent) {
  const errors = [];
  if (!response || typeof response !== 'object') errors.push('agent response must be an object');
  else {
    let schema = agent?.outputSchema;
    if (typeof schema === 'string') {
      try { schema = JSON.parse(schema); } catch { schema = null; }
    }
    if (!schema) return { valid: typeof response === 'object', errors: typeof response === 'object' ? [] : ['agent response must be an object'] };
    validateValue(response, schema, 'response', errors);
  }
  return { valid: errors.length === 0, errors };
}

export function consolidateResults(results) {
  const completed = results.filter((result) => result.status === 'completed');
  const failed = results.filter((result) => result.status !== 'completed');
  return {
    status: failed.length ? (completed.length ? 'partial' : 'failed') : 'completed',
    completed: completed.map((result) => ({ taskId: result.taskId, agents: result.responses })),
    failed,
  };
}

async function executeTask(task, agent, executor, options) {
  const memoryStore = options.memoryStore || null;
  const workflowId = task.metadata?.workflowId || task.metadata?.storyId || 'default';
  const observability = options.observability || null;
  const traceId = options.traceId || observability?.traceId() || null;
  const span = observability?.startSpan({
    traceId,
    kind: 'agent',
    name: `agent:${agent.id}`,
    workflowId,
    taskId: task.id,
    agentId: agent.id,
    frameworkVersion: frameworkVersion(),
  });
  const checkpoint = memoryStore
    ? memoryStore.getCheckpoint({ workflowId, taskId: task.id, agentId: agent.id })
    : null;
  const idempotencyKey = options.idempotencyKey ? String(options.idempotencyKey) : null;
  const reuseCheckpoint = checkpoint?.content?.status === 'completed'
    && (options.resume === true
      || (idempotencyKey && checkpoint.content.idempotencyKey === idempotencyKey));
  if (reuseCheckpoint) {
    observability?.endSpan(span, { status: 'completed', retries: 0, taskCompletion: 1, attributes: { resumed: true } });
    return {
      taskId: task.id,
      agentId: agent.id,
      status: 'completed',
      response: checkpoint.content.response,
      resumed: true,
    };
  }
  if (options.signal?.aborted) {
    observability?.endSpan(span, { status: 'cancelled', retries: 0 });
    return { taskId: task.id, agentId: agent.id, status: 'cancelled', error: 'workflow cancelled' };
  }
  const approvedIds = new Set(options.approvedAgentIds || []);
  if (agent.humanApprovalRequired && !approvedIds.has(agent.id)) {
    if (options.memoryStore) {
      options.memoryStore.recordExecution({
        workflowId: task.metadata?.workflowId || task.metadata?.storyId,
        storyId: task.metadata?.storyId,
        taskId: task.id,
        agentId: agent.id,
        status: 'blocked',
        summary: 'Agent execution blocked: human approval required',
        content: { status: 'blocked', error: 'human approval required' },
      });
    }
    observability?.log({ level: 'warn', event: 'agent.blocked', traceId, spanId: span?.spanId, workflowId, taskId: task.id, agentId: agent.id, frameworkVersion: frameworkVersion(), message: 'Agent execution blocked: human approval required' });
    observability?.endSpan(span, { status: 'blocked', retries: 0, taskCompletion: 0 });
    return {
      taskId: task.id,
      agentId: agent.id,
      status: 'blocked',
      error: 'human approval required',
    };
  }
  if (typeof executor !== 'function') {
    if (options.memoryStore) {
      options.memoryStore.recordExecution({
        workflowId: task.metadata?.workflowId || task.metadata?.storyId,
        storyId: task.metadata?.storyId,
        taskId: task.id,
        agentId: agent.id,
        status: 'failed',
        summary: 'Agent execution failed: no executor adapter configured',
        content: { status: 'failed', error: 'no executor adapter configured' },
      });
    }
    observability?.log({ level: 'error', event: 'agent.failed', traceId, spanId: span?.spanId, workflowId, taskId: task.id, agentId: agent.id, frameworkVersion: frameworkVersion(), message: 'No executor adapter configured' });
    observability?.endSpan(span, { status: 'failed', retries: 0, taskCompletion: 0 });
    return { taskId: task.id, agentId: agent.id, status: 'failed', error: 'no executor adapter configured' };
  }
  const communication = options.communication || null;
  const context = memoryStore?.buildContext({
    projectId: task.metadata?.projectId,
    userId: task.metadata?.userId,
    workflowId: task.metadata?.workflowId || task.metadata?.storyId,
    storyId: task.metadata?.storyId,
    taskId: task.id,
    agentId: agent.id,
  }) || null;
  const requestMessage = createAgentMessage({
    type: 'request',
    workflowId,
    taskId: task.id,
    from: 'sdlc.orchestrator',
    to: agent.id,
    capability: agent.capabilities?.[0] || null,
    status: 'running',
    context: context || {},
    payload: { task, agent },
  });
  const messageValidation = validateAgentMessage(requestMessage);
  if (!messageValidation.valid) {
    return { taskId: task.id, agentId: agent.id, status: 'failed', error: `invalid communication envelope: ${messageValidation.errors.join('; ')}` };
  }
  const retries = Number.isInteger(options.retries) && options.retries >= 0 ? options.retries : 0;
  const retryDelayMs = Number.isInteger(options.retryDelayMs) && options.retryDelayMs >= 0 ? options.retryDelayMs : 100;
  const backoffMultiplier = Number.isFinite(options.backoffMultiplier) && options.backoffMultiplier >= 1
    ? options.backoffMultiplier
    : 2;
  const timeoutMs = Number.isInteger(options.timeoutMs) && options.timeoutMs > 0 ? options.timeoutMs : 30000;
  let lastError = null;
  let lastClassification = 'permanent';
  let lastAttempt = -1;
  if (typeof options.healthCheck === 'function') {
    try {
      await withTimeout(Promise.resolve(options.healthCheck({ task, agent })), timeoutMs, options.signal);
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      if (memoryStore) {
        memoryStore.recordCheckpoint({
          workflowId,
          storyId: task.metadata?.storyId,
          taskId: task.id,
          agentId: agent.id,
          status: 'failed',
          summary: `Agent health check failed: ${lastError}`,
          content: { status: 'failed', error: lastError, kind: 'health_check' },
        });
      }
      observability?.log({ level: 'error', event: 'agent.health.failed', traceId, spanId: span?.spanId, workflowId, taskId: task.id, agentId: agent.id, frameworkVersion: frameworkVersion(), message: lastError, attributes: { kind: 'health_check' } });
      observability?.endSpan(span, { status: 'failed', retries: 0, taskCompletion: 0, attributes: { kind: 'health_check' } });
      return { taskId: task.id, agentId: agent.id, status: 'failed', error: lastError, kind: 'health_check' };
    }
  }
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    lastAttempt = attempt;
    if (options.signal?.aborted) {
      return { taskId: task.id, agentId: agent.id, status: 'cancelled', error: 'workflow cancelled' };
    }
    if (memoryStore) {
      memoryStore.recordCheckpoint({
        workflowId,
        storyId: task.metadata?.storyId,
        taskId: task.id,
        agentId: agent.id,
        status: 'running',
        attempt,
        summary: `Executing ${task.id} with ${agent.id}, attempt ${attempt + 1}`,
        content: { status: 'running', attempt },
      });
    }
    try {
      const runningMessage = { ...requestMessage, status: 'running', messageId: requestMessage.messageId };
      const response = await withTimeout(
        Promise.resolve(executor({ task, agent, attempt, context, message: runningMessage, communication })),
        timeoutMs,
        options.signal,
      );
      const telemetry = telemetryFor(response);
      const agentContract = options.agents?.find((item) => (item['contract-id'] || item.id) === agent.id);
      const validation = validateAgentOutput(response, agentContract);
      if (!validation.valid) {
        lastError = `invalid agent output: ${validation.errors.join('; ')}`;
        lastClassification = 'permanent';
        break;
      }
      if (memoryStore) {
        memoryStore.recordExecution({
          workflowId: task.metadata?.workflowId || task.metadata?.storyId,
          storyId: task.metadata?.storyId,
          taskId: task.id,
          agentId: agent.id,
          status: 'completed',
          summary: summarizeValue(response),
          content: { status: 'completed', attempt },
        });
        memoryStore.recordCheckpoint({
          workflowId,
          storyId: task.metadata?.storyId,
          taskId: task.id,
          agentId: agent.id,
          status: 'completed',
          attempt,
          summary: summarizeValue(response),
          content: {
            status: 'completed',
            attempt,
            response,
            idempotencyKey: idempotencyKey || null,
          },
        });
      }
      const structured = createStructuredResponse(runningMessage, {
        status: 'completed',
        payload: response && typeof response === 'object' ? response : { result: response },
      });
      observability?.log({ level: 'info', event: 'agent.completed', traceId, spanId: span?.spanId, workflowId, taskId: task.id, agentId: agent.id, frameworkVersion: frameworkVersion(), message: 'Agent execution completed', attributes: { attempt } });
      observability?.endSpan(span, {
        status: 'completed',
        retries: attempt,
        inputTokens: telemetry.inputTokens,
        outputTokens: telemetry.outputTokens,
        model: telemetry.model,
        toolCalls: telemetry.toolCalls,
        costUsd: telemetry.costUsd,
        outputQuality: telemetry.outputQuality,
        accuracy: telemetry.accuracy,
        reliability: telemetry.reliability,
        taskCompletion: telemetry.taskCompletion ?? 1,
        attributes: { attempt },
      });
      return { taskId: task.id, agentId: agent.id, status: 'completed', response, message: structured };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      lastClassification = classifyFailure(error);
      if (lastClassification === 'permanent') break;
      if (memoryStore) {
        memoryStore.recordCheckpoint({
          workflowId,
          storyId: task.metadata?.storyId,
          taskId: task.id,
          agentId: agent.id,
          status: 'failed',
          attempt,
          summary: summarizeValue(lastError),
          content: { status: 'failed', attempt, error: lastError, classification: lastClassification },
        });
      }
      if (attempt < retries) {
        await sleep(retryDelayMs * (backoffMultiplier ** attempt));
      }
    }
  }
  if (memoryStore) {
    memoryStore.recordExecution({
      workflowId: task.metadata?.workflowId || task.metadata?.storyId,
      storyId: task.metadata?.storyId,
      taskId: task.id,
      agentId: agent.id,
      status: 'failed',
      summary: summarizeValue(lastError || 'unknown agent failure'),
      content: { status: 'failed', error: lastError || 'unknown agent failure' },
    });
    memoryStore.recordCheckpoint({
      workflowId,
      storyId: task.metadata?.storyId,
      taskId: task.id,
      agentId: agent.id,
      status: 'failed',
      summary: summarizeValue(lastError || 'unknown agent failure'),
      content: {
        status: 'failed',
        error: lastError || 'unknown agent failure',
        classification: lastClassification,
      },
    });
  }
  observability?.log({ level: 'error', event: 'agent.failed', traceId, spanId: span?.spanId, workflowId, taskId: task.id, agentId: agent.id, frameworkVersion: frameworkVersion(), message: lastError || 'unknown agent failure', attributes: { classification: lastClassification } });
  observability?.endSpan(span, { status: 'failed', retries: Math.max(0, lastAttempt), taskCompletion: 0, attributes: { classification: lastClassification } });
  return { taskId: task.id, agentId: agent.id, status: 'failed', error: lastError || 'unknown agent failure' };
}

export async function executeSchedule(schedule, options = {}) {
  const results = [];
  const failedTaskIds = new Set();
  const observability = options.observability || null;
  const traceId = observability?.traceId() || null;
  const firstTask = schedule?.waves?.flatMap((wave) => wave)[0] || null;
  const workflowId = schedule?.metadata?.workflowId
    || schedule?.workflowId
    || firstTask?.metadata?.workflowId
    || firstTask?.metadata?.storyId
    || 'default';
  const workflowSpan = observability?.startSpan({
    traceId,
    kind: 'workflow',
    name: 'workflow.execution',
    workflowId,
    frameworkVersion: frameworkVersion(),
  });
  for (const wave of schedule.waves) {
    if (options.signal?.aborted) {
      for (const task of wave) {
        for (const agent of task.agents) {
          results.push({ taskId: task.id, agentId: agent.id, status: 'cancelled', error: 'workflow cancelled' });
        }
        if (!task.agents.length) results.push({ taskId: task.id, status: 'cancelled', error: 'workflow cancelled' });
      }
      continue;
    }
    const waveResults = [];
    if (schedule.mode === 'sequential') {
      for (const task of wave) {
        const blockedDependency = (task.dependencies || []).find((id) => failedTaskIds.has(id));
        if (blockedDependency) {
          const blocked = { taskId: task.id, status: 'blocked', error: `dependency "${blockedDependency}" failed` };
          waveResults.push(blocked);
          failedTaskIds.add(task.id);
          continue;
        }
        const taskResults = [];
        for (const agent of task.agents) {
          taskResults.push(await executeTask(task, agent, options.executor, { ...options, observability, traceId }));
        }
        if (!taskResults.length) taskResults.push({ taskId: task.id, status: 'failed', error: 'no eligible agent selected' });
        waveResults.push(...taskResults);
        if (taskResults.some((result) => result.status !== 'completed')) failedTaskIds.add(task.id);
      }
    } else {
      const pending = wave.flatMap((task) => {
        const blockedDependency = (task.dependencies || []).find((id) => failedTaskIds.has(id));
        if (blockedDependency) {
          failedTaskIds.add(task.id);
          return [Promise.resolve({ taskId: task.id, status: 'blocked', error: `dependency "${blockedDependency}" failed` })];
        }
        return task.agents.length
          ? task.agents.map((agent) => executeTask(task, agent, options.executor, { ...options, observability, traceId }))
          : [Promise.resolve({ taskId: task.id, status: 'failed', error: 'no eligible agent selected' })];
      });
      waveResults.push(...await Promise.all(pending));
      for (const result of waveResults) {
        if (result.status !== 'completed') failedTaskIds.add(result.taskId);
      }
    }
    results.push(...waveResults);
  }
  const byTask = new Map();
  for (const result of results) {
    if (!byTask.has(result.taskId)) byTask.set(result.taskId, []);
    byTask.get(result.taskId).push(result);
  }
  const taskResults = [...byTask.entries()].map(([taskId, responses]) => {
    const completed = responses.filter((response) => response.status === 'completed');
    return {
      taskId,
      status: completed.length ? 'completed' : (responses.some((response) => response.status === 'blocked') ? 'blocked' : 'failed'),
      responses,
    };
  });
  const consolidated = consolidateResults(taskResults);
  observability?.log({
    level: consolidated.status === 'completed' ? 'info' : 'error',
    event: 'workflow.completed',
    traceId,
    spanId: workflowSpan?.spanId,
    workflowId,
    frameworkVersion: frameworkVersion(),
    message: `Workflow ${consolidated.status}`,
    attributes: { status: consolidated.status },
  });
  observability?.endSpan(workflowSpan, {
    status: consolidated.status,
    retries: 0,
    taskCompletion: consolidated.status === 'completed' ? 1 : (consolidated.status === 'partial' ? 0.5 : 0),
  });
  return consolidated;
}
