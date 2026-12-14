#!/usr/bin/env node
// SDLC workflow CLI: story state, approval gates, staleness, drift, and framework validation.
import fs from 'node:fs';
import path from 'node:path';
import {
  getEmbeddedAgentHealth,
  loadEmbeddedAgentContracts,
  validateEmbeddedAgentContracts,
} from './agent-contract.mjs';
import {
  PLACEHOLDER, STATUSES, abs, codeHash, docHash, docPath, evaluate, exists, gate, listStories,
  loadConfig, loadState, nextStep, now, parseFrontmatter, readText, saveState, setStatusLine,
  stepById, storyDir,
} from './lib.mjs';
import { MEMORY_SCOPES, MemoryStore } from './memory.mjs';
import { ObservabilityStore } from './observability.mjs';

const cfg = loadConfig();
const [command, ...rest] = process.argv.slice(2);
const positional = [];
const flags = {};
for (let i = 0; i < rest.length; i += 1) {
  if (rest[i].startsWith('--')) {
    const key = rest[i].slice(2);
    if (['json', 'strict'].includes(key)) {
      flags[key] = true;
    } else {
      flags[key] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[(i += 1)] : true;
    }
  } else positional.push(rest[i]);
}

function fail(message, code = 1) {
  console.error(`ERROR: ${message}`);
  process.exit(code);
}

function requireStory(id) {
  if (!id) fail('story ID is required');
  if (!new RegExp(cfg.story.idPattern).test(id)) fail(`"${id}" does not match story.idPattern ${cfg.story.idPattern}`);
  const state = loadState(cfg, id);
  if (!state) fail(`no state for ${id}; run: npm run -s sdlc -- new ${id} --title "<title>"`);
  return state;
}

function requireStep(stepId) {
  const step = stepById(cfg, stepId);
  if (!step) fail(`unknown step "${stepId}". Steps: ${cfg.steps.map((s) => s.id).join(', ')}`);
  return step;
}

function requireBy() {
  if (!flags.by || flags.by === true) fail('--by <name> is required to record who made the decision');
  return flags.by;
}

function log(state, step, action, note) {
  state.history = state.history || [];
  state.history.push({ at: now(), step, action, by: flags.by && flags.by !== true ? flags.by : 'Not Found', ...(note ? { note } : {}) });
}

function printStory(id) {
  const ev = evaluate(cfg, id);
  const state = loadState(cfg, id);
  console.log(`${id} — ${state.title || 'Not Found'}`);
  for (const e of Object.values(ev)) {
    const extra = e.reasons.length ? `  ⚠ ${e.reasons.join('; ')}` : '';
    console.log(`  ${e.step.order}. ${e.step.id.padEnd(15)} ${e.effective.padEnd(12)} ${e.step.doc}${extra}`);
    for (const n of e.notes.slice(-2)) console.log(`       note: ${n.text}`);
  }
  const next = nextStep(cfg, id);
  console.log(next ? `  Next: step ${next.step.order} "${next.step.id}" → ${next.step.agent}` : '  Complete: all steps approved.');
  if (state.pr?.url) console.log(`  PR: ${state.pr.url}`);
}

