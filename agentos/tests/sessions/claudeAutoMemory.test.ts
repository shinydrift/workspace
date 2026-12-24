/**
 * Every Claude launch path must turn off Claude Code's built-in auto memory, which competes with
 * AgentOS memory and is pooled across projects because every sandbox runs in /workspace.
 *
 * Both builders transitively import eventLog, which pulls electron — stub it before importing.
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
const { buildDockerExecArgs } = require('../../src/main/utils/docker/sandbox');
const { buildClaudeInteractiveArgs } = require('../../src/main/sessions/claudeInteractive/buildClaudeInteractiveArgs');
/* eslint-enable @typescript-eslint/no-require-imports */

// @ts-expect-error — restore private API
Module._load = originalLoad;

const KEY = 'CLAUDE_CODE_DISABLE_AUTO_MEMORY';

function hasEnvFlag(args: string[]): boolean {
  return args.some((a, i) => a === '-e' && args[i + 1] === `${KEY}=1`);
}

const interactiveOpts = {
  threadId: 't1',
  sessionId: 's1',
  isResume: false,
  claudeOauthToken: null,
  apiKey: null,
  mcpBearerToken: null,
  mcp: {},
};

test('headless claude: disabled in the sandbox and on host', () => {
  assert.ok(hasEnvFlag(buildDockerExecArgs('t1', 'hi', { provider: 'claude' }).args));
  assert.equal(buildDockerExecArgs('t1', 'hi', { provider: 'claude', runOnHost: true }).env?.[KEY], '1');
});

test('interactive claude: disabled in the sandbox and on host', () => {
  assert.ok(hasEnvFlag(buildClaudeInteractiveArgs(interactiveOpts).args));
  assert.equal(buildClaudeInteractiveArgs({ ...interactiveOpts, runOnHost: true }).env?.[KEY], '1');
});

test('other providers do not get the claude-only flag', () => {
  for (const provider of ['codex', 'gemini', 'pi', 'opencode']) {
    assert.ok(!hasEnvFlag(buildDockerExecArgs('t1', 'hi', { provider }).args), provider);
  }
});
