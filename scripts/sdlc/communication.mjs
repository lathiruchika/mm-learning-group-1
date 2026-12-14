import crypto from 'node:crypto';
import fs from 'node:fs';

export const EXECUTION_STATUSES = ['queued', 'running', 'completed', 'failed', 'blocked', 'cancelled'];

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function uniqueId(prefix) {
  return `${prefix}-${crypto.randomBytes(12).toString('hex')}`;
}

function normalizeAgentId(agent) {
  return typeof agent === 'string' ? agent : (agent?.['contract-id'] || agent?.id || null);
}

export function createAgentMessage(options = {}) {
  const type = options.type || 'request';
  return {
    protocolVersion: '1.0',
    messageId: options.messageId || uniqueId('message'),
    correlationId: options.correlationId || options.requestId || null,
    workflowId: options.workflowId || options.storyId || null,
    taskId: options.taskId || null,
    from: normalizeAgentId(options.from),
    to: normalizeAgentId(options.to),
    type,
    capability: options.capability || null,
    status: options.status || (type === 'response' ? 'completed' : 'queued'),
    context: options.context ?? {},
    payload: options.payload ?? {},
    error: options.error ?? null,
    timestamp: options.timestamp || new Date().toISOString(),
  };
}

export function createStructuredResponse(request, options = {}) {
  const status = options.status || 'completed';
  return createAgentMessage({
    ...options,
    type: 'response',
    correlationId: request?.messageId || request?.correlationId || null,
    workflowId: options.workflowId || request?.workflowId || null,
    taskId: options.taskId || request?.taskId || null,
    from: options.from || request?.to,
    to: options.to || request?.from,
    status,
    payload: options.payload ?? {},
    error: options.error ?? null,
  });
}

export function validateAgentMessage(message) {
  const errors = [];
  if (!message || typeof message !== 'object') return { valid: false, errors: ['message must be an object'] };
  for (const field of ['protocolVersion', 'messageId', 'workflowId', 'taskId', 'from', 'to', 'type', 'status']) {
    if (message[field] === undefined || message[field] === null || message[field] === '') errors.push(`${field} is required`);
  }
  if (!['request', 'response', 'event', 'status'].includes(message.type)) errors.push('type is invalid');
  if (!EXECUTION_STATUSES.includes(message.status)) errors.push('status is invalid');
  if (!message.context || typeof message.context !== 'object' || Array.isArray(message.context)) errors.push('context must be an object');
  if (!message.payload || typeof message.payload !== 'object' || Array.isArray(message.payload)) errors.push('payload must be an object');
  if (message.error !== null && (!message.error || typeof message.error !== 'object')) errors.push('error must be an object or null');
  return { valid: errors.length === 0, errors };
}

export function createErrorResponse(request, code, message, details = null) {
  return createStructuredResponse(request, {
    status: 'failed',
    error: {
      code: String(code || 'AGENT_EXECUTION_FAILED'),
      message: String(message || 'Agent execution failed'),
      ...(details === null ? {} : { details }),
    },
  });
}

export class AgentCommunicationLayer {
  constructor(options = {}) {
    this.handlers = new Map();
    this.config = options.config || readJson(options.configPath || '.github/sdlc.config.json', {});
    this.mcp = options.mcp || readJson(options.mcpPath || '.vscode/mcp.json', { servers: {} });
  }

  registerHandler(agentId, handler) {
    const id = normalizeAgentId(agentId);
    if (!id) throw new Error('agent id is required');
    if (typeof handler !== 'function') throw new Error('agent handler must be a function');
    this.handlers.set(id, handler);
  }

