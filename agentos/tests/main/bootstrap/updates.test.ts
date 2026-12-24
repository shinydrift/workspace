/**
 * Tests for checkForUpdates in src/main/bootstrap/updates.ts.
 *
 * Electron's autoUpdater is an EventEmitter mocked via Module._load; each test
 * loads a fresh copy of the module because it holds updater state.
 */

import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import Module from 'node:module';
import type * as UpdatesModule from '../../../src/main/bootstrap/updates';

type LoadFn = (request: string, parent: unknown, isMain: boolean) => unknown;
const moduleWithLoad = Module as unknown as { _load: LoadFn };
const originalLoad = moduleWithLoad._load;

function load({ isPackaged = true } = {}) {
  const autoUpdater = Object.assign(new EventEmitter(), {
    checks: 0,
    checkForUpdates() {
      this.checks++;
      this.emit('checking-for-update');
    },
  });
  let notify: (info: { releaseName: string }) => void = () => {};

  moduleWithLoad._load = function (request, parent, isMain) {
    if (request === 'electron') return { app: { isPackaged }, autoUpdater };
    if (request === 'update-electron-app') {
      return { updateElectronApp: (opts: { onNotifyUser: typeof notify }) => (notify = opts.onNotifyUser) };
    }
    if (request.endsWith('/broadcaster')) return { broadcastToWindows: () => {} };
    if (request.endsWith('/eventLog')) return { eventLogger: { info: () => {} } };
    return originalLoad.call(this, request, parent, isMain);
  };
  const path = require.resolve('../../../src/main/bootstrap/updates');
  delete require.cache[path];
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const updates = require(path) as typeof UpdatesModule;
  moduleWithLoad._load = originalLoad;

  updates.setupAutoUpdates();
  return { updates, autoUpdater, notify: (releaseName: string) => notify({ releaseName }) };
}

// The updater does not support Linux, where CI runs.
const realPlatform = process.platform;
test.beforeEach(() => Object.defineProperty(process, 'platform', { value: 'darwin' }));
test.afterEach(() => Object.defineProperty(process, 'platform', { value: realPlatform }));

test('reports up-to-date and removes its listeners', async () => {
  const { updates, autoUpdater } = load();
  const before = autoUpdater.listenerCount('error');
  const result = updates.checkForUpdates();
  autoUpdater.emit('update-not-available');
  assert.equal(await result, 'up-to-date');
  assert.equal(autoUpdater.listenerCount('error'), before);
});

test('reports downloading, and does not check again during the download', async () => {
  const { updates, autoUpdater } = load();
  const result = updates.checkForUpdates();
  autoUpdater.emit('update-available');
  assert.equal(await result, 'downloading');
  assert.equal(await updates.checkForUpdates(), 'downloading');
  assert.equal(autoUpdater.checks, 1);
});

test('joins a background check that is already running', async () => {
  const { updates, autoUpdater } = load();
  autoUpdater.checkForUpdates();
  const result = updates.checkForUpdates();
  autoUpdater.emit('update-not-available');
  assert.equal(await result, 'up-to-date');
  assert.equal(autoUpdater.checks, 1);
});

test('reports ready once an update has been downloaded', async () => {
  const { updates, autoUpdater, notify } = load();
  notify('v9.9.9');
  assert.equal(await updates.checkForUpdates(), 'ready');
  assert.equal(autoUpdater.checks, 0);
});

test('rejects on an updater error and allows a retry', async () => {
  const { updates, autoUpdater } = load();
  const failed = updates.checkForUpdates();
  autoUpdater.emit('error', new Error('offline'));
  await assert.rejects(failed, /offline/);
  const retry = updates.checkForUpdates();
  autoUpdater.emit('update-not-available');
  assert.equal(await retry, 'up-to-date');
  assert.equal(autoUpdater.checks, 2);
});

test('rejects when the updater never answers', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const { updates } = load();
    const result = updates.checkForUpdates();
    mock.timers.tick(30_000);
    await assert.rejects(result, /timed out/);
  } finally {
    mock.timers.reset();
  }
});

test('reports unsupported in development builds and on Linux', async () => {
  const dev = load({ isPackaged: false });
  assert.equal(await dev.updates.checkForUpdates(), 'unsupported');
  Object.defineProperty(process, 'platform', { value: 'linux' });
  const linux = load();
  assert.equal(await linux.updates.checkForUpdates(), 'unsupported');
  assert.equal(dev.autoUpdater.checks + linux.autoUpdater.checks, 0);
});
