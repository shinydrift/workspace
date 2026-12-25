/**
 * A ~/.agentos/Dockerfile.sandbox seeded by an older AgentOS lacks newer provider CLIs. Runs
 * ensureThreadImages against a fake `docker` on PATH; electron, the store and the db are stubbed.
 */

import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import Module from 'node:module';
import os from 'node:os';
import path from 'node:path';

const OLD_DOCKERFILE =
  'FROM node:slim\nRUN npm install -g @openai/codex@latest\n# my own edit\nRUN apt-get install -y vim\n';
const sha = (text: string) => crypto.createHash('sha256').update(text).digest('hex');
let meta: Record<string, unknown> = {};

const store = {
  getStore: () => ({ get: () => meta, set: (_key: string, value: Record<string, unknown>) => (meta = value) }),
};
const STUBS: Record<string, unknown> = {
  electron: { BrowserWindow: { getAllWindows: () => [] }, app: { getPath: () => os.tmpdir() } },
  '../../store': store,
  '../../store/index': store,
  '../../threads/db': { saveProjectToDb: () => undefined, getProject: () => null, getAllProjects: () => [] },
};
// @ts-expect-error — private Node API
const originalLoad = Module._load;
// @ts-expect-error — Module._load signature is not in @types/node
Module._load = function (...args: [string, unknown, boolean]) {
  if (args[0] in STUBS) return STUBS[args[0]];
  // @ts-expect-error — forwarding rest args to private API
  return originalLoad.apply(this, args);
};
/* eslint-disable @typescript-eslint/no-require-imports */
const { ensureThreadImages } = require('../../../src/main/utils/docker/imageBuild');
const { addProviderCliInstall } = require('../../../src/main/utils/docker/dockerfileTemplates');
const { PROVIDER_CONFIGS } = require('../../../src/main/utils/providerConfig');
/* eslint-enable @typescript-eslint/no-require-imports */
// @ts-expect-error — restore private API
Module._load = originalLoad;

const originalPath = process.env.PATH;
let dir: string;
let dockerfilePath: string;
let watcherRef: { current: fs.FSWatcher | null };

/** Fake docker: the image exists, `which` finds only `binaries`, and builds exit with `buildExit`. */
function fakeDocker(binaries: string[], buildExit = 0): void {
  const script = `#!/bin/sh
echo "$1" >> "${dir}/calls"
case "$1" in
  run) for a in "$@"; do last="$a"; done; case " ${binaries.join(' ')} " in *" $last "*) exit 0;; *) exit 1;; esac;;
  build) exit ${buildExit};;
esac
`;
  fs.writeFileSync(path.join(dir, 'docker'), script, { mode: 0o755 });
}

const buildCount = () =>
  fs
    .readFileSync(path.join(dir, 'calls'), 'utf8')
    .split('\n')
    .filter((c) => c === 'build').length;

function start(provider: string): Promise<unknown> {
  return ensureThreadImages({
    provider,
    project: null,
    globalDockerfilePath: dockerfilePath,
    dockerfileWatchers: new Map(),
    dockerfileRebuildingProjects: new Set(),
    globalDockerfileWatcherRef: watcherRef,
  });
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentos-docker-'));
  dockerfilePath = path.join(dir, 'Dockerfile.sandbox');
  fs.writeFileSync(dockerfilePath, OLD_DOCKERFILE);
  process.env.PATH = `${dir}:${originalPath}`;
  meta = { sandboxImageHash: sha(OLD_DOCKERFILE), sandboxImageBuiltAt: Date.now() };
  watcherRef = { current: null };
});

afterEach(() => {
  watcherRef.current?.close();
  process.env.PATH = originalPath;
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a missing provider CLI is added once, and the existing file is kept', async () => {
  fakeDocker([]);
  await start('strands');
  const updated = fs.readFileSync(dockerfilePath, 'utf8');
  assert.ok(updated.startsWith(OLD_DOCKERFILE.trimEnd()));
  assert.match(updated, /\nRUN npm install -g @strands-agents\/cli@latest\n$/);
  assert.equal(meta.sandboxImageHash, sha(updated));

  await start('strands');
  assert.equal(fs.readFileSync(dockerfilePath, 'utf8'), updated);
  assert.equal(buildCount(), 1);
});

test('a CLI the user installed another way is left alone', async () => {
  fakeDocker(['strands']);
  await start('strands');
  assert.equal(fs.readFileSync(dockerfilePath, 'utf8'), OLD_DOCKERFILE);
  assert.equal(buildCount(), 0);
});

test('the original file is restored when the added step does not build', async () => {
  fakeDocker([], 1);
  await assert.rejects(start('strands'), /docker build failed/);
  assert.equal(fs.readFileSync(dockerfilePath, 'utf8'), OLD_DOCKERFILE);
  assert.equal(meta.sandboxImageHash, sha(OLD_DOCKERFILE));
});

test('the install runs as root and the final user is put back', () => {
  const result = addProviderCliInstall(`${OLD_DOCKERFILE}USER agent\n`, 'opencode-ai');
  assert.match(
    result,
    /USER agent\n\n# Added by AgentOS\nUSER root\nRUN npm install -g opencode-ai@latest\nUSER agent\n$/
  );
});

test('a Dockerfile that does not install CLIs with npm is not touched', () => {
  assert.equal(addProviderCliInstall('FROM my-image\n', 'opencode-ai'), null);
});

test('the bundled Dockerfile installs every provider CLI', () => {
  const bundled = fs.readFileSync(path.join(process.cwd(), 'resources/Dockerfile.sandbox'), 'utf8');
  for (const { npmPackage } of Object.values(PROVIDER_CONFIGS) as Array<{ npmPackage: string }>) {
    assert.ok(bundled.includes(`${npmPackage}@latest`), npmPackage);
  }
});
