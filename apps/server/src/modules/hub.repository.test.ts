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

function createService() {
  return new HubService(new HubRepository(prisma));
}

describe('HubRepository', () => {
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

  it('keeps projects, tasks, and bindings idempotent', async () => {
    const service = createService();

    const firstProject = await service.createProject({ projectKey: 'api-manager', name: 'api-manager', projectType: 'backend' });
    const secondProject = await service.createProject({ projectKey: 'api-manager', name: 'api-manager', projectType: 'backend' });
    const firstTask = await service.createTask({ taskKey: 'DT-1', title: '字段联调', creatorName: 'creator' });
    const secondTask = await service.createTask({ taskKey: 'DT-1', title: '字段联调', creatorName: 'creator' });
    const firstBinding = await service.bindTask({ taskKey: 'DT-1', projectKey: 'api-manager', role: 'backend', branchName: 'feature/a' });
    const secondBinding = await service.bindTask({ taskKey: 'DT-1', projectKey: 'api-manager', role: 'backend', branchName: 'feature/a' });

    expect(secondProject.id).toBe(firstProject.id);
    expect(secondTask.id).toBe(firstTask.id);
    expect(secondBinding.id).toBe(firstBinding.id);
    await expect(prisma.codeProject.count()).resolves.toBe(1);
    await expect(prisma.devTask.count()).resolves.toBe(1);
    await expect(prisma.taskProjectBinding.count()).resolves.toBe(1);
  });

  it('persists synced endpoints, changes, and frontend ack consumption', async () => {
    const service = createService();
    await service.createProject({ projectKey: 'api-manager', name: 'api-manager', projectType: 'backend' });
    await service.createProject({ projectKey: 'cloudbase-platform', name: 'cloudbase-platform', projectType: 'frontend' });
    await service.createTask({ taskKey: 'DT-2', title: '车辆接口联调', creatorName: 'creator' });
    await service.bindTask({ taskKey: 'DT-2', projectKey: 'api-manager', role: 'backend', branchName: 'feature/vehicle' });
    await service.bindTask({ taskKey: 'DT-2', projectKey: 'cloudbase-platform', role: 'frontend', branchName: 'feature/vehicle' });

    const syncResult = await service.syncContract(
      {
        taskId: 'DT-2',
        projectKey: 'api-manager',
        branch: 'feature/vehicle',
        endpoints: [
          {
            method: 'GET',
            path: '/api/vehicle/page',
            responseFields: [{ path: 'records[].plateNo', name: 'plateNo', type: 'string' }],
          },
        ],
      },
      'debuggable',
    );

    expect(syncResult.changes).toBe(1);
    await expect(prisma.contractSnapshot.count()).resolves.toBe(1);
    await expect(prisma.apiEndpoint.count()).resolves.toBe(1);
    await expect(prisma.apiSchemaField.count()).resolves.toBe(1);
    await expect(prisma.contractChange.count()).resolves.toBe(1);

    const stateAfterSync = await service.listChanges();
    expect(stateAfterSync).toHaveLength(1);
    expect(stateAfterSync[0]?.consumptionRequired).toBe(true);

    const ack = await service.ackTask('DT-2', { frontendProjectKey: 'cloudbase-platform' });
    expect(ack.ackStatus).toBe('consumed');

    const stateAfterAck = await service.listChanges();
    expect(stateAfterAck).toHaveLength(1);
    expect(stateAfterAck[0]?.consumptionRequired).toBe(false);
    await expect(prisma.consumptionAck.count()).resolves.toBe(1);
  });
});
