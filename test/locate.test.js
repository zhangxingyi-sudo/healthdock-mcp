import test from 'node:test';
import assert from 'node:assert/strict';
import { locate } from '../lib/locate.js';

const has = (...paths) => (p) => paths.includes(p);
const BUNDLE_BIN = '/Contents/MacOS/HealthDock';

test('HEALTHDOCK_APP pointing to an existing executable is used as is', () => {
  const r = locate({ env: { HEALTHDOCK_APP: '/opt/hd/HealthDock' }, platform: 'darwin', home: '/h', exists: has('/opt/hd/HealthDock') });
  assert.equal(r.found, true);
  assert.equal(r.path, '/opt/hd/HealthDock');
});

test('HEALTHDOCK_APP pointing to a .app bundle resolves the executable inside it', () => {
  const r = locate({ env: { HEALTHDOCK_APP: '/opt/HealthDock.app' }, platform: 'darwin', home: '/h', exists: has(`/opt/HealthDock.app${BUNDLE_BIN}`) });
  assert.equal(r.found, true);
  assert.equal(r.path, `/opt/HealthDock.app${BUNDLE_BIN}`);
});

test('HEALTHDOCK_APP pointing to a missing path is reported and not found', () => {
  const r = locate({ env: { HEALTHDOCK_APP: '/missing/HealthDock' }, platform: 'darwin', home: '/h', exists: () => false });
  assert.equal(r.found, false);
  assert.equal(r.envError, true);
  assert.match(r.reason, /HEALTHDOCK_APP/);
});

test('HEALTHDOCK_APP also works on non-macOS platforms', () => {
  const r = locate({ env: { HEALTHDOCK_APP: '/x/HealthDock' }, platform: 'linux', home: '/h', exists: has('/x/HealthDock') });
  assert.equal(r.found, true);
});

test('non-darwin without HEALTHDOCK_APP is not found, without checking files', () => {
  const r = locate({ env: {}, platform: 'linux', home: '/h', exists: () => assert.fail('should not check files') });
  assert.equal(r.found, false);
  assert.match(r.reason, /macOS/);
});

test('darwin checks /Applications first, then ~/Applications', () => {
  const sys = `/Applications/HealthDock.app${BUNDLE_BIN}`;
  const user = `/h/Applications/HealthDock.app${BUNDLE_BIN}`;
  assert.equal(locate({ env: {}, platform: 'darwin', home: '/h', exists: has(sys, user) }).path, sys);
  assert.equal(locate({ env: {}, platform: 'darwin', home: '/h', exists: has(user) }).path, user);
  const none = locate({ env: {}, platform: 'darwin', home: '/h', exists: () => false });
  assert.equal(none.found, false);
  assert.deepEqual(none.checked, [sys, user]);
});
