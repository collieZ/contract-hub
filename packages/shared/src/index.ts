export type ProjectType = 'frontend' | 'backend';
export type ProjectRole = 'frontend' | 'backend' | 'related';

export type TaskStatus =
  | 'draft'
  | 'binding'
  | 'developing'
  | 'debuggable'
  | 'consuming'
  | 'consumed'
  | 'done'
  | 'archived';

export type EndpointSyncStatus =
  | 'draft'
  | 'debuggable'
  | 'changed'
  | 'deprecated'
  | 'archived';

export type ConsumptionStatus =
  | 'not_pulled'
  | 'pulled'
  | 'processing'
  | 'consumed'
  | 'stale';

export type ContractChangeType =
  | 'endpoint_added'
  | 'endpoint_removed'
  | 'field_added'
  | 'field_removed'
  | 'field_type_changed'
  | 'enum_changed'
  | 'required_changed'
  | 'nullable_changed';

export interface CodeProject {
  id: string;
  projectKey: string;
  name: string;
  projectType: ProjectType;
  gitUrl?: string;
  description?: string;
  apiDir?: string;
  typesDir?: string;
  viewsDir?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DevTask {
  id: string;
  taskKey: string;
  title: string;
  description?: string;
  creatorName: string;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
}

export interface TaskProjectBinding {
  id: string;
  taskKey: string;
  projectKey: string;
  branchName?: string;
  moduleKey?: string;
  role: ProjectRole;
}

export interface ApiField {
  path: string;
  name: string;
  type: string;
  required?: boolean;
  nullable?: boolean;
  description?: string;
  enumValues?: string[];
}

export interface ApiEndpoint {
  id: string;
  projectKey: string;
  taskKey?: string;
  method: string;
  path: string;
  summary?: string;
  description?: string;
  syncStatus: EndpointSyncStatus;
  requestFields: ApiField[];
  responseFields: ApiField[];
  updatedAt: string;
}

export interface ContractSnapshot {
  id: string;
  taskKey: string;
  projectKey: string;
  branchName?: string;
  commitHash?: string;
  syncStatus: EndpointSyncStatus;
  sourceType: string;
  payload: ContractSyncPayload;
  createdAt: string;
}

export interface ContractChange {
  id: string;
  taskKey: string;
  projectKey: string;
  endpointKey: string;
  changeType: ContractChangeType;
  fieldPath?: string;
  before?: unknown;
  after?: unknown;
  severity: 'info' | 'warning' | 'breaking';
  consumptionRequired: boolean;
  createdAt: string;
}

export interface ConsumptionAck {
  id: string;
  taskKey: string;
  frontendProjectKey: string;
  ackStatus: ConsumptionStatus;
  ackSnapshotId?: string;
  ackNote?: string;
  createdAt: string;
}

export interface NotificationEvent {
  id: string;
  taskKey?: string;
  projectKey?: string;
  eventType:
    | 'task_status_changed'
    | 'endpoint_debuggable'
    | 'endpoint_changed'
    | 'frontend_ack'
    | 'sync_failed';
  channel: 'dingtalk_webhook';
  sendStatus: 'pending' | 'sent' | 'failed' | 'skipped';
  messagePayload: Record<string, unknown>;
  createdAt: string;
}

export interface ContractSyncPayload {
  taskId: string;
  projectKey: string;
  branch?: string;
  commitHash?: string;
  source?: {
    openapi?: string;
    codeSummaryGeneratedBy?: string;
  };
  endpoints: Array<{
    method: string;
    path: string;
    summary?: string;
    description?: string;
    requestFields?: ApiField[];
    responseFields?: ApiField[];
  }>;
}

export interface AiContextPackage {
  task: DevTask;
  projectBindings: TaskProjectBinding[];
  changes: ContractChange[];
  endpoints: ApiEndpoint[];
  markdown: string;
  generatedAt: string;
}

export interface HubState {
  projects: CodeProject[];
  tasks: DevTask[];
  bindings: TaskProjectBinding[];
  snapshots: ContractSnapshot[];
  endpoints: ApiEndpoint[];
  changes: ContractChange[];
  acks: ConsumptionAck[];
  notifications: NotificationEvent[];
}

export const taskStatusText: Record<TaskStatus, string> = {
  draft: '草稿',
  binding: '待绑定',
  developing: '开发中',
  debuggable: '可联调',
  consuming: '消费中',
  consumed: '已消费',
  done: '已完成',
  archived: '已归档',
};

export const endpointStatusText: Record<EndpointSyncStatus, string> = {
  draft: '开发中',
  debuggable: '可调试',
  changed: '已变更',
  deprecated: '已废弃',
  archived: '已归档',
};

export function nowIso(): string {
  return new Date().toISOString();
}

export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
