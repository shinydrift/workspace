import { app, autoUpdater } from 'electron';
import { updateElectronApp } from 'update-electron-app';
import { IPC_EVENTS } from '../../shared/types';
import type { UpdateCheckResult, UpdateReadyEvent } from '../../shared/types';
import { broadcastToWindows } from '../sessions/broadcaster';
import { eventLogger } from '../utils/eventLog';

// Held in main so the renderer can re-query after a reload — the updater's
// update-downloaded event fires only once per download.
let pendingUpdate: UpdateReadyEvent | null = null;

export function getPendingUpdate(): UpdateReadyEvent | null {
  return pendingUpdate;
}

// autoUpdater.quitAndInstall() bypasses 'before-quit' (no graceful shutdown) and
// its window-close step would be swallowed by the darwin hide-on-close handler.
// Instead, flag the install and go through the normal quit path — lifecycle.ts
// runs the shutdown drain, then installs (see setupLifecycle's before-quit).
let installRequested = false;

export function isUpdateInstallRequested(): boolean {
  return installRequested;
}

export function requestQuitAndInstall(): void {
  installRequested = true;
  app.quit();
}

// Tracks the updater across background and manual checks: a second check started
// while one is running fails on macOS and can download the update twice.
let phase: 'idle' | 'checking' | 'downloading' = 'idle';

// Squirrel emits no event at all when it failed to initialise (e.g. an unsigned
// macOS build), so a manual check needs its own limit.
const CHECK_TIMEOUT_MS = 30_000;

export async function checkForUpdates(): Promise<UpdateCheckResult> {
  if (pendingUpdate) return 'ready';
  if (!app.isPackaged || process.platform === 'linux') return 'unsupported';
  if (phase === 'downloading') return 'downloading';

  return new Promise<UpdateCheckResult>((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      autoUpdater.off('update-available', onAvailable);
      autoUpdater.off('update-not-available', onNotAvailable);
      autoUpdater.off('error', onError);
    };
    const onAvailable = () => {
      cleanup();
      resolve('downloading');
    };
    const onNotAvailable = () => {
      cleanup();
      resolve('up-to-date');
    };
    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };
    const timer = setTimeout(() => {
      phase = 'idle';
      onError(new Error('Update check timed out'));
    }, CHECK_TIMEOUT_MS);

    autoUpdater.on('update-available', onAvailable);
    autoUpdater.on('update-not-available', onNotAvailable);
    autoUpdater.on('error', onError);

    // Join a background check that is already running instead of starting another.
    if (phase !== 'checking') autoUpdater.checkForUpdates();
  });
}

export function setupAutoUpdates(): void {
  autoUpdater.on('checking-for-update', () => (phase = 'checking'));
  autoUpdater.on('update-available', () => (phase = 'downloading'));
  autoUpdater.on('update-not-available', () => (phase = 'idle'));
  autoUpdater.on('update-downloaded', () => (phase = 'idle'));
  autoUpdater.on('error', () => (phase = 'idle'));

  updateElectronApp({
    repo: 'shinydrift/workspace',
    // Providing onNotifyUser suppresses the library's blocking restart dialog;
    // the renderer shows a title-bar badge instead (event:app:updateReady).
    onNotifyUser: (info) => {
      pendingUpdate = { releaseName: info.releaseName };
      eventLogger.info('app', 'update downloaded', { releaseName: info.releaseName });
      broadcastToWindows<UpdateReadyEvent>(IPC_EVENTS.UPDATE_READY, pendingUpdate);
    },
  });
}
