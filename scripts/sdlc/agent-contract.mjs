import fs from 'node:fs';
import { abs, parseFrontmatter, readText } from './lib.mjs';

export const AGENT_LIFECYCLE_STATES = ['created', 'initialized', 'ready', 'executing', 'completed', 'error', 'stopped'];
export const AGENT_HEALTH_STATUSES = ['healthy', 'degraded', 'unhealthy'];

function parseJsonField(value, label, errors) {
  if (typeof value !== 'string') {
    errors.push(`${label} must be JSON encoded`);
    return null;
  }
  try {
    return JSON.parse(value);
  } catch (error) {
    errors.push(`${label} is invalid JSON: ${error.message}`);
    return null;
  }
}

function validateJsonSchema(schema, label, errors) {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) {
    errors.push(`${label} must be an object`);
    return;
  }
  if (schema.type && typeof schema.type !== 'string') errors.push(`${label}.type must be a string`);
  if (schema.required && (!Array.isArray(schema.required) || schema.required.some((value) => typeof value !== 'string'))) {
    errors.push(`${label}.required must be an array of strings`);
  }
}

export function loadEmbeddedAgentContracts() {
  const agentsDir = '.github/agents';
  if (!fs.existsSync(abs(agentsDir))) return [];
  return fs.readdirSync(abs(agentsDir))
    .filter((name) => name.endsWith('.agent.md'))
    .map((file) => {
      const fm = parseFrontmatter(readText(`${agentsDir}/${file}`));
      return fm ? { file: `${agentsDir}/${file}`, frontmatter: fm } : { file: `${agentsDir}/${file}`, frontmatter: null };
    });
}

export function validateAgentContractEntry(entry) {
  const errors = [];
  const fm = entry.frontmatter;
  if (!fm) return [`${entry.file}: frontmatter is missing or invalid`];
  for (const field of ['contract-id', 'name', 'description']) {
    if (typeof fm[field] !== 'string' || !fm[field].trim()) errors.push(`${entry.file}: frontmatter needs ${field}`);
  }

  let capabilities = null;
  try {
    capabilities = JSON.parse(fm.capabilities || '[]');
  } catch (error) {
    errors.push(`${entry.file}: capabilities must be a JSON array`);
  }
  if (!Array.isArray(capabilities) || !capabilities.length || capabilities.some((value) => typeof value !== 'string')) {
    errors.push(`${entry.file}: capabilities must be a non-empty JSON array of strings`);
  }

  const inputSchema = parseJsonField(fm['input-schema'], `${entry.file}: input-schema`, errors);
  const outputSchema = parseJsonField(fm['output-schema'], `${entry.file}: output-schema`, errors);
  validateJsonSchema(inputSchema, `${entry.file}: input-schema`, errors);
  validateJsonSchema(outputSchema, `${entry.file}: output-schema`, errors);

  for (const [field, label] of [
    ['configuration', 'configuration'],
    ['lifecycle', 'lifecycle'],
    ['execution', 'execution'],
    ['error-handling', 'error-handling'],
  ]) {
    const value = parseJsonField(fm[field], `${entry.file}: ${label}`, errors);
    if (value && (typeof value !== 'object' || Array.isArray(value))) errors.push(`${entry.file}: ${label} must be an object`);
  }

  if (typeof fm['health-status'] !== 'string' || !AGENT_HEALTH_STATUSES.includes(fm['health-status'])) {
    errors.push(`${entry.file}: health-status must be one of ${AGENT_HEALTH_STATUSES.join(', ')}`);
  }
  if (typeof fm['health-probe'] !== 'string' || !fm['health-probe'].trim()) {
    errors.push(`${entry.file}: health-probe is required`);
  }
  return errors;
}

export function validateEmbeddedAgentContracts() {
  const entries = loadEmbeddedAgentContracts();
  const errors = [];
  const ids = new Set();
  const names = new Set();
  for (const entry of entries) {
    errors.push(...validateAgentContractEntry(entry));
    const fm = entry.frontmatter;
    if (!fm) continue;
    if (ids.has(fm['contract-id'])) errors.push(`${entry.file}: duplicate contract-id "${fm['contract-id']}"`);
    if (names.has(fm.name)) errors.push(`${entry.file}: duplicate agent name "${fm.name}"`);
    if (fm['contract-id']) ids.add(fm['contract-id']);
    if (fm.name) names.add(fm.name);
  }
  return errors;
}

export function getEmbeddedAgentHealth(nameOrId) {
  for (const entry of loadEmbeddedAgentContracts()) {
    const fm = entry.frontmatter;
    if (!fm) continue;
    if (fm['contract-id'] === nameOrId || fm.name === nameOrId) {
      return {
        id: fm['contract-id'],
        name: fm.name,
        status: fm['health-status'] || 'unhealthy',
        probe: fm['health-probe'] || null,
      };
    }
  }
  return null;
}
