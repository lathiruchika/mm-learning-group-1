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
    return { taskId: task.id, agentId: agent.id, status: 'failed', error: 'no executor adapter configured' };
  }
  const memoryStore = options.memoryStore || null;
  const communication = options.communication || null;
  const context = memoryStore?.buildContext({
    projectId: task.metadata?.projectId,
    userId: task.metadata?.userId,
    workflowId: task.metadata?.workflowId || task.metadata?.storyId,
    storyId: task.metadata?.storyId,
    taskId: task.id,
    agentId: agent.id,
  }) || null;
  const workflowId = task.metadata?.workflowId || task.metadata?.storyId || 'default';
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
  const retries = Number.isInteger(options.retries) ? options.retries : 0;
  let lastError = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const runningMessage = { ...requestMessage, status: 'running', messageId: requestMessage.messageId };
      const response = await executor({ task, agent, attempt, context, message: runningMessage, communication });
      const agentContract = options.agents?.find((item) => (item['contract-id'] || item.id) === agent.id);
      const validation = validateAgentOutput(response, agentContract);
      if (!validation.valid) {
        lastError = `invalid agent output: ${validation.errors.join('; ')}`;
        continue;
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
      }
      const structured = createStructuredResponse(runningMessage, {
        status: 'completed',
        payload: response && typeof response === 'object' ? response : { result: response },
      });
      return { taskId: task.id, agentId: agent.id, status: 'completed', response, message: structured };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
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
  }
  return { taskId: task.id, agentId: agent.id, status: 'failed', error: lastError || 'unknown agent failure' };
}

export async function executeSchedule(schedule, options = {}) {
  const results = [];
  for (const wave of schedule.waves) {
    const waveResults = [];
    if (schedule.mode === 'sequential') {
      for (const task of wave) {
        const taskResults = [];
        for (const agent of task.agents) {
          taskResults.push(await executeTask(task, agent, options.executor, options));
        }
        if (!taskResults.length) taskResults.push({ taskId: task.id, status: 'failed', error: 'no eligible agent selected' });
        waveResults.push(...taskResults);
      }
    } else {
      const pending = wave.flatMap((task) => task.agents.length
        ? task.agents.map((agent) => executeTask(task, agent, options.executor, options))
        : [Promise.resolve({ taskId: task.id, status: 'failed', error: 'no eligible agent selected' })]);
      waveResults.push(...await Promise.all(pending));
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
  return consolidateResults(taskResults);
}
