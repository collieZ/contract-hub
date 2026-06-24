import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HubRepository } from './hub.repository.js';
import { HubService } from './hub.service.js';

let tempDir = '';

describe('HubService', () => {
  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'contract-hub-'));
    process.env.CONTRACTHUB_DATA_FILE = join(tempDir, 'state.json');
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
    delete process.env.CONTRACTHUB_DATA_FILE;
  });

  it('creates task context from backend sync and frontend ack', async () => {
    const service = new HubService(new HubRepository());
    await service.createProject({ projectKey: 'api-manager', name: 'api-manager', projectType: 'backend' });
    await service.createProject({ projectKey: 'cloudbase-platform', name: 'cloudbase-platform', projectType: 'frontend' });
    await service.createTask({ taskKey: 'DT-1', title: '字段联调', creatorName: 'creator' });
    await service.bindTask({ taskKey: 'DT-1', projectKey: 'api-manager', role: 'backend' });
    await service.bindTask({ taskKey: 'DT-1', projectKey: 'cloudbase-platform', role: 'frontend' });

    const result = await service.syncContract(
      {
        taskId: 'DT-1',
        projectKey: 'api-manager',
        endpoints: [{ method: 'GET', path: '/api/demo', responseFields: [{ path: 'name', name: 'name', type: 'string' }] }],
      },
      'debuggable',
    );
    expect(result.changes).toBe(1);

    const context = await service.getTaskContext('DT-1');
    expect(context.markdown).toContain('/api/demo');

    const ack = await service.ackTask('DT-1', { frontendProjectKey: 'cloudbase-platform' });
    expect(ack.ackStatus).toBe('consumed');

    const consumedContext = await service.getTaskContext('DT-1');
    expect(consumedContext.task.status).toBe('consumed');
  });
});
