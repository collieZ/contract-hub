import type { ApiEndpoint, CodeProject, ContractChange, DevTask, NotificationEvent } from '@dev-contract-hub/shared';

export interface DashboardData {
  projectCount: number;
  taskCount: number;
  endpointCount: number;
  changeCount: number;
  pendingConsumptionCount: number;
  recentTasks: DevTask[];
  recentChanges: ContractChange[];
  notifications: NotificationEvent[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  if (!response.ok) throw new Error(await response.text());
  return (await response.json()) as T;
}

export const api = {
  dashboard: () => request<DashboardData>('/api/dashboard'),
  projects: () => request<CodeProject[]>('/api/projects'),
  tasks: () => request<DevTask[]>('/api/tasks'),
  endpoints: () => request<ApiEndpoint[]>('/api/catalog/endpoints'),
  changes: () => request<ContractChange[]>('/api/changes'),
};
