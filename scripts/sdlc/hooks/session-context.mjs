#!/usr/bin/env node
// sessionStart hook: injects the current SDLC story status so every session starts with workflow context.
import fs from 'node:fs';
import path from 'node:path';
import { evaluate, listStories, loadConfig, loadState, nextStep } from '../lib.mjs';
import { MemoryStore } from '../memory.mjs';

try {
  fs.readFileSync(0, 'utf8');
  const cfg = loadConfig();
  const lines = ['Agentic SDLC status (from docs/<STORY-ID>/state.json; run "npm run -s sdlc -- status" for details):'];
  for (const id of listStories(cfg)) {
    if (!loadState(cfg, id)) continue;
    const stale = Object.values(evaluate(cfg, id)).filter((e) => e.effective === 'stale').map((e) => e.step.id);
    const next = nextStep(cfg, id);
    lines.push(`- ${id}: ${next ? `next step "${next.step.id}" (${next.effective}) via ${next.step.agent}` : 'complete'}${stale.length ? `; stale approvals: ${stale.join(', ')}` : ''}`);
  }
  if (lines.length === 1) lines.push('- No stories yet. Start with the /new-story prompt.');
  lines.push(`Shared knowledge: ${cfg.story.knowledgeDir}/ (decisions and lessons learned).`);
  lines.push(`Integrations: ${Object.keys(cfg.integrations || {}).join(', ')} — registry .github/sdlc.config.json, MCP .vscode/mcp.json.`);
  const memory = new MemoryStore();
  const context = memory.buildContext({
    projectId: path.basename(process.cwd()),
    workflowId: listStories(cfg)[0] || 'default',
  });
  const summaries = [...context.workflow, ...context.task, ...context.agent, ...context.historical]
    .slice(0, 5)
    .map((entry) => entry.summary);
  if (summaries.length) lines.push(`Relevant memory: ${summaries.join(' | ')}`);
  process.stdout.write(JSON.stringify({ additionalContext: lines.join('\n') }));
} catch (err) {
  console.error(`SDLC session-context hook error: ${err.message}`);
  process.stdout.write('{}');
}
