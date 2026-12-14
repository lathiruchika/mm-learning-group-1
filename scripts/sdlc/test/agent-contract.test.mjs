import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getEmbeddedAgentHealth,
  loadEmbeddedAgentContracts,
  validateEmbeddedAgentContracts,
} from '../agent-contract.mjs';

test('all agent markdown files contain valid embedded contract metadata', () => {
  assert.deepEqual(validateEmbeddedAgentContracts(), []);
  const contracts = loadEmbeddedAgentContracts();
  assert.equal(contracts.length, 9);
  assert.equal(new Set(contracts.map((entry) => entry.frontmatter['contract-id'])).size, 9);
  assert.equal(new Set(contracts.map((entry) => entry.frontmatter.name)).size, 9);
});

test('embedded contracts expose capabilities and JSON schemas', () => {
  const entries = loadEmbeddedAgentContracts();
  for (const entry of entries) {
    const fm = entry.frontmatter;
    assert.ok(JSON.parse(fm.capabilities).length, `${entry.file} capabilities are missing`);
    assert.equal(JSON.parse(fm['input-schema']).type, 'object');
    assert.equal(JSON.parse(fm['output-schema']).type, 'object');
  }
});

test('embedded agent health is resolvable by id or name', () => {
  assert.equal(getEmbeddedAgentHealth('sdlc.implementation').name, 'Github Implementation Agent');
  assert.equal(getEmbeddedAgentHealth('Github Implementation Agent').status, 'healthy');
  assert.equal(getEmbeddedAgentHealth('unknown.agent'), null);
});

test('agent contract template exists', () => {
  const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
  const template = path.join(repo, 'docs/_template/agent-contract.md');
  const text = fs.readFileSync(template, 'utf8');
  assert.match(text, /contract-id:/);
  assert.match(text, /input-schema:/);
  assert.match(text, /output-schema:/);
  assert.match(text, /lifecycle:/);
  assert.match(text, /error-handling:/);
});
