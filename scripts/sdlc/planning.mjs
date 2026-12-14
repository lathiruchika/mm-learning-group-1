import crypto from 'node:crypto';

function stableId(value) {
  return crypto.createHash('sha256').update(value).digest('hex').slice(0, 12);
}

function words(value) {
  return new Set(String(value || '').toLowerCase().match(/[a-z0-9]+/g) || []);
}

export function understandRequest(request) {
  const text = String(request || '').trim();
  if (!text) throw new Error('request is required');
  const mode = /\bparallel\b/i.test(text) ? 'parallel'
    : /\bsequential\b/i.test(text) ? 'sequential'
    : 'parallel';
  return {
    original: text,
    mode,
    storyId: text.match(/\b[A-Z][A-Z0-9]+-[0-9]+\b/)?.[0] || null,
  };
}

export function inferRequiredCapabilities(request, agents) {
  const requestWords = words(request);
  const scored = (agents || []).flatMap((agent) => {
    const capabilities = Array.isArray(agent.capabilities)
      ? agent.capabilities
      : (() => {
        try { return JSON.parse(agent.capabilities || '[]'); } catch { return []; }
      })();
    return capabilities.map((capability) => {
      const capabilityWords = words(capability.replace(/[._-]+/g, ' '));
        let score = [...requestWords].reduce((total, requestWord) => {
          for (const capabilityWord of capabilityWords) {
            if (requestWord === capabilityWord
              || (requestWord.length >= 4 && capabilityWord.length >= 4
                && (requestWord.startsWith(capabilityWord) || capabilityWord.startsWith(requestWord)))) {
              return total + 1;
            }
          }
          return total;
        }, 0);
        if ([...requestWords].some((word) => String(capability).toLowerCase().includes(word) && word.length >= 4)) score += 2;
      return { capability, score };
    });
  }).filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.capability.localeCompare(b.capability));
  return [...new Set(scored.map((entry) => entry.capability))];
}

export function splitSubtasks(request) {
  const text = String(request || '').trim();
  if (!text) return [];
  const parts = text.split(/\n+|(?:\d+[.)]\s*)|(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length ? parts : [text];
}

export function establishDependencies(subtasks, options = {}) {
  const explicit = options.dependencies || {};
  const mode = options.mode || 'parallel';
  return subtasks.map((task, index) => {
    if (Array.isArray(explicit[task.id])) return explicit[task.id];
    if (mode === 'sequential' && index > 0) return [subtasks[index - 1].id];
    return [];
  });
}

export function createExecutionPlan(request, agents, options = {}) {
  const understood = understandRequest(request);
  const mode = options.mode || understood.mode;
  const parts = options.subtasks
    ? options.subtasks.map((item) => typeof item === 'string' ? item : item.request)
    : splitSubtasks(understood.original);
  const subtasks = parts.map((part, index) => {
    const supplied = Array.isArray(options.subtasks) ? options.subtasks[index] : null;
    const requestText = typeof supplied === 'string' ? supplied : supplied?.request || part;
    const id = supplied?.id || `task-${String(index + 1).padStart(4, '0')}-${stableId(requestText).slice(0, 6)}`;
    const requiredCapabilities = supplied?.requiredCapabilities
      || inferRequiredCapabilities(requestText, agents);
    return {
      id,
      request: requestText,
      requiredCapabilities,
      dependencies: [],
      ...(supplied?.metadata ? { metadata: supplied.metadata } : {}),
    };
  });
  const dependencyList = establishDependencies(subtasks, { dependencies: options.dependencies, mode });
  subtasks.forEach((task, index) => { task.dependencies = dependencyList[index]; });
  return {
    request: understood,
    mode,
    subtasks,
  };
}
