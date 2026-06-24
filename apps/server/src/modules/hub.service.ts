import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  createId,
  endpointStatusText,
  nowIso,
  taskStatusText,
  type AiContextPackage,
  type ApiEndpoint,
  type CodeProject,
  type ConsumptionAck,
  type ContractChange,
  type ContractSyncPayload,
  type DevTask,
  type EndpointSyncStatus,
  type HubState,
  type NotificationEvent,
  type TaskProjectBinding,
} from '@dev-contract-hub/shared';
import { HubRepository } from './hub.repository.js';

@Injectable()
export class HubService {
  constructor(@Inject(HubRepository) private readonly repository: HubRepository) {}

  listProjects(): Promise<CodeProject[]> {
    return this.repository.read().then((state) => state.projects);
  }

  createProject(input: Partial<CodeProject>): Promise<CodeProject> {
    return this.repository.mutate((state) => {
      const existing = state.projects.find((project) => project.projectKey === input.projectKey);
      if (existing) return existing;
      const project: CodeProject = {
        id: createId('project'),
        projectKey: input.projectKey ?? createId('project-key'),
        name: input.name ?? input.projectKey ?? 'Unnamed Project',
        projectType: input.projectType ?? 'backend',
        gitUrl: input.gitUrl,
        description: input.description,
        apiDir: input.apiDir,
        typesDir: input.typesDir,
        viewsDir: input.viewsDir,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      state.projects.push(project);
      return project;
    });
  }

  listTasks(): Promise<DevTask[]> {
    return this.repository.read().then((state) => state.tasks);
  }

  createTask(input: { taskKey: string; title: string; creatorName: string; description?: string }): Promise<DevTask> {
    return this.repository.mutate((state) => {
      const existing = state.tasks.find((task) => task.taskKey === input.taskKey);
      if (existing) return existing;
      const task: DevTask = {
        id: createId('task'),
        taskKey: input.taskKey,
        title: input.title,
        creatorName: input.creatorName,
        description: input.description,
        status: 'binding',
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      state.tasks.push(task);
      return task;
    });
  }

  bindTask(input: Omit<TaskProjectBinding, 'id'>): Promise<TaskProjectBinding> {
    return this.repository.mutate(async (state) => {
      this.assertTask(state, input.taskKey);
      const existing = state.bindings.find(
        (binding) =>
          binding.taskKey === input.taskKey &&
          binding.projectKey === input.projectKey &&
          binding.branchName === input.branchName &&
          binding.role === input.role,
      );
      if (existing) return existing;
      const binding: TaskProjectBinding = { id: createId('binding'), ...input };
      state.bindings.push(binding);
      await this.moveTaskStatus(state, input.taskKey, 'developing');
      return binding;
    });
  }

  syncContract(payload: ContractSyncPayload, syncStatus: EndpointSyncStatus): Promise<{ snapshotId: string; changes: number }> {
    return this.repository.mutate(async (state) => {
      this.assertTask(state, payload.taskId);
      const snapshotId = createId('snapshot');
      state.snapshots.push({
        id: snapshotId,
        taskKey: payload.taskId,
        projectKey: payload.projectKey,
        branchName: payload.branch,
        commitHash: payload.commitHash,
        sourceType: payload.source?.codeSummaryGeneratedBy ? 'openapi_with_code_summary' : 'openapi',
        syncStatus,
        payload,
        createdAt: nowIso(),
      });

      const changes = this.upsertEndpointsFromPayload(state, payload, syncStatus);
      if (syncStatus === 'debuggable') {
        await this.moveTaskStatus(state, payload.taskId, 'debuggable');
        await this.createNotification(state, {
          taskKey: payload.taskId,
          projectKey: payload.projectKey,
          eventType: 'endpoint_debuggable',
          title: '接口已可调试',
          detail: `后端项目 ${payload.projectKey} 已同步 ${payload.endpoints.length} 个可调试接口。`,
        });
      } else if (changes.length > 0) {
        await this.createNotification(state, {
          taskKey: payload.taskId,
          projectKey: payload.projectKey,
          eventType: 'endpoint_changed',
          title: '接口已变更',
          detail: `后端项目 ${payload.projectKey} 产生 ${changes.length} 条接口字段变化。`,
        });
      }
      return { snapshotId, changes: changes.length };
    });
  }

  getTaskContext(taskKey: string): Promise<AiContextPackage> {
    return this.repository.mutate(async (state) => {
      const task = this.assertTask(state, taskKey);
      const projectBindings = state.bindings.filter((binding) => binding.taskKey === taskKey);
      const changes = state.changes.filter((change) => change.taskKey === taskKey);
      const endpoints = state.endpoints.filter((endpoint) => endpoint.taskKey === taskKey);
      if (['developing', 'debuggable'].includes(task.status)) {
        await this.moveTaskStatus(state, taskKey, 'consuming');
      }
      return {
        task,
        projectBindings,
        changes,
        endpoints,
        markdown: this.renderContextMarkdown(task, projectBindings, changes, endpoints),
        generatedAt: nowIso(),
      };
    });
  }

  ackTask(taskKey: string, input: { frontendProjectKey: string; note?: string }): Promise<ConsumptionAck> {
    return this.repository.mutate(async (state) => {
      this.assertTask(state, taskKey);
      const ack: ConsumptionAck = {
        id: createId('ack'),
        taskKey,
        frontendProjectKey: input.frontendProjectKey,
        ackStatus: 'consumed',
        ackNote: input.note,
        createdAt: nowIso(),
      };
      state.acks.push(ack);
      for (const change of state.changes.filter((change) => change.taskKey === taskKey)) {
        change.consumptionRequired = false;
      }
      await this.moveTaskStatus(state, taskKey, 'consumed');
      await this.createNotification(state, {
        taskKey,
        projectKey: input.frontendProjectKey,
        eventType: 'frontend_ack',
        title: '前端已消费接口变化',
        detail: `前端项目 ${input.frontendProjectKey} 已确认消费当前任务接口变化。`,
      });
      return ack;
    });
  }

  listCatalog(): Promise<ApiEndpoint[]> {
    return this.repository.read().then((state) => state.endpoints);
  }

  listChanges(): Promise<ContractChange[]> {
    return this.repository.read().then((state) => state.changes);
  }

  async getDashboard() {
    const state = await this.repository.read();
    return {
      projectCount: state.projects.length,
      taskCount: state.tasks.length,
      endpointCount: state.endpoints.length,
      changeCount: state.changes.length,
      pendingConsumptionCount: state.changes.filter((change) => change.consumptionRequired).length,
      recentTasks: state.tasks.slice(-5).reverse(),
      recentChanges: state.changes.slice(-8).reverse(),
      notifications: state.notifications.slice(-5).reverse(),
    };
  }

  private upsertEndpointsFromPayload(state: HubState, payload: ContractSyncPayload, syncStatus: EndpointSyncStatus): ContractChange[] {
    const changes: ContractChange[] = [];
    for (const source of payload.endpoints) {
      const endpointKey = `${payload.projectKey}:${source.method.toUpperCase()}:${source.path}`;
      const previous = state.endpoints.find((endpoint) => endpoint.id === endpointKey);
      const next: ApiEndpoint = {
        id: endpointKey,
        projectKey: payload.projectKey,
        taskKey: payload.taskId,
        method: source.method.toUpperCase(),
        path: source.path,
        summary: source.summary,
        description: source.description,
        syncStatus: previous && syncStatus === 'debuggable' ? 'debuggable' : syncStatus,
        requestFields: source.requestFields ?? [],
        responseFields: source.responseFields ?? [],
        updatedAt: nowIso(),
      };
      if (!previous) {
        changes.push(this.createChange(payload, endpointKey, 'endpoint_added', undefined, undefined, next));
        state.endpoints.push(next);
        continue;
      }
      const fieldChanges = this.diffFields(payload, endpointKey, previous, next);
      changes.push(...fieldChanges);
      Object.assign(previous, next, { syncStatus: fieldChanges.length > 0 && previous.syncStatus === 'debuggable' ? 'changed' : next.syncStatus });
    }
    state.changes.push(...changes);
    if (changes.length > 0) {
      for (const ack of state.acks.filter((ack) => ack.taskKey === payload.taskId && ack.ackStatus === 'consumed')) {
        ack.ackStatus = 'stale';
      }
    }
    return changes;
  }

  private diffFields(payload: ContractSyncPayload, endpointKey: string, previous: ApiEndpoint, next: ApiEndpoint): ContractChange[] {
    const changes: ContractChange[] = [];
    const previousFields = [...previous.requestFields, ...previous.responseFields];
    const nextFields = [...next.requestFields, ...next.responseFields];
    for (const field of nextFields) {
      const before = previousFields.find((item) => item.path === field.path);
      if (!before) {
        changes.push(this.createChange(payload, endpointKey, 'field_added', field.path, undefined, field));
      } else if (before.type !== field.type) {
        changes.push(this.createChange(payload, endpointKey, 'field_type_changed', field.path, before, field, 'breaking'));
      }
    }
    for (const field of previousFields) {
      if (!nextFields.some((item) => item.path === field.path)) {
        changes.push(this.createChange(payload, endpointKey, 'field_removed', field.path, field, undefined, 'breaking'));
      }
    }
    return changes;
  }

  private createChange(
    payload: ContractSyncPayload,
    endpointKey: string,
    changeType: ContractChange['changeType'],
    fieldPath?: string,
    before?: unknown,
    after?: unknown,
    severity: ContractChange['severity'] = 'info',
  ): ContractChange {
    return {
      id: createId('change'),
      taskKey: payload.taskId,
      projectKey: payload.projectKey,
      endpointKey,
      changeType,
      fieldPath,
      before,
      after,
      severity,
      consumptionRequired: true,
      createdAt: nowIso(),
    };
  }

  private renderContextMarkdown(
    task: DevTask,
    bindings: TaskProjectBinding[],
    changes: ContractChange[],
    endpoints: ApiEndpoint[],
  ): string {
    const frontendProjects = bindings.filter((binding) => binding.role === 'frontend').map((binding) => binding.projectKey).join(', ') || '未绑定';
    const backendProjects = bindings.filter((binding) => binding.role === 'backend').map((binding) => binding.projectKey).join(', ') || '未绑定';
    const changeLines = changes.length
      ? changes.map((change) => `- ${change.changeType}: ${change.endpointKey}${change.fieldPath ? ` -> ${change.fieldPath}` : ''}`).join('\n')
      : '- 暂无字段变化';
    const endpointLines = endpoints.map((endpoint) => `- ${endpoint.method} ${endpoint.path}（${endpointStatusText[endpoint.syncStatus]}）`).join('\n');

    return `# ${task.taskKey} ${task.title}

## 当前任务

- 状态：${taskStatusText[task.status]}
- 后端项目：${backendProjects}
- 前端项目：${frontendProjects}

## 接口列表

${endpointLines || '- 暂无接口'}

## 字段变化

${changeLines}

## AI 修改边界

- 只处理当前任务：${task.taskKey}
- 只修改已绑定前端项目相关的 api / types / views / mock 文件
- 不要自动执行 ack，除非开发者明确要求
`;
  }

  private async moveTaskStatus(state: HubState, taskKey: string, status: DevTask['status']): Promise<void> {
    const task = this.assertTask(state, taskKey);
    if (task.status !== status) {
      task.status = status;
      task.updatedAt = nowIso();
      await this.createNotification(state, {
        taskKey,
        eventType: 'task_status_changed',
        title: '任务状态已变更',
        detail: `任务 ${taskKey} 状态变为 ${taskStatusText[status]}。`,
      });
    }
  }

  private async createNotification(
    state: HubState,
    input: {
      taskKey?: string;
      projectKey?: string;
      eventType: NotificationEvent['eventType'];
      title: string;
      detail: string;
    },
  ): Promise<void> {
    const event: NotificationEvent = {
      id: createId('notify'),
      taskKey: input.taskKey,
      projectKey: input.projectKey,
      eventType: input.eventType,
      channel: 'dingtalk_webhook',
      sendStatus: process.env.DINGTALK_WEBHOOK ? 'pending' : 'skipped',
      messagePayload: { title: input.title, detail: input.detail },
      createdAt: nowIso(),
    };
    state.notifications.push(event);
    if (!process.env.DINGTALK_WEBHOOK) return;
    try {
      const response = await fetch(process.env.DINGTALK_WEBHOOK, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          msgtype: 'markdown',
          markdown: {
            title: input.title,
            text: `### ${input.title}\n\n${input.detail}\n\n${input.taskKey ? `任务：${input.taskKey}` : ''}`,
          },
        }),
      });
      event.sendStatus = response.ok ? 'sent' : 'failed';
    } catch {
      event.sendStatus = 'failed';
    }
  }

  private assertTask(state: HubState, taskKey: string): DevTask {
    const task = state.tasks.find((item) => item.taskKey === taskKey);
    if (!task) throw new NotFoundException(`Task ${taskKey} does not exist`);
    return task;
  }
}
