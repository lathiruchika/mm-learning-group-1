#!/usr/bin/env node
// preToolUse guard: blocks destructive commands, secrets, commits without the trailer,
// direct edits to state.json or approved story documents, and (with --allow) edits outside an agent's scope.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, evaluate, loadConfig, loadState, matchesAny, rel } from '../lib.mjs';

const respond = (obj) => {
  process.stdout.write(JSON.stringify(obj));
  process.exit(0);
};
const deny = (reason) => respond({
  permissionDecision: 'deny',
  permissionDecisionReason: `SDLC guard: ${reason}`,
});

const WRITE_TOOL = /(edit|create|write|replace|patch|insert|delete|str_replace|multi_replace)/i;
const SHELL_TOOL = /^(bash|powershell|shell|run_in_terminal|runInTerminal|execute|terminal)$/i;

function argValue(name) {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : undefined;
}

function collectPaths(args) {
  const paths = [];
  for (const key of ['path', 'filePath', 'file_path', 'filename', 'target']) {
    if (typeof args?.[key] === 'string') paths.push(args[key]);
  }
  for (const key of ['files', 'paths', 'filePaths']) {
    if (Array.isArray(args?.[key])) paths.push(...args[key].map((f) => (typeof f === 'string' ? f : f?.path || f?.filePath)).filter(Boolean));
  }
  const patch = typeof args === 'string' ? args : args?.input || args?.patch;
  if (typeof patch === 'string') {
    for (const [, p] of patch.matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm)) paths.push(p.trim());
  }
  return paths.map((p) => {
    const full = path.isAbsolute(p) ? p : path.resolve(ROOT, p);
    const inRepo = !path.relative(ROOT, full).startsWith('..');
    return inRepo ? rel(full) : null;
  }).filter(Boolean);
}

function collectText(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectText(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => collectText(v, out));
  return out;
}

function findSecret(cfg, text) {
  for (const s of cfg.governance.secretPatterns) {
    if (new RegExp(s.pattern, s.flags || '').test(text)) return s.name;
  }
  return null;
}

function approvedDocOwner(cfg, file) {
  const m = file.match(new RegExp(`^${cfg.story.docsRoot}/([^/]+)/([^/]+)$`));
  if (!m) return null;
  const step = cfg.steps.find((s) => s.doc === m[2]);
  if (!step || !loadState(cfg, m[1])) return null;
  return evaluate(cfg, m[1])[step.id].status === 'approved' ? { id: m[1], step: step.id } : null;
}

function main() {
  const cfg = loadConfig();
  const event = JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
  const toolName = event.toolName ?? event.tool_name ?? '';
  let args = event.toolArgs ?? event.tool_input ?? {};
  if (typeof args === 'string') {
    try { args = JSON.parse(args); } catch { /* keep raw string, e.g. apply_patch input */ }
  }
  const command = typeof args?.command === 'string' ? args.command : null;

  if (command && (SHELL_TOOL.test(toolName) || !WRITE_TOOL.test(toolName))) {
    for (const rule of cfg.governance.blockedCommands) {
      if (new RegExp(rule.pattern, 'i').test(command)) deny(`${rule.reason} Ask the user to run it manually if it is really required.`);
    }
    if (/git\s+commit\b/.test(command) && /\s-(m|-message)\b/.test(command) && !command.includes(cfg.governance.commitTrailer)) {
      deny(`commit messages must include the trailer "${cfg.governance.commitTrailer}".`);
    }
    const secret = findSecret(cfg, command);
    if (secret) deny(`the command appears to contain a ${secret}. Never pass secrets on the command line.`);
    respond({});
  }

  if (!WRITE_TOOL.test(toolName)) respond({});

  const secret = findSecret(cfg, collectText(args).join('\n'));
  if (secret) deny(`the edit appears to contain a ${secret}. Use environment variables or a secret store and never commit secrets.`);

  const allow = argValue('--allow')?.split(',').map((g) => g.trim()).filter(Boolean);
  for (const file of collectPaths(args)) {
    if (matchesAny(file, cfg.governance.protectedFiles)) {
      deny(`${file} is managed by the SDLC CLI. Use "npm run -s sdlc -- <set|approve|reopen|note>" instead of editing it.`);
    }
    const owner = approvedDocOwner(cfg, file);
    if (owner) {
      deny(`${file} is approved. Get the user's agreement, then run "npm run -s sdlc -- reopen ${owner.id} ${owner.step} --by <name>" before editing.`);
    }
    if (allow && !matchesAny(file, allow)) {
      deny(`this agent may only edit ${allow.join(', ')}; ${file} is outside its scope.`);
    }
  }
  respond({});
}

try {
  main();
} catch (err) {
  // Fail open on internal guard errors so a bug cannot block every tool; the normal permission flow still applies.
  console.error(`SDLC guard internal error: ${err.message}`);
  respond({});
}
