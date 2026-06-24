import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ensureHubDir, taskDir, writeTaskArtifact } from './local-files.js';

let cwd = '';

describe('local task artifacts', () => {
  beforeEach(async () => {
    cwd = await mkdtemp(join(tmpdir(), 'contracthub-cli-'));
  });

  afterEach(async () => {
    await rm(cwd, { recursive: true, force: true });
  });

  it('writes task-scoped files under .contracthub/tasks', async () => {
    await ensureHubDir(cwd);
    await writeTaskArtifact('DT-1', 'context.md', '# Context', cwd);
    expect(taskDir('DT-1', cwd)).toContain('.contracthub/tasks/DT-1');
  });
});
