/**
 * Real-import tests for ensureBundledClaudeSkills' Arc → AgentOS ownership migration.
 * Skills the app installed under its old Arc name must stay updatable.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { ensureBundledClaudeSkills } from '../../../src/main/utils/claudePlugins';

const CURRENT = `---
name: meeting-notes
description: current
metadata:
  agentos:
    emoji: "x"
---
Use mcp__agentos-recordings__get_window_transcript.
`;
const STALE_ARC = `---
name: meeting-notes
description: stale
---
Use mcp__arc-recordings__get_transcript.
`;

async function setup(): Promise<{ home: string; bundled: string; skills: string }> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'arc-migration-'));
  const home = path.join(root, 'home');
  const bundled = path.join(root, 'bundled');
  const skills = path.join(home, '.claude', 'skills');
  await fs.mkdir(path.join(bundled, 'meeting-notes'), { recursive: true });
  await fs.writeFile(path.join(bundled, 'meeting-notes', 'SKILL.md'), CURRENT);
  await fs.mkdir(path.join(skills, 'meeting-notes'), { recursive: true });
  await fs.writeFile(path.join(skills, 'meeting-notes', 'SKILL.md'), STALE_ARC);
  return { home, bundled, skills };
}

const readSkill = (skills: string) => fs.readFile(path.join(skills, 'meeting-notes', 'SKILL.md'), 'utf8');
const exists = (p: string) =>
  fs.access(p).then(
    () => true,
    () => false
  );

test('overwrites an Arc-installed skill even when the AgentOS sentinel signature already matches', async () => {
  const { home, bundled, skills } = await setup();
  // First AgentOS run without migration: records a matching signature but no ownership of meeting-notes.
  await ensureBundledClaudeSkills(home, bundled);
  assert.match(await readSkill(skills), /arc-recordings/, 'precondition: stale skill left untouched');

  await fs.writeFile(
    path.join(skills, '.arc-bundled-skills.json'),
    JSON.stringify({ signature: 'meeting-notes', owned: ['meeting-notes', 'arc-settings'] })
  );
  await ensureBundledClaudeSkills(home, bundled);

  assert.match(await readSkill(skills), /agentos-recordings__get_window_transcript/);
  const sentinel = JSON.parse(await fs.readFile(path.join(skills, '.agentos-bundled-skills.json'), 'utf8'));
  assert.deepEqual(sentinel.owned, ['meeting-notes'], 'non-bundled Arc names are not carried over');
  assert.equal(await exists(path.join(skills, '.arc-bundled-skills.json')), false, 'migration runs once');
});

test('still leaves a user-installed skill alone when the Arc sentinel does not own it', async () => {
  const { home, bundled, skills } = await setup();
  await fs.writeFile(path.join(skills, '.arc-bundled-skills.json'), JSON.stringify({ signature: '', owned: ['git'] }));
  await ensureBundledClaudeSkills(home, bundled);
  assert.match(await readSkill(skills), /arc-recordings/);
});
