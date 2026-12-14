import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const MEMORY_SCOPES = [
  'user',
  'project',
  'workflow',
  'task',
  'agent',
  'historical',
  'knowledge',
];

export function summarizeValue(value, limit = 240) {
  let text;
  if (typeof value === 'string') text = value;
  else {
    try { text = JSON.stringify(value); }
    catch { text = String(value); }
  }
  text = text.replace(/\s+/g, ' ').trim();
  return text.length <= limit ? text : `${text.slice(0, limit - 1)}…`;
}

function safeNamespace(value) {
  return String(value || 'default').replace(/[^a-zA-Z0-9_.:-]/g, '_');
}

function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch { return fallback; }
}

export class MemoryStore {
  constructor(options = {}) {
    this.root = path.resolve(options.root || path.join(process.cwd(), '.sdlc', 'memory'));
    this.now = options.now || (() => new Date());
  }

  scopeFile(scope, namespace) {
    if (!MEMORY_SCOPES.includes(scope)) throw new Error(`unknown memory scope "${scope}"`);
    const dir = path.join(this.root, scope);
    fs.mkdirSync(dir, { recursive: true });
    return path.join(dir, `${safeNamespace(namespace)}.json`);
  }

  read(scope, namespace = 'default') {
    const file = this.scopeFile(scope, namespace);
    const entries = readJson(file, []);
    return Array.isArray(entries) ? entries : [];
  }

  write(scope, namespace, entries) {
    fs.writeFileSync(this.scopeFile(scope, namespace), `${JSON.stringify(entries, null, 2)}\n`);
  }

  put(input) {
    const scope = input.scope;
    const namespace = input.namespace || 'default';
    const key = String(input.key || '').trim();
    if (!key) throw new Error('memory key is required');
    const now = this.now();
    const timestamp = now.toISOString();
    const ttlSeconds = Number.isInteger(input.ttlSeconds) ? input.ttlSeconds : null;
    const entries = this.read(scope, namespace);
    const existing = entries.find((entry) => entry.key === key);
    const version = (existing?.version || 0) + 1;
    const entry = {
      id: existing?.id || crypto.randomUUID(),
      scope,
      namespace,
      key,
      summary: summarizeValue(input.summary || input.content),
      content: input.content,
      tags: Array.isArray(input.tags) ? [...new Set(input.tags.map(String))] : [],
      source: input.source || null,
      metadata: input.metadata && typeof input.metadata === 'object' ? input.metadata : {},
      version,
      createdAt: existing?.createdAt || timestamp,
      updatedAt: timestamp,
      expiresAt: ttlSeconds && ttlSeconds > 0
        ? new Date(now.getTime() + ttlSeconds * 1000).toISOString()
        : input.expiresAt || null,
      versions: [...(existing?.versions || [])],
    };
    if (existing) entry.versions.push({
      version: existing.version,
      summary: existing.summary,
      content: existing.content,
      updatedAt: existing.updatedAt,
    });
    const next = existing
      ? entries.map((item) => item.key === key ? entry : item)
      : [...entries, entry];
    this.write(scope, namespace, next);
    return entry;
  }

  get(scope, options = {}) {
    const entries = this.read(scope, options.namespace || 'default');
    const now = this.now();
    return entries
      .filter((entry) => !entry.expiresAt || new Date(entry.expiresAt) > now)
      .filter((entry) => !options.key || entry.key === options.key);
  }

  retrieve(options = {}) {
    const query = String(options.query || '').trim().toLowerCase();
    const queryWords = query.split(/[^a-z0-9]+/).filter((word) => word.length >= 2);
    const scopes = (options.scopes && options.scopes.length ? options.scopes : MEMORY_SCOPES)
      .filter((scope) => MEMORY_SCOPES.includes(scope));
    const namespace = options.namespace ? String(options.namespace) : null;
    const now = this.now();
    const entries = [];
    for (const scope of scopes) {
      const dir = path.join(this.root, scope);
      if (!fs.existsSync(dir)) continue;
      for (const file of fs.readdirSync(dir).filter((name) => name.endsWith('.json'))) {
        const fileNamespace = file.slice(0, -5);
        if (namespace && fileNamespace !== safeNamespace(namespace)) continue;
        for (const entry of readJson(path.join(dir, file), [])) {
          if (entry.expiresAt && new Date(entry.expiresAt) <= now) continue;
          if (options.key && entry.key !== options.key) continue;
          const haystack = [
            entry.key,
            entry.summary,
            JSON.stringify(entry.content),
            ...(entry.tags || []),
          ].join(' ').toLowerCase();
          const score = queryWords.reduce((total, word) => total + (haystack.includes(word) ? 1 : 0), 0);
          if (!query || score > 0) entries.push({ ...entry, _score: query ? score : 0 });
        }
      }
    }
    return entries
      .sort((a, b) => b._score - a._score
        || String(b.updatedAt).localeCompare(String(a.updatedAt))
        || a.key.localeCompare(b.key))
      .slice(0, Number.isInteger(options.limit) && options.limit >= 0 ? options.limit : 20)
      .map((entry) => {
        const copy = { ...entry };
        delete copy._score;
        return copy;
      });
  }

