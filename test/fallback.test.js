import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BIN = fileURLToPath(new URL('../bin/healthdock-mcp.js', import.meta.url));
const { tools } = JSON.parse(readFileSync(new URL('../lib/tools.json', import.meta.url), 'utf8'));
const env = { ...process.env, HEALTHDOCK_APP: '/nonexistent/HealthDock.app' };

const messages = [
  { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't', version: '0' } } },
  { jsonrpc: '2.0', method: 'notifications/initialized' },
  { jsonrpc: '2.0', id: 2, method: 'tools/list' },
  { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'get_health_context', arguments: {} } },
  { jsonrpc: '2.0', id: 4, method: 'prompts/list' },
  { jsonrpc: '2.0', id: 5, method: 'ping' },
];
const input = messages.map((m) => JSON.stringify(m)).join('\n') + '\n{not json\n';
const r = spawnSync(process.execPath, [BIN], { input, encoding: 'utf8', env });
const lines = r.stdout.split('\n').filter(Boolean);
const replies = lines.map((l) => JSON.parse(l));
const byId = new Map(replies.map((m) => [m.id, m]));

test('exits 0 when stdin ends and explains itself on stderr', () => {
  assert.equal(r.status, 0);
  assert.match(r.stderr, /HEALTHDOCK_APP/);
  assert.match(r.stderr, /setup-instructions mode/);
});

test('every stdout line is valid JSON-RPC 2.0', () => {
  assert.ok(r.stdout.endsWith('\n'));
  for (const m of replies) assert.equal(m.jsonrpc, '2.0');
});

test('initialize echoes the protocol version and includes instructions', () => {
  const res = byId.get(1).result;
  assert.equal(res.protocolVersion, '2025-03-26');
  assert.deepEqual(res.capabilities, { tools: {} });
  assert.equal(res.serverInfo.name, 'healthdock');
  assert.match(res.instructions, /apps\.apple\.com/);
});

test('tools/list returns the 12 snapshot tools', () => {
  const listed = byId.get(2).result.tools.map((t) => t.name);
  assert.equal(listed.length, 12);
  assert.deepEqual(new Set(listed), new Set(tools.map((t) => t.name)));
});

test('tools/call returns an error result with the App Store link', () => {
  const res = byId.get(3).result;
  assert.equal(res.isError, true);
  assert.match(res.content[0].text, /https:\/\/apps\.apple\.com\/app\/apple-store\/id6835271429/);
});

test('unknown methods return -32601, ping returns {}', () => {
  assert.equal(byId.get(4).error.code, -32601);
  assert.deepEqual(byId.get(5).result, {});
});

test('notifications get no reply and bad JSON returns -32700 with id null', () => {
  assert.equal(replies.length, 6);
  const parseError = byId.get(null);
  assert.equal(parseError.error.code, -32700);
});

test('initialize without a protocol version falls back to 2025-06-18', () => {
  const r2 = spawnSync(process.execPath, [BIN], { input: '{"jsonrpc":"2.0","id":1,"method":"initialize"}\n', encoding: 'utf8', env });
  assert.equal(JSON.parse(r2.stdout).result.protocolVersion, '2025-06-18');
});

test('--doctor reports not found on stdout and exits 1', () => {
  const d = spawnSync(process.execPath, [BIN, '--doctor'], { encoding: 'utf8', env });
  assert.equal(d.status, 1);
  assert.match(d.stdout, /not found/);
  assert.match(d.stdout, /apps\.apple\.com/);
});
