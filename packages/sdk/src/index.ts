import type {
  AiContextPackage,
  CodeProject,
  ConsumptionAck,
  ContractSyncPayload,
  DevTask,
  EndpointSyncStatus,
  TaskProjectBinding,
} from '@dev-contract-hub/shared';

export interface HubClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

export class HubClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: HubClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? process.env.CONTRACTHUB_API_URL ?? 'http://localhost:3301').replace(/\/$/, '');
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  listProjects(): Promise<CodeProject[]> {
    return this.request('/api/projects');
  }

  createProject(input: Partial<CodeProject>): Promise<CodeProject> {
    return this.request('/api/projects', { method: 'POST', body: input });
  }

  listTasks(): Promise<DevTask[]> {
    return this.request('/api/tasks');
  }

  createTask(input: { taskKey: string; title: string; creatorName: string; description?: string }): Promise<DevTask> {
    return this.request('/api/tasks', { method: 'POST', body: input });
  }

  bindTask(input: Omit<TaskProjectBinding, 'id'>): Promise<TaskProjectBinding> {
    return this.request(`/api/tasks/${encodeURIComponent(input.taskKey)}/bindings`, { method: 'POST', body: input });
  }

  syncContract(payload: ContractSyncPayload, status: EndpointSyncStatus): Promise<{ snapshotId: string; changes: number }> {
    return this.request('/api/contracts/sync', { method: 'POST', body: { payload, status } });
  }

  getTaskContext(taskKey: string): Promise<AiContextPackage> {
    return this.request(`/api/tasks/${encodeURIComponent(taskKey)}/context`);
  }

  ackTask(taskKey: string, input: { frontendProjectKey: string; note?: string }): Promise<ConsumptionAck> {
    return this.request(`/api/tasks/${encodeURIComponent(taskKey)}/ack`, { method: 'POST', body: input });
  }

  async request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method: init.method ?? 'GET',
      headers: init.body ? { 'content-type': 'application/json' } : undefined,
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
    if (!response.ok) {
      const message = await response.text();
      throw new Error(`Contract Hub request failed: ${response.status} ${message}`);
    }
    return (await response.json()) as T;
  }
}
