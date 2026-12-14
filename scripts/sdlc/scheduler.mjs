export function selectAgents(requiredCapabilities, registry) {
  const required = [...new Set(requiredCapabilities || [])];
  if (!required.length) return [];
  return (registry || [])
    .filter((agent) => ['healthy', 'degraded'].includes(agent.status || 'healthy'))
    .map((agent) => {
      const capabilities = Array.isArray(agent.capabilities)
        ? agent.capabilities
        : (() => {
          try { return JSON.parse(agent.capabilities || '[]'); } catch { return []; }
        })();
      const matched = required.filter((capability) => capabilities.includes(capability));
      return { agent, matchedCount: matched.length, coverage: matched.length / required.length };
    })
    .filter((entry) => entry.matchedCount > 0)
    .sort((a, b) => b.coverage - a.coverage
      || b.matchedCount - a.matchedCount
      || String(a.agent['contract-id'] || a.agent.id || '').localeCompare(String(b.agent['contract-id'] || b.agent.id || '')))
    .map((entry) => entry.agent);
}

export function scheduleTasks(plan, registry, options = {}) {
  const tasks = [...(plan.subtasks || [])];
  const byId = new Map(tasks.map((task) => [task.id, task]));
  if (byId.size !== tasks.length) throw new Error('task IDs must be unique');
  const assigned = new Map();
  for (const task of tasks) {
    if ((task.dependencies || []).some((id) => !byId.has(id))) {
      throw new Error(`unknown dependency "${task.dependencies.find((id) => !byId.has(id))}" for task "${task.id}"`);
    }
    const matches = selectAgents(task.requiredCapabilities, registry);
    const limit = Number.isInteger(options.maxAgentsPerTask) ? options.maxAgentsPerTask : 1;
    assigned.set(task.id, matches.slice(0, Math.max(0, limit)));
  }

  const remaining = new Set(tasks.map((task) => task.id));
  const waves = [];
  const completed = new Set();
  while (remaining.size) {
    const ready = [...remaining]
      .map((id) => byId.get(id))
      .filter((task) => (task.dependencies || []).every((id) => completed.has(id)))
      .sort((a, b) => a.id.localeCompare(b.id));
    if (!ready.length) throw new Error('task dependency cycle detected');
    const wave = ready.map((task) => ({
      ...task,
      agents: (assigned.get(task.id) || []).map((agent) => ({
        ...agent,
        id: agent['contract-id'] || agent.id,
        name: agent.name,
        humanApprovalRequired: agent.configuration?.humanApprovalRequired !== false,
      })),
    }));
    if (plan.mode === 'sequential') {
      for (const task of wave) {
        waves.push([task]);
        remaining.delete(task.id);
        completed.add(task.id);
      }
    } else {
      waves.push(wave);
      for (const task of ready) {
        remaining.delete(task.id);
        completed.add(task.id);
      }
    }
  }
  return { mode: plan.mode, waves };
}
