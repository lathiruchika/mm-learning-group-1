import { loadEmbeddedAgentContracts } from './agent-contract.mjs';
import { createExecutionPlan, inferRequiredCapabilities, understandRequest } from './planning.mjs';
import { scheduleTasks, selectAgents } from './scheduler.mjs';
import { executeSchedule, validateAgentOutput, consolidateResults } from './execution.mjs';
import { MemoryStore } from './memory.mjs';
import { AgentCommunicationLayer } from './communication.mjs';
import { ObservabilityStore } from './observability.mjs';
import {
  createAgentMessage,
  createStructuredResponse,
  createErrorResponse,
  validateAgentMessage,
  EXECUTION_STATUSES,
} from './communication.mjs';

export function discoverAgents(entries) {
  if (entries) return entries.map((entry) => {
    const fm = entry?.frontmatter || entry;
    if (!fm) return null;
    let capabilities = fm.capabilities;
    if (typeof capabilities === 'string') {
      try { capabilities = JSON.parse(capabilities); } catch { capabilities = []; }
    }
    let outputSchema = fm['output-schema'];
    if (typeof outputSchema === 'string') {
      try { outputSchema = JSON.parse(outputSchema); } catch { outputSchema = null; }
    }
    return {
      ...fm,
      capabilities,
      outputSchema,
      status: fm['health-status'] || 'unhealthy',
    };
  }).filter(Boolean);
  return discoverAgents(loadEmbeddedAgentContracts());
}

export function registerAgent(registry, agent) {
  const id = agent['contract-id'] || agent.id;
  if (!id) throw new Error('agent contract-id is required');
  const next = [...registry.filter((item) => (item['contract-id'] || item.id) !== id), { ...agent }];
  return next.sort((a, b) => String(a['contract-id'] || a.id).localeCompare(String(b['contract-id'] || b.id)));
}

export class AgentOrchestrator {
  constructor(options = {}) {
    this.registry = [...(options.agents || discoverAgents())];
    this.memory = options.memoryStore || new MemoryStore({ root: options.memoryRoot });
    this.communication = options.communication || new AgentCommunicationLayer({
      config: options.config,
      mcp: options.mcp,
    });
    this.observability = options.observability || new ObservabilityStore({
      root: options.observabilityRoot,
    });
    this.reliability = options.reliability
      || options.config?.orchestratorReliability
      || this.communication.config?.orchestratorReliability
      || {};
    this.activeController = null;
  }

  discover() { return discoverAgents(); }
  register(agent) { this.registry = registerAgent(this.registry, agent); return this.registry; }
  understand(request) { return understandRequest(request); }
  infer(request) { return inferRequiredCapabilities(request, this.registry); }
  select(requiredCapabilities) { return selectAgents(requiredCapabilities, this.registry); }
  plan(request, options = {}) { return createExecutionPlan(request, this.registry, options); }
  schedule(plan, options = {}) { return scheduleTasks(plan, this.registry, options); }
  async execute(schedule, options = {}) {
    this.activeController = options.signal ? null : new AbortController();
    const signal = options.signal || this.activeController?.signal;
    return executeSchedule(schedule, {
      ...options,
      retries: options.retries ?? this.reliability.retries,
      retryDelayMs: options.retryDelayMs ?? this.reliability.retryDelayMs,
      backoffMultiplier: options.backoffMultiplier ?? this.reliability.backoffMultiplier,
      timeoutMs: options.timeoutMs ?? this.reliability.timeoutMs,
      signal,
      agents: this.registry,
      memoryStore: options.memoryStore || this.memory,
      communication: options.communication || this.communication,
      observability: options.observability || this.observability,
    });
  }
  cancel() {
    if (!this.activeController) return false;
    this.activeController.abort();
    return true;
  }
  async orchestrate(request, options = {}) {
    const plan = this.plan(request, options);
    const schedule = this.schedule(plan, options);
    if (options.planOnly) return { plan, schedule };
    return {
      plan,
      schedule,
      result: await this.execute(schedule, options),
    };
  }
}

export {
  createExecutionPlan,
  inferRequiredCapabilities,
  scheduleTasks,
  selectAgents,
  executeSchedule,
  validateAgentOutput,
  consolidateResults,
  AgentCommunicationLayer,
  createAgentMessage,
  createStructuredResponse,
  createErrorResponse,
  validateAgentMessage,
  EXECUTION_STATUSES,
};
