import { loadServerEnv } from './config/env.js';
import { PrismaService } from './modules/database/prisma.service.js';
import { HubRepository } from './modules/hub.repository.js';
import { HubService } from './modules/hub.service.js';

loadServerEnv();

const prisma = new PrismaService();
await prisma.$connect();

const repository = new HubRepository(prisma);
const service = new HubService(repository);

await service.createProject({
  projectKey: 'api-manager',
  name: 'api-manager',
  projectType: 'backend',
  gitUrl: 'git.example.com/api-manager.git',
});
await service.createProject({
  projectKey: 'cloudbase-platform',
  name: 'cloudbase-platform',
  projectType: 'frontend',
  gitUrl: 'git.example.com/cloudbase-platform.git',
  apiDir: 'src/api',
  typesDir: 'src/types',
  viewsDir: 'src/views',
});
await service.createTask({
  taskKey: 'DT-1024',
  title: '车辆列表查询字段联调',
  creatorName: '任务创建人',
  description: '车辆列表查询、表格字段、状态枚举联调',
});
await service.bindTask({ taskKey: 'DT-1024', projectKey: 'api-manager', role: 'backend', branchName: 'feature/vehicle-list' });
await service.bindTask({ taskKey: 'DT-1024', projectKey: 'cloudbase-platform', role: 'frontend', branchName: 'feature/vehicle-list' });
await service.syncContract(
  {
    taskId: 'DT-1024',
    projectKey: 'api-manager',
    branch: 'feature/vehicle-list',
    endpoints: [
      {
        method: 'GET',
        path: '/api/vehicle/page',
        summary: '车辆分页查询',
        responseFields: [
          { path: 'records[].plateNo', name: 'plateNo', type: 'string', description: '车牌号' },
          { path: 'records[].roadName', name: 'roadName', type: 'string', description: '道路名称' },
          { path: 'records[].status', name: 'status', type: 'number', description: '状态', enumValues: ['1', '2'] },
        ],
      },
    ],
  },
  'debuggable',
);

console.log('Demo data seeded.');
await prisma.$disconnect();
