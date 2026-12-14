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
    return {
      taskId: task.id,
      agentId: agent.id,
      status: 'blocked',
      error: 'human approval required',
    };
  }
  if (typeof executor !== 'function') {
    return { taskId: task.id, agentId: agent.id, status: 'failed', error: 'no executor adapter configured' };
  }
  const retries = Number.isInteger(options.retries) ? options.retries : 0;
  let lastError = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await executor({ task, agent, attempt });
      const agentContract = options.agents?.find((item) => (item['contract-id'] || item.id) === agent.id);
      const validation = validateAgentOutput(response, agentContract);
      if (!validation.valid) {
        lastError = `invalid agent output: ${validation.errors.join('; ')}`;
        continue;
      }
      return { taskId: task.id, agentId: agent.id, status: 'completed', response };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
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
