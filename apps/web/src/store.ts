import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { ApiEndpoint, CodeProject, ContractChange, DevTask } from '@dev-contract-hub/shared';
import { api, type DashboardData } from './api';

export const useHubStore = defineStore('hub', () => {
  const loading = ref(false);
  const error = ref('');
  const dashboard = ref<DashboardData | null>(null);
  const projects = ref<CodeProject[]>([]);
  const tasks = ref<DevTask[]>([]);
  const endpoints = ref<ApiEndpoint[]>([]);
  const changes = ref<ContractChange[]>([]);

  const activeTasks = computed(() => tasks.value.filter((task) => !['done', 'archived'].includes(task.status)));

  async function refresh() {
    loading.value = true;
    error.value = '';
    try {
      const [dashboardData, projectData, taskData, endpointData, changeData] = await Promise.all([
        api.dashboard(),
        api.projects(),
        api.tasks(),
        api.endpoints(),
        api.changes(),
      ]);
      dashboard.value = dashboardData;
      projects.value = projectData;
      tasks.value = taskData;
      endpoints.value = endpointData;
      changes.value = changeData;
    } catch (caught) {
      error.value = caught instanceof Error ? caught.message : '加载失败';
    } finally {
      loading.value = false;
    }
  }

  return { loading, error, dashboard, projects, tasks, endpoints, changes, activeTasks, refresh };
});
