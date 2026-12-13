import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CONFIG_PATH = path.join(ROOT, '.github', 'sdlc.config.json');
export const STATUSES = ['not_started', 'in_progress', 'draft', 'approved', 'blocked', 'failed'];
export const PLACEHOLDER = /<(STORY-ID|Story Title|YYYY-MM-DD|link|user|status)>/;

export const abs = (p) => path.resolve(ROOT, p);
export const rel = (p) => path.relative(ROOT, path.resolve(ROOT, p)).split(path.sep).join('/');
export const readText = (p) => fs.readFileSync(abs(p), 'utf8').replace(/\r\n/g, '\n');
export const exists = (p) => fs.existsSync(abs(p));
export const sha = (text) => crypto.createHash('sha256').update(text).digest('hex').slice(0, 16);
export const now = () => new Date().toISOString();

export function loadConfig() {
  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
}

export function stepById(cfg, id) {
  return cfg.steps.find((s) => s.id === id);
}

export function storyDir(cfg, id) {
  return `${cfg.story.docsRoot}/${id}`;
}

export function docPath(cfg, id, step) {
  return `${storyDir(cfg, id)}/${step.doc}`;
}

export function statePath(cfg, id) {
  return `${storyDir(cfg, id)}/state.json`;
}

export function listStories(cfg) {
  const root = abs(cfg.story.docsRoot);
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('_') && !d.name.startsWith('.'))
    .map((d) => d.name)
    .sort();
}

export function loadState(cfg, id) {
  const p = statePath(cfg, id);
  if (!exists(p)) return null;
  return JSON.parse(readText(p));
}

export function saveState(cfg, id, state) {
  fs.writeFileSync(abs(statePath(cfg, id)), `${JSON.stringify(state, null, 2)}\n`);
}

export function docHash(cfg, id, step) {
  const p = docPath(cfg, id, step);
  return exists(p) ? sha(readText(p)) : null;
}

function walk(p, out) {
  const full = abs(p);
  if (!fs.existsSync(full)) return;
  if (fs.statSync(full).isFile()) {
    out.push(rel(full));
    return;
  }
  for (const name of fs.readdirSync(full).sort()) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    walk(path.join(full, name), out);
  }
}

export function codeHash(cfg) {
  const files = [];
  for (const p of cfg.codePaths || []) walk(p, files);
  const h = crypto.createHash('sha256');
  for (const f of files.sort()) h.update(`${f}\n${readText(f)}\n`);
  return h.digest('hex').slice(0, 16);
}

/** Evaluates every step of a story; an approval becomes "stale" when its document, inputs, or tracked code change. */
export function evaluate(cfg, id, state = loadState(cfg, id)) {
  const result = {};
  const currentCode = codeHash(cfg);
  for (const step of [...cfg.steps].sort((a, b) => a.order - b.order)) {
    const s = state?.steps?.[step.id] || { status: 'not_started' };
    const reasons = [];
    if (s.status === 'approved') {
      const h = docHash(cfg, id, step);
      if (!h) reasons.push(`${step.doc} is missing`);
      else if (h !== s.docHash) reasons.push(`${step.doc} changed after approval`);
      for (const input of step.inputs) {
        if (result[input]?.effective !== 'approved') reasons.push(`input "${input}" is not approved`);
        else if (s.inputHashes?.[input] !== docHash(cfg, id, stepById(cfg, input))) reasons.push(`input "${input}" changed since approval`);
      }
      if (step.trackCode && s.codeHash && s.codeHash !== currentCode) reasons.push('code changed since approval');
    }
    result[step.id] = { step, status: s.status, effective: reasons.length ? 'stale' : s.status, reasons, notes: s.notes || [] };
  }
  return result;
}

export function gate(cfg, id, stepId, evaluation = evaluate(cfg, id)) {
  const step = stepById(cfg, stepId);
  if (!step) return [`unknown step "${stepId}"`];
  return step.inputs
    .filter((i) => evaluation[i].effective !== 'approved')
    .map((i) => `input "${i}" is ${evaluation[i].effective}${evaluation[i].reasons.length ? ` (${evaluation[i].reasons.join('; ')})` : ''}`);
}

export function nextStep(cfg, id) {
  return Object.values(evaluate(cfg, id)).find((e) => e.effective !== 'approved') || null;
}

export function setStatusLine(cfg, id, step, value) {
  const p = docPath(cfg, id, step);
  if (!exists(p)) return false;
  const text = readText(p);
  const re = /^(- \*\*Status:\*\* ).*$/m;
  if (re.test(text)) {
    fs.writeFileSync(abs(p), text.replace(re, `$1${value}`));
    return true;
  }
  if (value !== 'Draft') return false;
  const storyLine = /^(- \*\*User Story:\*\* .+|\*\*Story:\*\* .+)$/m;
  if (!storyLine.test(text)) return false;
  fs.writeFileSync(abs(p), text.replace(storyLine, `$1\n- **Status:** Draft`));
  return true;
}

export function parseFrontmatter(text) {
  const m = text.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---/);
  if (!m) return null;
  const data = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (kv) data[kv[1]] = kv[2].replace(/^["']|["']$/g, '');
  }
  return data;
}

export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      re += glob[i + 2] === '/' ? '(?:.*/)?' : '.*';
      i += glob[i + 2] === '/' ? 2 : 1;
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`, 'i');
}

export const matchesAny = (p, globs) => globs.some((g) => globToRegExp(g).test(p));
