#!/usr/bin/env node
// Launcher for the MCP server bundled in HealthDock for Mac.
// stdout belongs to the MCP server: this file writes its own messages to stderr only
// (except --help, --version and --doctor, which are not MCP sessions).
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { locate } from '../lib/locate.js';
import { installInstructions, runFallback } from '../lib/fallback.js';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const args = process.argv.slice(2);

const HELP = `healthdock-mcp ${version}
Launcher for the local Apple Health MCP server in HealthDock for Mac.

Usage:
  npx -y github:zhangxingyi-sudo/healthdock-mcp [args...]   Start the MCP server over stdio (extra args are passed to the app)
  npx -y github:zhangxingyi-sudo/healthdock-mcp --doctor    Check whether HealthDock for Mac can be found
  npx -y github:zhangxingyi-sudo/healthdock-mcp --version   Print the launcher version
  npx -y github:zhangxingyi-sudo/healthdock-mcp --help      Show this help

Environment:
  HEALTHDOCK_APP   Path to HealthDock.app or to its executable, if not in /Applications or ~/Applications

More: https://gethealthdock.com/en/apple-health-mcp/
`;

function doctor() {
  const r = locate();
  const lines = [
    `healthdock-mcp ${version}`,
    `Platform: ${process.platform} ${process.arch}, Node ${process.version}`,
    `HEALTHDOCK_APP: ${process.env.HEALTHDOCK_APP || '(not set)'}`,
    `Checked: ${r.checked.length ? r.checked.join(', ') : '(nothing; not macOS)'}`,
    `HealthDock for Mac: ${r.found ? `found at ${r.path}` : 'not found'}`,
    '',
  ];
  if (r.found) {
    lines.push('Next step: add "npx -y github:zhangxingyi-sudo/healthdock-mcp" as an MCP server in your AI client, then restart it.');
  } else {
    lines.push(`Reason: ${r.reason}.`);
    if (r.envError) lines.push('Fix or unset HEALTHDOCK_APP, or:');
    lines.push(installInstructions());
  }
  process.stdout.write(lines.join('\n') + '\n');
  process.exitCode = r.found ? 0 : 1;
}

function launch(path) {
  const child = spawn(path, ['--mcp-stdio', ...args], { stdio: 'inherit' });
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.on(sig, () => {
      if (child.exitCode === null && child.signalCode === null) child.kill(sig);
    });
  }
  child.on('error', (err) => {
    process.stderr.write(`healthdock-mcp: failed to start ${path}: ${err.message}\n`);
    process.exit(1);
  });
  child.on('exit', (code, signal) => process.exit(signal ? 1 : (code ?? 1)));
}

if (args[0] === '--help' || args[0] === '-h') {
  process.stdout.write(HELP);
} else if (args[0] === '--version' || args[0] === '-v') {
  process.stdout.write(`${version}\n`);
} else if (args[0] === '--doctor') {
  doctor();
} else {
  const r = locate();
  if (r.found) {
    launch(r.path);
  } else {
    runFallback({ version, reason: r.reason });
  }
}
