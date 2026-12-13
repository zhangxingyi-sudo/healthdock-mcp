#!/usr/bin/env node
// Usage: node scripts/snapshot-tools.mjs <dump.jsonl>
// Reads a JSON-RPC response dump (id 1 = initialize, id 2 = tools/list)
// and writes lib/tools.json. Does not launch the app.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const input = process.argv[2];
if (!input) {
  console.error('Usage: node scripts/snapshot-tools.mjs <dump.jsonl>');
  process.exit(1);
}

const byId = new Map();
for (const line of readFileSync(input, 'utf8').split('\n')) {
  if (!line.trim()) continue;
  const msg = JSON.parse(line);
  byId.set(msg.id, msg);
}

const appVersion = byId.get(1)?.result?.serverInfo?.version;
const tools = byId.get(2)?.result?.tools;
if (typeof appVersion !== 'string' || !Array.isArray(tools)) {
  console.error('Dump must contain an initialize response (id 1) and a tools/list response (id 2).');
  process.exit(1);
}

const out = fileURLToPath(new URL('../lib/tools.json', import.meta.url));
writeFileSync(out, JSON.stringify({ appVersion, tools }, null, 2) + '\n');
console.error(`Wrote ${tools.length} tools (app ${appVersion}) to lib/tools.json`);
