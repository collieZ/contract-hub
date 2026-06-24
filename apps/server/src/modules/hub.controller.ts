import { Body, Controller, Get, Inject, Param, Post } from '@nestjs/common';
import type { ContractSyncPayload, EndpointSyncStatus, ProjectRole } from '@dev-contract-hub/shared';
import { HubService } from './hub.service.js';

@Controller('/api')
export class HubController {
  constructor(@Inject(HubService) private readonly hub: HubService) {}

  @Get('/health')
  health() {
    return { ok: true, service: 'dev-contract-hub' };
  }

  @Get('/dashboard')
  dashboard() {
    return this.hub.getDashboard();
  }

  @Get('/projects')
  listProjects() {
    return this.hub.listProjects();
  }

  @Post('/projects')
  createProject(@Body() body: Record<string, unknown>) {
    return this.hub.createProject(body);
  }

  @Get('/tasks')
  listTasks() {
    return this.hub.listTasks();
  }

  @Post('/tasks')
  createTask(@Body() body: { taskKey: string; title: string; creatorName: string; description?: string }) {
    return this.hub.createTask(body);
  }

  @Post('/tasks/:taskKey/bindings')
  bindTask(
    @Param('taskKey') taskKey: string,
    @Body() body: { projectKey: string; branchName?: string; moduleKey?: string; role: ProjectRole },
  ) {
    return this.hub.bindTask({ ...body, taskKey });
  }

  @Post('/contracts/sync')
  sync(@Body() body: { payload: ContractSyncPayload; status?: EndpointSyncStatus }) {
    return this.hub.syncContract(body.payload, body.status ?? 'draft');
  }

  @Get('/tasks/:taskKey/context')
  context(@Param('taskKey') taskKey: string) {
    return this.hub.getTaskContext(taskKey);
  }

  @Post('/tasks/:taskKey/ack')
  ack(@Param('taskKey') taskKey: string, @Body() body: { frontendProjectKey: string; note?: string }) {
    return this.hub.ackTask(taskKey, body);
  }

  @Get('/catalog/endpoints')
  catalog() {
    return this.hub.listCatalog();
  }

  @Get('/changes')
  changes() {
    return this.hub.listChanges();
  }
}
