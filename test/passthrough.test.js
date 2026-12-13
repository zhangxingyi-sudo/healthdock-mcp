import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BIN = fileURLToPath(new URL('../bin/healthdock-mcp.js', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'healthdock-mcp-test-'));
test.after(() => rmSync(dir, { recursive: true, force: true }));

// Fake app: echoes its arguments and one stdin line to stdout, then exits with FAKE_EXIT.
const fake = join(dir, 'HealthDock');
writeFileSync(
  fake,
  `#!${process.execPath}
const rl = require('node:readline').createInterface({ input: process.stdin });
rl.once('line', (line) => {
  process.stdout.write(JSON.stringify({ args: process.argv.slice(2), line }) + '\\n');
  process.exit(Number(process.env.FAKE_EXIT));
});
`,
  { mode: 0o755 },
);

const run = (env, args = [], input = '') =>
  spawnSync(process.execPath, [BIN, ...args], { input, encoding: 'utf8', env: { ...process.env, ...env } });

test('passes stdio through untouched and prepends --mcp-stdio', () => {
  const r = run({ HEALTHDOCK_APP: fake, FAKE_EXIT: '7' }, ['--foo', 'bar'], 'hello\n');
  assert.equal(r.stdout, JSON.stringify({ args: ['--mcp-stdio', '--foo', 'bar'], line: 'hello' }) + '\n');
  assert.equal(r.status, 7);
});

test('exit code 0 is passed through', () => {
  const r = run({ HEALTHDOCK_APP: fake, FAKE_EXIT: '0' }, [], 'x\n');
  assert.equal(JSON.parse(r.stdout).args[0], '--mcp-stdio');
  assert.equal(r.status, 0);
});

test('spawn failure writes one line to stderr and exits 1', () => {
  const notExec = join(dir, 'NotExecutable');
  writeFileSync(notExec, 'not a program', { mode: 0o644 });
  const r = run({ HEALTHDOCK_APP: notExec });
  assert.equal(r.status, 1);
  assert.equal(r.stdout, '');
  assert.match(r.stderr, /failed to start/);
});