  parseTools(value) {
    if (Array.isArray(value)) return value;
    if (typeof value !== 'string') return [];
    const stripped = value.trim().replace(/^\[(.*)\]$/, '$1');
    return stripped.split(',').map((item) => item.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
  }

  async send(message) {
    const envelope = createAgentMessage(message);
    const validation = validateAgentMessage(envelope);
    if (!validation.valid) throw new Error(`invalid agent message: ${validation.errors.join('; ')}`);
    const handler = this.handlers.get(envelope.to);
    if (!handler) return createErrorResponse(envelope, 'AGENT_NOT_FOUND', `Agent "${envelope.to}" is not registered`);
    try {
      const result = await handler(envelope);
      if (result?.protocolVersion) {
        const responseValidation = validateAgentMessage(result);
        if (!responseValidation.valid) throw new Error(`invalid agent response: ${responseValidation.errors.join('; ')}`);
        return result;
      }
      return createStructuredResponse(envelope, { status: 'completed', payload: result ?? {} });
    } catch (error) {
      return createErrorResponse(envelope, 'AGENT_EXECUTION_FAILED', error instanceof Error ? error.message : String(error));
    }
  }

  discoverTools(options = {}) {
    const agent = options.agent || {};
    const tools = this.parseTools(agent.tools);
    const step = options.step || agent.configuration?.step || null;
    const integrations = this.config.integrations || {};
    return Object.entries(integrations).flatMap(([name, integration]) => {
      if (step && !integration.allowedSteps?.includes(step)) return [];
      if (!this.mcp.servers?.[integration.mcpServer]) return [];
      return (integration.operations || [])
        .filter((operation) => tools.some((tool) => tool === '*'
          || tool === `${name}/*`
          || tool === `${integration.mcpServer}/*`
          || tool === operation
          || tool === `${integration.mcpServer}/${operation}`))
        .map((operation) => ({
          name: operation,
          integration: name,
          mcpServer: integration.mcpServer,
          readOnly: integration.readOnly,
          step,
        }));
    });
  }

  authorizeTool(options = {}) {
    const tool = String(options.tool || '');
    if (!tool) return { authorized: false, reason: 'tool is required' };
    const agent = options.agent || {};
    const tools = this.parseTools(agent.tools);
    const direct = tools.includes(tool) || tools.includes('*');
    const wildcard = tools.some((allowed) => allowed.endsWith('/*') && tool.startsWith(allowed.slice(0, -1)));
    const integrationWildcard = tools.some((allowed) => allowed.endsWith('/*')
      && options.integration
      && allowed === `${options.integration}/*`);
    if (!direct && !wildcard && !integrationWildcard) return { authorized: false, reason: `tool "${tool}" is not allowed by agent capabilities` };

    const server = options.mcpServer;
    if (server && !this.mcp.servers?.[server]) return { authorized: false, reason: `MCP server "${server}" is not registered` };
    const integrationName = options.integration;
    if (integrationName) {
      const integration = this.config.integrations?.[integrationName];
      if (!integration) return { authorized: false, reason: `integration "${integrationName}" is not registered` };
      const step = options.step || agent.configuration?.step;
      if (step && !integration.allowedSteps?.includes(step)) return { authorized: false, reason: `integration "${integrationName}" is not allowed for step "${step}"` };
      if (!integration.operations?.includes(tool) && !integration.operations?.includes(tool.split('/').pop())) {
        return { authorized: false, reason: `tool "${tool}" is not an authorized integration operation` };
      }
      if (!integration.readOnly && options.write === true && options.approved !== true) {
        return { authorized: false, reason: `tool "${tool}" requires explicit human approval` };
      }
    }
    return { authorized: true, reason: null };
  }

  invokeTool(options = {}) {
    const authorization = this.authorizeTool(options);
    if (!authorization.authorized) return { status: 'blocked', error: { code: 'TOOL_NOT_AUTHORIZED', message: authorization.reason } };
    if (typeof options.executor !== 'function') return { status: 'failed', error: { code: 'TOOL_EXECUTOR_MISSING', message: 'Tool executor is not configured' } };
    return Promise.resolve(options.executor(options.arguments || {}))
      .then((payload) => ({ status: 'completed', payload }))
      .catch((error) => ({ status: 'failed', error: { code: 'TOOL_EXECUTION_FAILED', message: error instanceof Error ? error.message : String(error) } }));
  }
}
