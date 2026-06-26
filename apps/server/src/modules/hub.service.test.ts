import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from './database/prisma.service.js';
import { HubRepository } from './hub.repository.js';
import { HubService } from './hub.service.js';

const prisma = new PrismaService();

async function resetDatabase() {
  await prisma.notificationEvent.deleteMany();
  await prisma.consumptionAck.deleteMany();
  await prisma.contractChange.deleteMany();
  await prisma.apiSchemaField.deleteMany();
  await prisma.endpointStatusHistory.deleteMany();
  await prisma.apiEndpoint.deleteMany();
  await prisma.contractSnapshot.deleteMany();
  await prisma.taskProjectBinding.deleteMany();
  await prisma.taskStatusHistory.deleteMany();
  await prisma.devTask.deleteMany();
  await prisma.projectModule.deleteMany();
  await prisma.codeProject.deleteMany();
}

describe('HubService', () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await resetDatabase();
    await prisma.$disconnect();
  });

  it('creates task context from backend sync and frontend ack', async () => {
    const service = new HubService(new HubRepository(prisma));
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