function printPlanResult(result, flags) {
  if (flags.json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  console.log(`Mode: ${result.plan.mode}`);
  for (const wave of result.schedule.waves) {
    console.log(`Wave: ${wave.map((task) => task.id).join(', ')}`);
    for (const task of wave) {
      console.log(`  ${task.id}: ${task.request}`);
      console.log(`    capabilities: ${task.requiredCapabilities.join(', ') || 'none'}`);
      console.log(`    agents: ${task.agents.map((agent) => agent.id).join(', ') || 'none'}`);
      console.log(`    dependencies: ${task.dependencies.join(', ') || 'none'}`);
    }
  }
}

const commands = {
  new() {
    const id = positional[0];
    if (!id || !new RegExp(cfg.story.idPattern).test(id)) fail(`story ID must match ${cfg.story.idPattern}`);
    const dir = storyDir(cfg, id);
    if (loadState(cfg, id)) fail(`${dir}/state.json already exists`);
    fs.mkdirSync(abs(dir), { recursive: true });
    const created = [];
    for (const file of fs.readdirSync(abs(cfg.story.templateDir))) {
      if (file === 'README.md' || exists(`${dir}/${file}`)) continue;
      let text = readText(`${cfg.story.templateDir}/${file}`).replaceAll('<STORY-ID>', id);
      if (flags.title && flags.title !== true) text = text.replaceAll('<Story Title>', flags.title);
      if (flags.link && flags.link !== true) text = text.replaceAll('<link>', flags.link);
      fs.writeFileSync(abs(`${dir}/${file}`), text);
      created.push(file);
    }
    const state = {
      storyId: id,
      title: flags.title && flags.title !== true ? flags.title : 'Not Found',
      link: flags.link && flags.link !== true ? flags.link : cfg.story.trackerUrl.replace('{storyId}', id),
      createdAt: now(),
      steps: Object.fromEntries(cfg.steps.map((s) => [s.id, { status: 'not_started' }])),
      pr: { url: null, branch: null },
      history: [],
    };
    log(state, null, 'created');
    saveState(cfg, id, state);
    console.log(`Created ${dir}/ (${created.length ? `added ${created.join(', ')}` : 'existing documents kept'}) and state.json`);
  },

  status() {
    const ids = positional[0] ? [positional[0]] : listStories(cfg);
    if (flags.json) {
      const out = ids.filter((id) => loadState(cfg, id)).map((id) => ({
        storyId: id,
        next: nextStep(cfg, id)?.step.id || null,
        steps: Object.fromEntries(Object.values(evaluate(cfg, id)).map((e) => [e.step.id, { status: e.effective, reasons: e.reasons }])),
      }));
      console.log(JSON.stringify(out, null, 2));
      return;
    }
    if (!ids.length) console.log('No stories. Start one with: npm run -s sdlc -- new <STORY-ID> --title "<title>"');
    for (const id of ids) {
      if (!loadState(cfg, id)) console.log(`${id} — no state.json (run: npm run -s sdlc -- new ${id})`);
      else printStory(id);
    }
  },

  next() {
    requireStory(positional[0]);
    const n = nextStep(cfg, positional[0]);
    if (!n) return console.log('Complete: all steps approved.');
    const blockers = gate(cfg, positional[0], n.step.id);
    console.log(JSON.stringify({ step: n.step.id, order: n.step.order, agent: n.step.agent, doc: docPath(cfg, positional[0], n.step), status: n.effective, reasons: n.reasons, ready: blockers.length === 0, blockers }, null, 2));
  },

  check() {
    requireStory(positional[0]);
    requireStep(positional[1]);
    const blockers = gate(cfg, positional[0], positional[1]);
    if (blockers.length) fail(`step "${positional[1]}" is not ready:\n  - ${blockers.join('\n  - ')}`);
    console.log(`OK: all inputs of "${positional[1]}" are approved and current.`);
  },

  set() {
    const [id, stepId, status] = positional;
    const state = requireStory(id);
    const step = requireStep(stepId);
    if (!STATUSES.includes(status) || status === 'approved') fail(`status must be one of ${STATUSES.filter((s) => s !== 'approved').join(', ')} (use "approve" to approve)`);
    const prev = state.steps[step.id]?.status;
    state.steps[step.id] = { ...state.steps[step.id], status };
    if (prev === 'approved' || status === 'draft') setStatusLine(cfg, id, step, 'Draft');
    if (flags.note && flags.note !== true) {
      state.steps[step.id].notes = [...(state.steps[step.id].notes || []), { at: now(), text: flags.note }];
    }
    log(state, step.id, `status:${status}`, flags.note);
    saveState(cfg, id, state);
    console.log(`${id}/${step.id} → ${status}`);
  },

  note() {
    const [id, stepId, ...text] = positional;
    const state = requireStory(id);
    const step = requireStep(stepId);
    if (!text.length) fail('note text is required');
    state.steps[step.id].notes = [...(state.steps[step.id].notes || []), { at: now(), text: text.join(' ') }];
    log(state, step.id, 'note', text.join(' '));
    saveState(cfg, id, state);
    console.log(`Note added to ${id}/${step.id}`);
  },

  approve() {
    const [id, stepId] = positional;
    const state = requireStory(id);
    const step = requireStep(stepId);
    const by = requireBy();
    const blockers = gate(cfg, id, step.id);
    if (blockers.length) fail(`cannot approve "${step.id}":\n  - ${blockers.join('\n  - ')}`);
    const p = docPath(cfg, id, step);
    if (!exists(p)) fail(`${p} does not exist`);
    const placeholder = readText(p).match(PLACEHOLDER);
    if (placeholder) fail(`${p} still contains the placeholder ${placeholder[0]}; replace it or mark it **Not Found**`);
    if (!setStatusLine(cfg, id, step, 'Approved')) fail(`${p} has no "- **Status:**" line`);
    state.steps[step.id] = {
      ...state.steps[step.id],
      status: 'approved',
      approvedBy: by,
      approvedAt: now(),
      docHash: docHash(cfg, id, step),
      inputHashes: Object.fromEntries(step.inputs.map((i) => [i, docHash(cfg, id, stepById(cfg, i))])),
      ...(step.trackCode ? { codeHash: codeHash(cfg) } : {}),
    };
    log(state, step.id, 'approved', flags.note);
    saveState(cfg, id, state);
    console.log(`Approved ${id}/${step.id} by ${by}`);
  },

  reopen() {
    const [id, stepId] = positional;
    const state = requireStory(id);
    const step = requireStep(stepId);
    requireBy();
    state.steps[step.id] = { ...state.steps[step.id], status: 'draft' };
    setStatusLine(cfg, id, step, 'Draft');
    log(state, step.id, 'reopened', flags.note);
    saveState(cfg, id, state);
    const downstream = cfg.steps.filter((s) => s.order > step.order && state.steps[s.id]?.status === 'approved').map((s) => s.id);
    console.log(`Reopened ${id}/${step.id}.${downstream.length ? ` Approvals now stale: ${downstream.join(', ')}` : ''}`);
  },

  'record-pr'() {
    const [id] = positional;
    const state = requireStory(id);
    if (!flags.url || flags.url === true) fail('--url is required');
    state.pr = { url: flags.url, branch: flags.branch && flags.branch !== true ? flags.branch : state.pr?.branch || null, recordedAt: now() };
    log(state, 'pr', 'pr-recorded', flags.url);
    saveState(cfg, id, state);
    console.log(`Recorded PR ${flags.url} for ${id}`);
  },

  integrations() {
    const integrations = Object.entries(cfg.integrations || {});
    if (!integrations.length) {
      console.log('No integrations configured.');
      return;
    }
    if (flags.json) {
      console.log(JSON.stringify(Object.fromEntries(integrations), null, 2));
      return;
    }
    for (const [name, integration] of integrations) {
      console.log(`${name}: MCP=${integration.mcpServer} | auth=${integration.auth} | readOnly=${integration.readOnly} | steps=${integration.allowedSteps.join(', ')}`);
      console.log(`  ${integration.purpose}`);
      console.log(`  fallback: ${integration.fallback}`);
    }
  },

  memory() {
    const [action, scope] = positional;
    const store = new MemoryStore();
    if (!action) fail(`memory action is required: put, get, retrieve, context, prune`);

    if (action === 'put') {
      if (!MEMORY_SCOPES.includes(scope)) fail(`memory scope must be one of ${MEMORY_SCOPES.join(', ')}`);
      if (!flags.key || flags.key === true) fail('--key is required');
      if (!flags.value || flags.value === true) fail('--value is required');
      let content;
      try { content = JSON.parse(flags.value); }
      catch { content = flags.value; }
      const ttlSeconds = flags.ttl && flags.ttl !== true ? Number(flags.ttl) : null;
      if (ttlSeconds !== null && (!Number.isInteger(ttlSeconds) || ttlSeconds < 0)) fail('--ttl must be a non-negative integer');
      const entry = store.put({
        scope,
        namespace: flags.namespace && flags.namespace !== true ? flags.namespace : 'default',
        key: flags.key,
        content,
        summary: flags.summary && flags.summary !== true ? flags.summary : null,
        tags: flags.tags && flags.tags !== true ? flags.tags.split(',').map((tag) => tag.trim()).filter(Boolean) : [],
        source: flags.source && flags.source !== true ? flags.source : null,
        ttlSeconds,
      });
      console.log(flags.json ? JSON.stringify(entry, null, 2) : `Stored ${scope}/${entry.namespace}:${entry.key} v${entry.version}`);
      return;
    }

    if (action === 'get') {
      if (scope && !MEMORY_SCOPES.includes(scope)) fail(`memory scope must be one of ${MEMORY_SCOPES.join(', ')}`);
      const entries = scope
        ? store.get(scope, { namespace: flags.namespace || 'default', key: flags.key || null })
        : MEMORY_SCOPES.flatMap((item) => store.retrieve({ scopes: [item], namespace: flags.namespace || null }));
      console.log(flags.json ? JSON.stringify(entries, null, 2) : entries.map((entry) => `${entry.scope}/${entry.namespace}:${entry.key} v${entry.version} — ${entry.summary}`).join('\n') || 'No memory entries.');
      return;
    }

    if (action === 'retrieve') {
      const entries = store.retrieve({
        query: positional.slice(1).join(' '),
        scopes: flags.scope && flags.scope !== true ? flags.scope.split(',').filter((item) => MEMORY_SCOPES.includes(item)) : null,
        namespace: flags.namespace && flags.namespace !== true ? flags.namespace : null,
        limit: flags.limit && flags.limit !== true ? Number(flags.limit) : 20,
        key: flags.key && flags.key !== true ? flags.key : null,
      });
      console.log(flags.json ? JSON.stringify(entries, null, 2) : entries.map((entry) => `${entry.scope}/${entry.namespace}:${entry.key} — ${entry.summary}`).join('\n') || 'No matching memory.');
      return;
    }

    if (action === 'context') {
      const context = store.buildContext({
        projectId: flags.project || path.basename(process.cwd()),
        userId: flags.user,
        workflowId: flags.workflow || flags.story,
        storyId: flags.story,
        taskId: flags.task,
        agentId: flags.agent,
        limit: flags.limit && flags.limit !== true ? Number(flags.limit) : 10,
      });
      console.log(JSON.stringify(context, null, 2));
      return;
    }

    if (action === 'prune') {
      const removed = store.prune(scope && MEMORY_SCOPES.includes(scope) ? scope : null);
      console.log(`Pruned ${removed} expired memory entry/entries.`);
      return;
    }

    fail(`unknown memory action "${action}"`);
  },

  observability() {
    const action = positional[0] || 'report';
    const store = new ObservabilityStore();
    if (!['report', 'traces', 'logs'].includes(action)) fail(`unknown observability action "${action}"`);
    if (action === 'traces') {
      const spans = store.readJsonl('spans.jsonl');
      console.log(flags.json ? JSON.stringify(spans, null, 2) : spans.map((span) => `${span.traceId} ${span.spanId} ${span.event} ${span.name || ''} ${span.status || ''}`).join('\n') || 'No traces.');
      return;
    }
    if (action === 'logs') {
      const logs = store.readJsonl('logs.jsonl');
      console.log(flags.json ? JSON.stringify(logs, null, 2) : logs.map((log) => `${log.timestamp} ${log.level.toUpperCase()} ${log.traceId || '-'} ${log.event} ${log.message}`).join('\n') || 'No structured logs.');
      return;
    }
    const report = store.report({
      workflowId: flags.workflow && flags.workflow !== true ? flags.workflow : null,
      frameworkVersion: flags.version && flags.version !== true ? flags.version : null,
    });
    console.log(flags.json ? JSON.stringify(report, null, 2) : [
      `Observability report generated: ${report.generatedAt}`,
      `Executions: ${report.totals.executions}`,
      `Task completion: ${(report.totals.taskCompletionRate * 100).toFixed(1)}%`,
      `Agent reliability: ${(report.totals.agentReliability * 100).toFixed(1)}%`,
      `Average duration: ${report.totals.averageDurationMs.toFixed(1)} ms`,
      `Tokens: ${report.totals.totalTokens} (input ${report.totals.inputTokens}, output ${report.totals.outputTokens})`,
      `Tool calls: ${report.totals.toolCalls}`,
      `Retries: ${report.totals.retries}`,
      `Cost: $${report.totals.costUsd.toFixed(6)}`,
      `Average output quality: ${report.totals.averageOutputQuality.toFixed(3)}`,
      `Model usage: ${JSON.stringify(report.modelUsage)}`,
      `Framework comparisons: ${JSON.stringify(report.byFrameworkVersion)}`,
    ].join('\n'));
  },

  agents() {
    const contracts = loadEmbeddedAgentContracts().map((entry) => entry.frontmatter).filter(Boolean);
    if (flags.json) {
      console.log(JSON.stringify(contracts, null, 2));
      return;
    }
    for (const contract of contracts) {
      console.log(`${contract['contract-id']} | ${contract.name}`);
      console.log(`  description: ${contract.description}`);
      console.log(`  capabilities: ${contract.capabilities}`);
      console.log(`  lifecycle: ${contract.lifecycle}`);
      console.log(`  execution: ${contract.execution}`);
      console.log(`  health: ${contract['health-status']}`);
    }
  },

  plan() {
    const request = positional.join(' ').trim();
    if (!request) fail('request text is required');
    void import('./orchestrator.mjs').then(async ({ AgentOrchestrator }) => {
      const result = await new AgentOrchestrator().orchestrate(request, { planOnly: true });
      printPlanResult(result, flags);
    }).catch((error) => fail(`orchestrator unavailable: ${error.message}`));
  },

  'agent-health'() {
    const [name] = positional;
    if (!name) {
      const health = Object.fromEntries(loadEmbeddedAgentContracts()
        .map((entry) => entry.frontmatter)
        .filter(Boolean)
        .map((contract) => [contract['contract-id'], getEmbeddedAgentHealth(contract['contract-id'])]));
      console.log(JSON.stringify(health, null, 2));
      return;
    }
    const health = getEmbeddedAgentHealth(name);
    if (!health) fail(`unknown agent "${name}"`);
    console.log(JSON.stringify(health, null, 2));
  },

  'record-source'() {
    const [id, source] = positional;
    const state = requireStory(id);
    if (!source || !cfg.integrations?.[source]) fail(`integration must be one of ${Object.keys(cfg.integrations || {}).join(', ')}`);
    if (!flags.url && !flags.ref) fail('provide --url or --ref for the external source');
    const entry = {
      integration: source,
      url: flags.url && flags.url !== true ? flags.url : null,
      ref: flags.ref && flags.ref !== true ? flags.ref : null,
      title: flags.title && flags.title !== true ? flags.title : null,
      step: flags.step && flags.step !== true ? flags.step : null,
      at: now(),
    };
    state.sources = state.sources || [];
    state.sources.push(entry);
    log(state, entry.step || null, `source:${source}`, entry.url || entry.ref);
    saveState(cfg, id, state);
    console.log(`Recorded ${source} source for ${id}`);
  },

  drift() {
    const ids = positional[0] ? [positional[0]] : listStories(cfg);
    const pkg = JSON.parse(readText('package.json'));
    let count = 0;
    for (const id of ids) {
      for (const step of cfg.steps) {
        const p = docPath(cfg, id, step);
        if (!exists(p)) continue;
        readText(p).split('\n').forEach((line, i) => {
          const at = `${p}:${i + 1}`;
          for (const [, token] of line.matchAll(/`([^`\s]+)`/g)) {
            if (/^(src|test|e2e|scripts|docs|\.github)\//.test(token) && !/[<>*{}]/.test(token) && !exists(token)) {
              console.log(`${at}: referenced path \`${token}\` does not exist`); count += 1;
            }
          }
          for (const [, script] of line.matchAll(/`npm run(?: -s)? ([\w:-]+)/g)) {
            if (!pkg.scripts?.[script]) { console.log(`${at}: \`npm run ${script}\` is not a package.json script`); count += 1; }
          }
          if (/Not Found/.test(line)) {
            for (const probe of cfg.drift?.notFoundProbes || []) {
              if (new RegExp(probe.pattern, 'i').test(line) && pkg.scripts?.[probe.requiresScript]) {
                console.log(`${at}: ${probe.message}`); count += 1;
              }
            }
          }
        });
      }
    }
    console.log(count ? `${count} drift item(s) found.` : 'No drift found.');
    if (count && flags.strict) process.exit(1);
  },

  validate() {
    const errors = [];
    const warnings = [];
    errors.push(...validateEmbeddedAgentContracts());
    const agentsDir = '.github/agents';
    const agents = new Map();
    for (const f of fs.readdirSync(abs(agentsDir)).filter((n) => n.endsWith('.agent.md'))) {
      const fm = parseFrontmatter(readText(`${agentsDir}/${f}`));
      if (!fm?.name || !fm?.description) errors.push(`${agentsDir}/${f}: frontmatter needs name and description`);
      else {
        if (!fm['contract-id']) errors.push(`${agentsDir}/${f}: frontmatter needs contract-id`);
        if (agents.has(fm.name)) errors.push(`${agentsDir}/${f}: duplicate agent name "${fm.name}"`);
        else agents.set(fm.name, f);
      }
    }
    const ids = new Set();
    for (const step of cfg.steps) {
      if (ids.has(step.id)) errors.push(`config: duplicate step "${step.id}"`);
      for (const i of step.inputs) if (!ids.has(i)) errors.push(`config: step "${step.id}" input "${i}" must be an earlier step`);
      ids.add(step.id);
      if (!agents.has(step.agent)) errors.push(`config: agent "${step.agent}" for step "${step.id}" not found in ${agentsDir}`);
      if (!exists(`${cfg.story.templateDir}/${step.doc}`)) errors.push(`config: template ${cfg.story.templateDir}/${step.doc} is missing`);
    }
    if (cfg.orchestrator && !agents.has(cfg.orchestrator)) errors.push(`config: orchestrator "${cfg.orchestrator}" not found`);

    if (exists('.vscode/mcp.json')) {
      try {
        const mcp = JSON.parse(readText('.vscode/mcp.json'));
        const servers = mcp.servers || {};
        for (const [name, integration] of Object.entries(cfg.integrations || {})) {
          if (!servers[integration.mcpServer]) errors.push(`.vscode/mcp.json: MCP server "${integration.mcpServer}" for integration "${name}" is missing`);
        }
        for (const serverName of new Set(Object.values(cfg.integrations || {}).map((i) => i.mcpServer))) {
          if (!servers[serverName]) continue;
          const server = servers[serverName];
          if (serverName === 'jira' && server.type !== 'stdio') errors.push('.vscode/mcp.json: Jira MCP server must use stdio');
          if (serverName === 'github' && server.type !== 'http') warnings.push('.vscode/mcp.json: GitHub MCP is expected to use the hosted HTTP server unless an approved local implementation is configured');
          if (serverName === 'playwright' && server.type !== 'stdio') errors.push('.vscode/mcp.json: Playwright MCP must use stdio');
        }
      } catch (err) {
        errors.push(`.vscode/mcp.json: ${err.message}`);
      }
    } else {
      errors.push('.vscode/mcp.json is missing');
    }

    const pkg = JSON.parse(readText('package.json'));
    const instructions = exists('.github/copilot-instructions.md') ? readText('.github/copilot-instructions.md') : '';
    for (const [key, cmd] of Object.entries(cfg.commands)) {
      const script = cmd.match(/^npm (?:run )?([\w:-]+)/)?.[1];
      if (script && !['install', 'ci', 'audit', 'run'].includes(script) && !pkg.scripts?.[script]) errors.push(`config: command ${key} "${cmd}" has no package.json script`);
      if (!instructions.includes(cmd)) warnings.push(`copilot-instructions.md does not mention command "${cmd}" (${key})`);
    }

    for (const dir of ['.github/prompts']) {
      if (!exists(dir)) continue;
      for (const f of fs.readdirSync(abs(dir)).filter((n) => n.endsWith('.prompt.md'))) {
        const fm = parseFrontmatter(readText(`${dir}/${f}`));
        if (!fm?.description) errors.push(`${dir}/${f}: frontmatter needs description`);
        if (fm?.agent && !agents.has(fm.agent) && !['agent', 'ask', 'edit', 'plan'].includes(fm.agent)) errors.push(`${dir}/${f}: unknown agent "${fm.agent}"`);
      }
    }
    if (exists('.github/skills')) {
      for (const d of fs.readdirSync(abs('.github/skills'))) {
        const p = `.github/skills/${d}/SKILL.md`;
        if (!exists(p)) { errors.push(`${p} is missing`); continue; }
        const fm = parseFrontmatter(readText(p));
        if (fm?.name !== d || !fm?.description) errors.push(`${p}: frontmatter needs name "${d}" and description`);
      }
    }
    if (exists('.github/hooks')) {
      for (const f of fs.readdirSync(abs('.github/hooks')).filter((n) => n.endsWith('.json'))) {
        try {
          const h = JSON.parse(readText(`.github/hooks/${f}`));
          if (h.version !== 1) errors.push(`.github/hooks/${f}: version must be 1`);
          for (const entries of Object.values(h.hooks || {})) {
            for (const e of entries) {
              const script = (e.command || e.bash || '').match(/node\s+(\S+\.mjs)/)?.[1];
              if (script && !exists(script)) errors.push(`.github/hooks/${f}: script ${script} not found`);
            }
          }
        } catch (err) { errors.push(`.github/hooks/${f}: ${err.message}`); }
      }
    }

    const templateHeadings = (doc) => readText(`${cfg.story.templateDir}/${doc}`).split('\n').filter((l) => /^## /.test(l));
    for (const id of listStories(cfg)) {
      if (!new RegExp(cfg.story.idPattern).test(id)) { errors.push(`docs/${id}: folder name does not match story.idPattern`); continue; }
      const state = loadState(cfg, id);
      if (!state) { errors.push(`docs/${id}: state.json is missing`); continue; }
      if (state.storyId !== id) errors.push(`docs/${id}/state.json: storyId "${state.storyId}" does not match folder`);
      const ev = evaluate(cfg, id, state);
      for (const step of cfg.steps) {
        const s = state.steps?.[step.id];
        if (!s || !STATUSES.includes(s.status)) { errors.push(`docs/${id}/state.json: step "${step.id}" has invalid status`); continue; }
        const p = docPath(cfg, id, step);
        if (s.status !== 'not_started' && exists(p)) {
          const text = readText(p);
          const missing = templateHeadings(step.doc).filter((h) => !text.split('\n').includes(h));
          if (missing.length) errors.push(`${p}: missing template sections ${missing.join(' | ')}`);
          const line = text.match(/^- \*\*Status:\*\* (.*)$/m)?.[1]?.trim();
          if ((s.status === 'approved') !== (line === 'Approved')) errors.push(`${p}: Status line "${line}" disagrees with state "${s.status}"`);
        }
        if (s.status === 'approved' && !s.approvedBy) errors.push(`docs/${id}/state.json: "${step.id}" approved without approvedBy`);
        if (ev[step.id].effective === 'stale') (flags.strict ? errors : warnings).push(`docs/${id}: "${step.id}" approval is stale (${ev[step.id].reasons.join('; ')})`);
      }
    }
    for (const w of warnings) console.log(`WARN  ${w}`);
    for (const e of errors) console.log(`ERROR ${e}`);
    console.log(`Validation: ${errors.length} error(s), ${warnings.length} warning(s).`);
    if (errors.length) process.exit(1);
  },

  help() {
    console.log(`Usage: npm run -s sdlc -- <command>
  new <ID> [--title t] [--link url]       Create/adopt docs/<ID>/ from the template and state.json
  status [ID] [--json]                    Show step status, stale approvals, and the next step
  next <ID>                               JSON for the next step to run and whether it is ready
  check <ID> <step>                       Gate: exit 1 unless all inputs are approved and current
  set <ID> <step> <status> [--note t]     in_progress | draft | blocked | failed | not_started
  note <ID> <step> <text...>              Add a note without changing status
  approve <ID> <step> --by <name>         Record human approval with document/input/code hashes
  reopen <ID> <step> --by <name>          Return an approved step to draft (downstream becomes stale)
  record-pr <ID> --url <url> [--branch b] Record the created pull request
  integrations [--json]                   List centralized Jira, Confluence, GitHub, and Playwright integration metadata
  memory put <scope> --key k --value v   Store scoped context (optional --namespace, --summary, --tags, --ttl, --source)
  memory get [scope] [--namespace n]     Read active scoped memory entries
  memory retrieve [query] [--scope s]    Search relevant memory; use --namespace and --limit to narrow
  memory context [--story id]            Build a summarized multi-level context bundle
  memory prune [scope]                    Remove expired memory entries
  observability [report|traces|logs]      Show metrics, distributed traces, or structured logs
  record-source <ID> <integration>        Record an external source; use --url or --ref and optional --step/--title
  agents [--json]                         List standardized agent contracts
  agent-health [ID or name] [--json]      Report registered agent health metadata
  drift [ID] [--strict]                   Find doc claims that no longer match the repository
  validate [--strict]                     Validate config, agents, prompts, skills, hooks, and stories
Steps: ${cfg.steps.map((s) => s.id).join(', ')}`);
  },
};

(commands[command] || commands.help)();
