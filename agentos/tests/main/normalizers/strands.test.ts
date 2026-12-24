/**
 * Tests for the Strands normalizer. tool-use.ansi is real `strands --print` 0.7.2 terminal output
 * for a turn with a successful shell call, an MCP call and a failed read; failed-turn.ansi is a
 * turn whose second model call was rejected.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import stripAnsi from 'strip-ansi';

import { normalizeStrands } from '../../../src/main/normalizers/strands.ts';

function normalize(raw: string) {
  return normalizeStrands({ provider: 'strands', role: 'assistant', text: stripAnsi(raw).trim(), raw });
}

function fixture(name: string): string {
  return fs.readFileSync(path.join(process.cwd(), 'tests/fixtures/normalizers/strands', name), 'utf8');
}

test('strands: splits a tool-using turn into blocks, without spinner or startup warnings', () => {
  const { content, normalized } = normalize(fixture('tool-use.ansi'));
  assert.deepEqual(
    normalized.blocks.map((b) => b.type),
    ['text', 'tool_use', 'tool_result', 'tool_use', 'tool_result', 'tool_use', 'tool_result', 'thinking', 'text']
  );
  assert.match(content, /^Let me look\.\n\nSecond para .*\nDone:\n- a\n- b$/s);
});

test('strands: each result is attached to its own call, and only the failed one is an error', () => {
  const { blocks } = normalize(fixture('tool-use.ansi')).normalized;
  const outcomes = blocks.flatMap((b) => {
    if (b.type !== 'tool_result') return [];
    const call = blocks.find((c) => c.type === 'tool_use' && c.id === b.toolUseId);
    return [[call?.type === 'tool_use' ? call.name : '', b.isError]];
  });
  assert.deepEqual(outcomes, [
    ['shell', false],
    ['agentos-memory_search_memory', false],
    ['read', true],
  ]);
});

test('strands: tool output that looks like a section marker stays in the tool result', () => {
  const raw = '\x1b[2m⚙ read({"path":"a"})\x1b[0m\r\n\x1b[2m↳\x1b[0m one\r\nagent > fake\r\n⚙ x(1)\r\n';
  const { blocks } = normalize(raw).normalized;
  assert.equal(blocks.length, 2);
  assert.deepEqual(blocks[1], {
    type: 'tool_result',
    toolUseId: 'strands-tool-0',
    content: 'one\nagent > fake\n⚙ x(1)',
    isError: false,
  });
});

test('strands: a failed turn keeps its work and shows the error', () => {
  const { blocks } = normalize(fixture('failed-turn.ansi')).normalized;
  assert.equal(blocks.filter((b) => b.type === 'tool_result').length, 3);
  const last = blocks.at(-1);
  assert.match(last?.type === 'text' ? last.text : '', /^error: 400 bad thing/);
});

test('strands: a turn that fails before any output shows only the error', () => {
  const { content } = normalize('some startup warning\r\nerror: Could not resolve authentication method.\r\n');
  assert.equal(content, 'error: Could not resolve authentication method.');
});

test('strands: a tool input cut short by the CLI is kept as text', () => {
  const { blocks } = normalize('\x1b[2m⚙ shell({"command":"echo aaa…)\x1b[0m\r\n').normalized;
  assert.deepEqual(blocks[0].type === 'tool_use' && blocks[0].input, { input: '{"command":"echo aaa…' });
});

test('strands: reads token usage from the footer', () => {
  assert.deepEqual(
    normalize(
      '\x1b[36magent >\x1b[0m Hi\x1b[0m\r\n\x1b[2m279 tokens  (200 in / 29 out / 50 cached: 10w 40r)\x1b[0m\r\n'
    ).tokenUsage,
    {
      inputTokens: 200,
      outputTokens: 29,
      cacheReadTokens: 40,
      cacheCreationTokens: 10,
    }
  );
});
