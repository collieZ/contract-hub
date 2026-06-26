import { Inject, Injectable } from '@nestjs/common';
import type {
  ApiEndpoint,
  ApiField,
  CodeProject,
  ConsumptionAck,
  ContractChange,
  ContractSnapshot,
  ContractSyncPayload,
  DevTask,
  EndpointSyncStatus,
  HubState,
  NotificationEvent,
  ProjectRole,
  ProjectType,
  TaskProjectBinding,
  TaskStatus,
} from '@dev-contract-hub/shared';
import { PrismaService } from './database/prisma.service.js';

const emptyState = (): HubState => ({
  projects: [],
  tasks: [],
  bindings: [],
  snapshots: [],
  endpoints: [],
  changes: [],
  acks: [],
  notifications: [],
});

const toIso = (value: Date): string => value.toISOString();
const optional = <T>(value: T | null): T | undefined => value ?? undefined;

@Injectable()
export class HubRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async read(): Promise<HubState> {
    const [projects, tasks, bindings, snapshots, endpoints, fields, changes, acks, notifications] = await Promise.all([
      this.prisma.codeProject.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.devTask.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.taskProjectBinding.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.contractSnapshot.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.apiEndpoint.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.apiSchemaField.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.contractChange.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.consumptionAck.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.notificationEvent.findMany({ orderBy: { createdAt: 'asc' } }),
    ]);

    const projectById = new Map(projects.map((project) => [project.id, project]));
    const taskById = new Map(tasks.map((task) => [task.id, task]));
    const fieldsByEndpointId = new Map<string, typeof fields>();
    for (const field of fields) {
      const existing = fieldsByEndpointId.get(field.endpointId) ?? [];
      existing.push(field);
      fieldsByEndpointId.set(field.endpointId, existing);
    }

