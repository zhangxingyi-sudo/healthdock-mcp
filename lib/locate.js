import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const BINARY_IN_BUNDLE = join('Contents', 'MacOS', 'HealthDock');

export function defaultCandidates(home) {
  return [
    join('/Applications', 'HealthDock.app', BINARY_IN_BUNDLE),
    join(home, 'Applications', 'HealthDock.app', BINARY_IN_BUNDLE),
  ];
}

// Pure lookup: platform, environment, home dir and file check are injectable for tests.
// Returns { found, path, checked, reason, envError }.
export function locate({
  env = process.env,
  platform = process.platform,
  home = homedir(),
  exists = existsSync,
} = {}) {
  const override = env.HEALTHDOCK_APP;
  if (override) {
    const path = /\.app\/?$/.test(override) ? join(override, BINARY_IN_BUNDLE) : override;
    if (exists(path)) return { found: true, path, checked: [path] };
    const reason = `HEALTHDOCK_APP is set, but ${path} does not exist`;
    return { found: false, path: null, checked: [path], reason, envError: true };
  }
  if (platform !== 'darwin') {
    return { found: false, path: null, checked: [], reason: `HealthDock only supports macOS (this platform is ${platform})` };
  }
  const checked = defaultCandidates(home);
  const path = checked.find((p) => exists(p));
  if (path) return { found: true, path, checked };
  return { found: false, path: null, checked, reason: 'HealthDock for Mac is not installed in /Applications or ~/Applications' };
}
