/**
 * The `strands --print` command line. sandbox.ts transitively imports eventLog, which pulls
 * electron at module load — stub 'electron' before importing.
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
const { buildDockerExecArgs } = require('../../../src/main/utils/docker/sandbox');
/* eslint-enable @typescript-eslint/no-require-imports */

// @ts-expect-error — restore private API
Module._load = originalLoad;

function build(opts: Record<string, unknown> = {}): { command: string; args: string[] } {
  return buildDockerExecArgs('t1', '--explain this', { provider: 'strands', runOnHost: true, ...opts });
}

test('strands: runs one printed turn, with the prompt passed as an option value', () => {
  const { command, args } = build({ model: 'openai/gpt-6.2-sol', systemPrompt: 'Be brief' });
  assert.equal(command, 'strands');
  assert.equal(args[0], '--print');
  assert.equal(args[args.indexOf('--model') + 1], 'openai/gpt-6.2-sol');
  assert.equal(args[args.indexOf('--instructions') + 1], 'Be brief');
  assert.deepEqual(args.slice(-2), ['--prompt', '--explain this']);
});

test('strands: resumes by session id and keeps its files out of the repo', () => {
  const { args } = build({ strandsSessionId: 't1' });
  assert.equal(args[args.indexOf('--session-id') + 1], 't1');
  assert.ok(args.includes('session.dir="~/.strands/agentos-sessions"'));
  assert.equal(args[args.indexOf('--memory') + 1], 'off');
});

test('strands: AgentOS MCP servers are passed inline with their auth header', () => {
  const { args } = build({ memoryMcpUrl: 'http://127.0.0.1:1/mcp' });
  const prefix = 'mcpServers.agentos-memory=';
  const server = JSON.parse(args.find((a) => a.startsWith(prefix))!.slice(prefix.length));
  assert.equal(server.url, 'http://127.0.0.1:1/mcp');
  assert.match(server.headers.Authorization, /^Bearer ./);
});

test('strands: Google Search is off for Gemini models only', () => {
  const noSearch = 'agentConfig.builtinTools.web_search=false';
  const { args } = build({ model: 'google/gemini-3.6-flash' });
  assert.equal(args[args.indexOf(noSearch) - 1], '--set');
  assert.ok(!build({ model: 'anthropic/claude-opus-5-5' }).args.includes(noSearch));
});

test('strands: background work is off, so a turn ends with its answer', () => {
  const { args } = build();
  for (const setting of ['agentConfig.builtinTools.subagent=false', 'agentConfig.backgroundTasks=false']) {
    assert.equal(args[args.indexOf(setting) - 1], '--set');
  }
});