  prune(scope = null) {
    const scopes = scope ? [scope] : MEMORY_SCOPES;
    let removed = 0;
    const now = this.now();
    for (const currentScope of scopes) {
      const dir = path.join(this.root, currentScope);
      if (!fs.existsSync(dir)) continue;
      for (const file of fs.readdirSync(dir).filter((name) => name.endsWith('.json'))) {
        const entries = readJson(path.join(dir, file), []);
        const kept = entries.filter((entry) => !entry.expiresAt || new Date(entry.expiresAt) > now);
        removed += entries.length - kept.length;
        if (kept.length) fs.writeFileSync(path.join(dir, file), `${JSON.stringify(kept, null, 2)}\n`);
        else fs.unlinkSync(path.join(dir, file));
      }
    }
    return removed;
  }

  recordExecution(input) {
    const namespace = input.workflowId || input.storyId || input.taskId || 'default';
    const key = `execution:${input.taskId || 'task'}:${input.agentId || 'agent'}:${input.at || this.now().toISOString()}`;
    return this.put({
      scope: 'historical',
      namespace,
      key,
      summary: input.summary || `${input.agentId || 'agent'} ${input.status || 'completed'}`,
      content: input.content || { status: input.status || 'completed' },
      tags: ['execution', ...(input.tags || [])],
      source: input.source || 'orchestrator',
      ttlSeconds: Number.isInteger(input.ttlSeconds) ? input.ttlSeconds : 30 * 24 * 60 * 60,
      metadata: {
        workflowId: input.workflowId || null,
        storyId: input.storyId || null,
        taskId: input.taskId || null,
        agentId: input.agentId || null,
        status: input.status || 'completed',
      },
    });
  }

  recordCheckpoint(input) {
    const namespace = input.workflowId || input.storyId || 'default';
    const taskId = String(input.taskId || 'workflow');
    const agentId = String(input.agentId || 'orchestrator');
    return this.put({
      scope: 'workflow',
      namespace,
      key: `checkpoint:${taskId}:${agentId}`,
      summary: input.summary || `${taskId}:${agentId}:${input.status || 'running'}`,
      content: input.content || { status: input.status || 'running' },
      tags: ['checkpoint', 'workflow', ...(input.tags || [])],
      source: input.source || 'orchestrator',
      ttlSeconds: Number.isInteger(input.ttlSeconds) ? input.ttlSeconds : 30 * 24 * 60 * 60,
      metadata: {
        workflowId: input.workflowId || null,
        storyId: input.storyId || null,
        taskId,
        agentId,
        status: input.status || 'running',
        attempt: Number.isInteger(input.attempt) ? input.attempt : 0,
      },
    });
  }

  getCheckpoint(options = {}) {
    const namespace = options.workflowId || options.storyId || 'default';
    const taskId = String(options.taskId || 'workflow');
    const agentId = String(options.agentId || 'orchestrator');
    return this.get('workflow', { namespace, key: `checkpoint:${taskId}:${agentId}` })[0] || null;
  }

  buildContext(options = {}) {
    const projectId = options.projectId || path.basename(process.cwd());
    const userId = options.userId || process.env.SDLC_USER_ID || process.env.USERNAME || 'default';
    const workflowId = options.workflowId || options.storyId || 'default';
    const taskId = options.taskId || 'default';
    const agentId = options.agentId || 'default';
    const common = { limit: options.limit || 10 };
    const knowledge = this.retrieve({ scopes: ['knowledge'], namespace: safeNamespace(projectId), ...common });
    const knowledgeRoot = path.join(process.cwd(), 'docs', '_knowledge');
    if (fs.existsSync(knowledgeRoot)) {
      for (const file of fs.readdirSync(knowledgeRoot).filter((name) => name.endsWith('.md'))) {
        const text = fs.readFileSync(path.join(knowledgeRoot, file), 'utf8');
        for (const line of text.split('\n').filter((item) => item.trim().startsWith('|') && !item.includes('---'))) {
          if (/^\|\s*(ID|---)/.test(line)) continue;
          knowledge.push({
            scope: 'knowledge',
            namespace: projectId,
            key: `${file}:${summarizeValue(line, 80)}`,
            summary: summarizeValue(line),
            content: line,
            tags: ['knowledge-file', file],
            source: `docs/_knowledge/${file}`,
            version: 1,
            updatedAt: this.now().toISOString(),
          });
        }
      }
    }
    return {
      version: 1,
      user: this.retrieve({ scopes: ['user'], namespace: safeNamespace(userId), ...common }),
      project: this.retrieve({ scopes: ['project'], namespace: safeNamespace(projectId), ...common }),
      workflow: this.retrieve({ scopes: ['workflow'], namespace: safeNamespace(workflowId), ...common }),
      task: this.retrieve({ scopes: ['task'], namespace: safeNamespace(taskId), ...common }),
      agent: this.retrieve({ scopes: ['agent'], namespace: safeNamespace(agentId), ...common }),
      historical: this.retrieve({
        scopes: ['historical'],
        ...(options.workflowId || options.storyId ? { namespace: safeNamespace(workflowId) } : {}),
        ...common,
      }),
      knowledge: knowledge.slice(0, common.limit),
    };
  }
}
