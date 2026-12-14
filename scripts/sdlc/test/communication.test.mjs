import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AgentCommunicationLayer,
  createAgentMessage,
  createStructuredResponse,
  createErrorResponse,
  validateAgentMessage,
} from '../communication.mjs';

test('creates and validates structured workflow and task messages', () => {
  const request = createAgentMessage({
    workflowId: 'STORY-1',
    taskId: 'task-1',
    from: 'sdlc.orchestrator',
    to: 'sdlc.implementation',
    capability: 'code.implement',
    payload: { request: 'implement change' },
    context: { project: [] },
  });
  assert.deepEqual(validateAgentMessage(request), { valid: true, errors: [] });
  assert.equal(request.workflowId, 'STORY-1');
  assert.equal(request.taskId, 'task-1');
  assert.equal(request.status, 'queued');

  const response = createStructuredResponse(request, { status: 'completed', payload: { status: 'completed' } });
  assert.equal(response.type, 'response');
  assert.equal(response.correlationId, request.messageId);
  assert.equal(response.status, 'completed');

  const error = createErrorResponse(request, 'TEST_FAILURE', 'safe failure');
  assert.equal(error.status, 'failed');
  assert.equal(error.error.code, 'TEST_FAILURE');
});

test('sends agent-to-agent messages through registered handlers', async () => {
  const communication = new AgentCommunicationLayer();
  communication.registerHandler('test.worker', async (message) => createStructuredResponse(message, {
    status: 'completed',
    payload: { received: message.payload.value },
  }));
  const result = await communication.send(createAgentMessage({
    workflowId: 'STORY-1',
    taskId: 'task-1',
    from: 'test.coordinator',
    to: 'test.worker',
    payload: { value: 42 },
  }));
  assert.equal(result.status, 'completed');
  assert.equal(result.payload.received, 42);

  const missing = await communication.send(createAgentMessage({
    workflowId: 'STORY-1',
    taskId: 'task-2',
    from: 'test.coordinator',
    to: 'test.missing',
  }));
  assert.equal(missing.status, 'failed');
  assert.equal(missing.error.code, 'AGENT_NOT_FOUND');
});

test('discovers only MCP tools authorized for the agent step', () => {
  const communication = new AgentCommunicationLayer();
  const githubAgent = {
    id: 'test.github',
    tools: ['read', 'github/*'],
    configuration: { step: 'implementation' },
  };
  const tools = communication.discoverTools({ agent: githubAgent, step: 'implementation' });
  assert.ok(tools.some((tool) => tool.integration === 'github' && tool.name === 'repo.read'));
  assert.equal(tools.some((tool) => tool.integration === 'jira'), false);
});

test('blocks unauthorized and unapproved tool operations', () => {
  const communication = new AgentCommunicationLayer();
  const readAgent = {
    id: 'test.read',
    tools: ['read', 'github/*'],
    configuration: { step: 'implementation' },
  };
  assert.equal(communication.authorizeTool({
    agent: readAgent,
    step: 'implementation',
    integration: 'github',
    mcpServer: 'github',
    tool: 'repo.read',
  }).authorized, true);
  assert.equal(communication.authorizeTool({
    agent: readAgent,
    step: 'implementation',
    integration: 'github',
    mcpServer: 'github',
    tool: 'pr.create',
    write: true,
  }).authorized, false);
  assert.equal(communication.authorizeTool({
    agent: { id: 'test.other', tools: ['read'], configuration: { step: 'review' } },
    step: 'review',
    integration: 'github',
    mcpServer: 'github',
    tool: 'repo.read',
  }).authorized, false);
});