    return {
      projects: projects.map((project): CodeProject => ({
        id: project.id,
        projectKey: project.projectKey,
        name: project.name,
        projectType: project.projectType as ProjectType,
        gitUrl: optional(project.gitUrl),
        description: optional(project.description),
        apiDir: optional(project.apiDir),
        typesDir: optional(project.typesDir),
        viewsDir: optional(project.viewsDir),
        createdAt: toIso(project.createdAt),
        updatedAt: toIso(project.updatedAt),
      })),
      tasks: tasks.map((task): DevTask => ({
        id: task.id,
        taskKey: task.taskKey,
        title: task.title,
        description: optional(task.description),
        creatorName: task.creatorName,
        status: task.status as TaskStatus,
        createdAt: toIso(task.createdAt),
        updatedAt: toIso(task.updatedAt),
      })),
      bindings: bindings.flatMap((binding): TaskProjectBinding[] => {
        const task = taskById.get(binding.taskId);
        const project = projectById.get(binding.projectId);
        if (!task || !project) return [];
        return [
          {
            id: binding.id,
            taskKey: task.taskKey,
            projectKey: project.projectKey,
            branchName: optional(binding.branchName),
            moduleKey: optional(binding.moduleKey),
            role: binding.role as ProjectRole,
          },
        ];
      }),
      snapshots: snapshots.flatMap((snapshot): ContractSnapshot[] => {
        const task = taskById.get(snapshot.taskId);
        const project = projectById.get(snapshot.projectId);
        if (!task || !project) return [];
        return [
          {
            id: snapshot.id,
            taskKey: task.taskKey,
            projectKey: project.projectKey,
            branchName: optional(snapshot.branchName),
            commitHash: optional(snapshot.commitHash),
            sourceType: snapshot.sourceType,
            syncStatus: snapshot.syncStatus as EndpointSyncStatus,
            payload: snapshot.payloadJson as unknown as ContractSyncPayload,
            createdAt: toIso(snapshot.createdAt),
          },
        ];
      }),
      endpoints: endpoints.flatMap((endpoint): ApiEndpoint[] => {
        const project = projectById.get(endpoint.projectId);
        if (!project) return [];
        const endpointFields = fieldsByEndpointId.get(endpoint.id) ?? [];
        const requestFields = endpointFields.filter((field) => field.schemaLocation.startsWith('request')).map(toApiField);
        const responseFields = endpointFields.filter((field) => field.schemaLocation.startsWith('response')).map(toApiField);
        return [
          {
            id: endpoint.id,
            projectKey: project.projectKey,
            taskKey: endpoint.taskId ? taskById.get(endpoint.taskId)?.taskKey : undefined,
            method: endpoint.method,
            path: endpoint.path,
            summary: optional(endpoint.summary),
            description: optional(endpoint.description),
            syncStatus: endpoint.currentSyncStatus as EndpointSyncStatus,
            requestFields,
            responseFields,
            updatedAt: toIso(endpoint.updatedAt),
          },
        ];
      }),
      changes: changes.flatMap((change): ContractChange[] => {
        const task = taskById.get(change.taskId);
        const project = projectById.get(change.projectId);
        if (!task || !project) return [];
        return [
          {
            id: change.id,
            taskKey: task.taskKey,
            projectKey: project.projectKey,
            endpointKey: change.endpointId ?? '',
            changeType: change.changeType as ContractChange['changeType'],
            fieldPath: optional(change.fieldPath),
            before: optional(change.beforeJson as unknown),
            after: optional(change.afterJson as unknown),
            severity: change.severity as ContractChange['severity'],
            consumptionRequired: change.consumptionRequired,
            createdAt: toIso(change.createdAt),
          },
        ];
      }),
      acks: acks.flatMap((ack): ConsumptionAck[] => {
        const task = taskById.get(ack.taskId);
        if (!task) return [];
        return [
          {
            id: ack.id,
            taskKey: task.taskKey,
            frontendProjectKey: ack.frontendProjectId,
            ackStatus: ack.ackStatus as ConsumptionAck['ackStatus'],
            ackSnapshotId: optional(ack.ackSnapshotId),
            ackNote: optional(ack.ackNote),
            createdAt: toIso(ack.createdAt),
          },
        ];
      }),
      notifications: notifications.map((event): NotificationEvent => ({
        id: event.id,
        taskKey: event.taskId ? taskById.get(event.taskId)?.taskKey : undefined,
        projectKey: event.projectId ? projectById.get(event.projectId)?.projectKey : undefined,
        eventType: event.eventType as NotificationEvent['eventType'],
        channel: event.channel as NotificationEvent['channel'],
        sendStatus: event.sendStatus as NotificationEvent['sendStatus'],
        messagePayload: event.messagePayload as Record<string, unknown>,
        createdAt: toIso(event.createdAt),
      })),
    };
  }

  async write(state: HubState): Promise<void> {
    await this.replaceState(state);
  }

  async mutate<T>(mutator: (state: HubState) => T | Promise<T>): Promise<T> {
    const state = await this.read();
    const result = await mutator(state);
    await this.write(state);
    return result;
  }

  private async replaceState(state: HubState): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.notificationEvent.deleteMany();
      await tx.consumptionAck.deleteMany();
      await tx.contractChange.deleteMany();
      await tx.apiSchemaField.deleteMany();
      await tx.endpointStatusHistory.deleteMany();
      await tx.apiEndpoint.deleteMany();
      await tx.contractSnapshot.deleteMany();
      await tx.taskProjectBinding.deleteMany();
      await tx.taskStatusHistory.deleteMany();
      await tx.devTask.deleteMany();
      await tx.projectModule.deleteMany();
      await tx.codeProject.deleteMany();

      if (state.projects.length > 0) {
        await tx.codeProject.createMany({
          data: state.projects.map((project) => ({
            id: project.id,
            projectKey: project.projectKey,
            name: project.name,
            projectType: project.projectType,
            gitUrl: project.gitUrl,
            description: project.description,
            apiDir: project.apiDir,
            typesDir: project.typesDir,
            viewsDir: project.viewsDir,
            createdAt: new Date(project.createdAt),
            updatedAt: new Date(project.updatedAt),
          })),
        });
      }

      if (state.tasks.length > 0) {
        await tx.devTask.createMany({
          data: state.tasks.map((task) => ({
            id: task.id,
            taskKey: task.taskKey,
            title: task.title,
            description: task.description,
            creatorName: task.creatorName,
            status: task.status,
            statusUpdatedAt: new Date(task.updatedAt),
            createdAt: new Date(task.createdAt),
            updatedAt: new Date(task.updatedAt),
          })),
        });
      }

      const projectIdByKey = new Map(state.projects.map((project) => [project.projectKey, project.id]));
      const taskIdByKey = new Map(state.tasks.map((task) => [task.taskKey, task.id]));

      if (state.bindings.length > 0) {
        await tx.taskProjectBinding.createMany({
          data: state.bindings.flatMap((binding) => {
            const taskId = taskIdByKey.get(binding.taskKey);
            const projectId = projectIdByKey.get(binding.projectKey);
            if (!taskId || !projectId) return [];
            return [
              {
                id: binding.id,
                taskId,
                projectId,
                branchName: binding.branchName,
                moduleKey: binding.moduleKey,
                role: binding.role,
              },
            ];
          }),
        });
      }

      if (state.snapshots.length > 0) {
        await tx.contractSnapshot.createMany({
          data: state.snapshots.flatMap((snapshot, index) => {
            const taskId = taskIdByKey.get(snapshot.taskKey);
            const projectId = projectIdByKey.get(snapshot.projectKey);
            if (!taskId || !projectId) return [];
            return [
              {
                id: snapshot.id,
                taskId,
                projectId,
                branchName: snapshot.branchName,
                commitHash: snapshot.commitHash,
                sourceType: snapshot.sourceType,
                syncStatus: snapshot.syncStatus,
                snapshotVersion: index + 1,
                payloadJson: snapshot.payload as never,
                createdAt: new Date(snapshot.createdAt),
              },
            ];
          }),
        });
      }

      if (state.endpoints.length > 0) {
        await tx.apiEndpoint.createMany({
          data: state.endpoints.flatMap((endpoint) => {
            const projectId = projectIdByKey.get(endpoint.projectKey);
            if (!projectId) return [];
            const latestSnapshotId = [...state.snapshots]
              .reverse()
              .find((snapshot) => snapshot.projectKey === endpoint.projectKey && snapshot.taskKey === endpoint.taskKey)?.id;
            return [
              {
                id: endpoint.id,
                projectId,
                taskId: endpoint.taskKey ? taskIdByKey.get(endpoint.taskKey) : undefined,
                method: endpoint.method,
                path: endpoint.path,
                summary: endpoint.summary,
                description: endpoint.description,
                latestSnapshotId,
                currentSyncStatus: endpoint.syncStatus,
                updatedAt: new Date(endpoint.updatedAt),
              },
            ];
          }),
        });
      }

      const schemaFields = state.endpoints.flatMap((endpoint) => [
        ...endpoint.requestFields.map((field) => toSchemaField(endpoint.id, 'request.body', field)),
        ...endpoint.responseFields.map((field) => toSchemaField(endpoint.id, 'response.body', field)),
      ]);
      if (schemaFields.length > 0) {
        await tx.apiSchemaField.createMany({ data: schemaFields });
      }

      if (state.changes.length > 0) {
        await tx.contractChange.createMany({
          data: state.changes.flatMap((change) => {
            const taskId = taskIdByKey.get(change.taskKey);
            const projectId = projectIdByKey.get(change.projectKey);
            if (!taskId || !projectId) return [];
            return [
              {
                id: change.id,
                taskId,
                projectId,
                endpointId: state.endpoints.some((endpoint) => endpoint.id === change.endpointKey) ? change.endpointKey : undefined,
                changeType: change.changeType,
                fieldPath: change.fieldPath,
                beforeJson: change.before as never,
                afterJson: change.after as never,
                severity: change.severity,
                consumptionRequired: change.consumptionRequired,
                createdAt: new Date(change.createdAt),
              },
            ];
          }),
        });
      }

      if (state.acks.length > 0) {
        await tx.consumptionAck.createMany({
          data: state.acks.flatMap((ack) => {
            const taskId = taskIdByKey.get(ack.taskKey);
            if (!taskId) return [];
            return [
              {
                id: ack.id,
                taskId,
                frontendProjectId: ack.frontendProjectKey,
                ackStatus: ack.ackStatus,
                ackSnapshotId: ack.ackSnapshotId,
                ackNote: ack.ackNote,
                createdAt: new Date(ack.createdAt),
                updatedAt: new Date(ack.createdAt),
              },
            ];
          }),
        });
      }

      if (state.notifications.length > 0) {
        await tx.notificationEvent.createMany({
          data: state.notifications.map((event) => ({
            id: event.id,
            taskId: event.taskKey ? taskIdByKey.get(event.taskKey) : undefined,
            projectId: event.projectKey ? projectIdByKey.get(event.projectKey) : undefined,
            eventType: event.eventType,
            channel: event.channel,
            sendStatus: event.sendStatus,
            messagePayload: event.messagePayload as never,
            createdAt: new Date(event.createdAt),
          })),
        });
      }
    });
  }
}

function toApiField(field: {
  fieldPath: string;
  fieldName: string;
  fieldType: string;
  required: boolean;
  nullable: boolean;
  description: string | null;
  enumValuesJson: unknown;
}): ApiField {
  return {
    path: field.fieldPath,
    name: field.fieldName,
    type: field.fieldType,
    required: field.required,
    nullable: field.nullable,
    description: optional(field.description),
    enumValues: Array.isArray(field.enumValuesJson) ? field.enumValuesJson.map(String) : undefined,
  };
}

function toSchemaField(endpointId: string, schemaLocation: string, field: ApiField) {
  return {
    endpointId,
    schemaLocation,
    fieldPath: field.path,
    fieldName: field.name,
    fieldType: field.type,
    required: field.required ?? false,
    nullable: field.nullable ?? false,
    description: field.description,
    enumValuesJson: field.enumValues,
    source: 'sync_payload',
  };
}
