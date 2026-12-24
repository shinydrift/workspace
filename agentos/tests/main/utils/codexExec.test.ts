/**
 * How the OpenAI key and backend URL reach `codex exec`. Current Codex releases ignore the
 * OPENAI_API_KEY / OPENAI_BASE_URL env vars. sandbox.ts transitively imports eventLog, which
 * pulls electron at module load — stub 'electron' before importing.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'node:module';

// @ts-expect-error — private Node API
const originalLoad = Module._load;
// @ts-expect-error — Module._load signature is not in @types/node
Module._load = function (...args: [string, unknown, boolean]) {
  if (args[0] === 'electron') return { BrowserWindow: class {}, app: { getPath: () => '/tmp' } };
  // @ts-expect-error — forwarding rest args to private API
  return originalLoad.apply(this, args);
};

/* eslint-disable @typescript-eslint/no-require-imports */
const { buildDockerExecArgs, buildDockerRunArgs } = require('../../../src/main/utils/docker/sandbox');
const { buildBackendEnv } = require('../../../src/main/utils/providerConfig');
/* eslint-enable @typescript-eslint/no-require-imports */

// @ts-expect-error — restore private API
Module._load = originalLoad;

test('the OpenAI key reaches Codex as CODEX_API_KEY', () => {
  const run = buildDockerRunArgs('t1', process.cwd(), 'agentos-sandbox:latest', 'codex', 'sk-x');
  assert.ok(run.args.includes('CODEX_API_KEY=sk-x'));

  const exec = buildDockerExecArgs('t1', 'hi', { provider: 'codex', apiKey: 'sk-x', runOnHost: true });
  assert.equal(exec.env.CODEX_API_KEY, 'sk-x');
});

test('backend routing sets the key and base URL Codex reads', () => {
  const env = buildBackendEnv('codex', 'openrouter', undefined, 'sk-or');
  assert.equal(env.CODEX_API_KEY, 'sk-or');

  const { args } = buildDockerExecArgs('t1', 'hi', { provider: 'codex', codexBaseUrl: env.OPENAI_BASE_URL });
  assert.equal(args[args.indexOf('openai_base_url="https://openrouter.ai/api/v1"') - 1], '-c');
});

test('no base URL override on the default backend', () => {
  const { args } = buildDockerExecArgs('t1', 'hi', { provider: 'codex' });
  assert.ok(!args.some((a: string) => a.startsWith('openai_base_url')));
});
