// Setup-instructions mode: a minimal newline-delimited JSON-RPC 2.0 MCP server
// used when HealthDock for Mac cannot be found. It lists the app's tools but
// never executes anything; every tool call returns the install steps.
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

export const INSTALL_STEPS = `To use HealthDock tools:
1. You need macOS 14 or later.
2. Install HealthDock for Mac (free) from the Mac App Store: https://apps.apple.com/app/apple-store/id6835271429?pt=129807629&ct=github&mt=8
3. Install HealthDock on your iPhone and pair it with your Mac to sync your Apple Health data to the Mac: https://apps.apple.com/app/apple-store/id6835269846?pt=129807629&ct=github&mt=8
4. Restart your AI client after installing.
5. Full guide: https://gethealthdock.com/en/apple-health-mcp/`;

export function installInstructions(platform = process.platform) {
  return platform === 'darwin' ? INSTALL_STEPS : `HealthDock only supports macOS.\n${INSTALL_STEPS}`;
}

const DEFAULT_PROTOCOL = '2025-06-18';

export function loadTools() {
  return JSON.parse(readFileSync(new URL('./tools.json', import.meta.url), 'utf8')).tools;
}

export function runFallback({ version, reason, platform = process.platform, input = process.stdin, output = process.stdout }) {
  const tools = loadTools();
  const steps = installInstructions(platform);
  const send = (msg) => output.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n');

  process.stderr.write(`healthdock-mcp: ${reason}. Running in setup-instructions mode: tools are listed, but calls return install steps.\n`);

  const handle = ({ method, params }) => {
    switch (method) {
      case 'initialize':
        return {
          result: {
            protocolVersion: typeof params?.protocolVersion === 'string' ? params.protocolVersion : DEFAULT_PROTOCOL,
            capabilities: { tools: {} },
            serverInfo: { name: 'healthdock', version },
            instructions: `HealthDock for Mac is not installed on this machine, so none of the tools below are available right now.\n${steps}`,
          },
        };
      case 'ping':
        return { result: {} };
      case 'tools/list':
        return { result: { tools } };
      case 'tools/call': {
        const name = typeof params?.name === 'string' ? params.name : 'this tool';
        const text = `HealthDock for Mac is not installed on this machine, so ${name} cannot run.\n${steps}`;
        return { result: { content: [{ type: 'text', text }], isError: true } };
      }
      default:
        return { error: { code: -32601, message: `Method not found: ${method}` } };
    }
  };

  const rl = createInterface({ input, crlfDelay: Infinity });
  rl.on('line', (line) => {
    if (!line.trim()) return;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      return send({ id: null, error: { code: -32700, message: 'Parse error' } });
    }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
      return send({ id: null, error: { code: -32600, message: 'Invalid Request' } });
    }
    // Notifications (no id) and responses (no method) get no reply.
    if (!('id' in msg) || typeof msg.method !== 'string') return;
    send({ id: msg.id, ...handle(msg) });
  });
  rl.on('close', () => {
    process.exitCode = 0;
  });
}
