<script setup lang="ts">
import { onMounted } from 'vue';
import { Refresh } from '@element-plus/icons-vue';
import { endpointStatusText, taskStatusText, type EndpointSyncStatus, type TaskStatus } from '@dev-contract-hub/shared';
import { useHubStore } from './store';

const store = useHubStore();

const taskLabel = (status: TaskStatus) => taskStatusText[status];
const endpointLabel = (status: EndpointSyncStatus) => endpointStatusText[status];

onMounted(() => {
  void store.refresh();
});
</script>

<template>
  <main class="app-shell">
    <aside class="sidebar">
      <div class="brand">
        <strong>Dev Contract Hub</strong>
        <span>联调协议中心</span>
      </div>
      <nav>
        <a class="active">工作台</a>
        <a>代码项目</a>
        <a>联调任务</a>
        <a>接口目录</a>
        <a>变更中心</a>
        <a>AI 上下文</a>
        <a>通知配置</a>
      </nav>
    </aside>

    <section class="content">
      <header class="topbar">
        <div>
          <h1>第一版联调工作台</h1>
          <p>聚合任务、接口状态、字段变更和消费确认。</p>
        </div>
        <el-button :icon="Refresh" :loading="store.loading" type="primary" @click="store.refresh">刷新</el-button>
      </header>

      <el-alert v-if="store.error" :title="store.error" type="error" show-icon />

      <section class="metrics">
        <div class="metric">
          <span>代码项目</span>
          <strong>{{ store.dashboard?.projectCount ?? 0 }}</strong>
        </div>
        <div class="metric">
          <span>联调任务</span>
          <strong>{{ store.dashboard?.taskCount ?? 0 }}</strong>
        </div>
        <div class="metric">
          <span>接口目录</span>
          <strong>{{ store.dashboard?.endpointCount ?? 0 }}</strong>
        </div>
        <div class="metric attention">
          <span>待消费变更</span>
          <strong>{{ store.dashboard?.pendingConsumptionCount ?? 0 }}</strong>
        </div>
      </section>

      <section class="grid">
        <el-card shadow="never">
          <template #header>联调任务</template>
          <el-table :data="store.activeTasks" height="280">
            <el-table-column prop="taskKey" label="任务 ID" width="120" />
            <el-table-column prop="title" label="任务名称" min-width="180" />
            <el-table-column label="状态" width="110">
              <template #default="{ row }">
                <el-tag>{{ taskLabel(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="creatorName" label="创建人" width="120" />
          </el-table>
        </el-card>

        <el-card shadow="never">
          <template #header>接口目录</template>
          <el-table :data="store.endpoints" height="280">
            <el-table-column prop="method" label="方法" width="80" />
            <el-table-column prop="path" label="接口地址" min-width="220" />
            <el-table-column prop="projectKey" label="项目" width="150" />
            <el-table-column label="状态" width="110">
              <template #default="{ row }">
                <el-tag :type="row.syncStatus === 'changed' ? 'warning' : 'success'">
                  {{ endpointLabel(row.syncStatus) }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </el-card>

        <el-card shadow="never">
          <template #header>字段变更</template>
          <el-table :data="store.changes" height="280">
            <el-table-column prop="changeType" label="类型" width="150" />
            <el-table-column prop="endpointKey" label="接口" min-width="220" />
            <el-table-column prop="fieldPath" label="字段" min-width="160" />
            <el-table-column prop="severity" label="级别" width="100" />
          </el-table>
        </el-card>

        <el-card shadow="never">
          <template #header>代码项目</template>
          <el-table :data="store.projects" height="280">
            <el-table-column prop="projectKey" label="Project Key" min-width="180" />
            <el-table-column prop="projectType" label="类型" width="110" />
            <el-table-column prop="gitUrl" label="Git" min-width="220" />
          </el-table>
        </el-card>
      </section>
    </section>
  </main>
</template>
