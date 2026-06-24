#!/usr/bin/env node
import { Command } from 'commander';
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { HubClient } from '@dev-contract-hub/sdk';
import type { EndpointSyncStatus, ProjectRole, ProjectType } from '@dev-contract-hub/shared';
import {
  archiveTask,
  ensureHubDir,
  getCurrentTask,
  inferProjectKey,
  inferProjectType,
  loadPayload,
  projectFile,
  readProject,
  readTaskIndex,
  taskDir,
  taskFile,
  writeJson,
  writeTaskArtifact,
} from './local-files.js';
import { payloadFromOpenApi } from './openapi.js';

const program = new Command();
const client = new HubClient();

program.name('contracthub').description('Dev Contract Hub local workflow CLI').version('0.1.0');

program
  .command('project:init')
  .alias('project')
  .description('Bind current code project to Contract Hub')
  .option('--key <projectKey>', 'project key')
  .option('--name <name>', 'project display name')
  .option('--type <type>', 'frontend or backend')
  .option('--repo <repo>', 'git repository url')
  .option('--api-dir <dir>', 'frontend API directory')
  .option('--types-dir <dir>', 'frontend types directory')
  .option('--views-dir <dir>', 'frontend views directory')
  .action(async (options) => {
    await ensureHubDir();
    const projectKey = options.key ?? inferProjectKey();
    const projectType = (options.type ?? inferProjectType()) as ProjectType;
    const repo = options.repo ?? detectGitRemote();
    const project = await client.createProject({
      projectKey,
      name: options.name ?? projectKey,
      projectType,
      gitUrl: repo,
      apiDir: options.apiDir,
      typesDir: options.typesDir,
      viewsDir: options.viewsDir,
    });
    await writeJson(projectFile(), {
      projectKey: project.projectKey,
      projectType: project.projectType,
      repo,
      apiDir: options.apiDir,
      typesDir: options.typesDir,
      viewsDir: options.viewsDir,
    });
    console.log(`Bound project ${project.projectKey} (${project.projectType}).`);
  });

program
  .command('task:bind')
  .description('Bind current branch to a Dev Task')
  .requiredOption('--task <taskId>', 'task id, for example DT-1024')
  .option('--title <title>', 'create task title if it does not exist')
  .option('--creator <name>', 'task creator name', '任务创建人')
  .option('--role <role>', 'frontend, backend or related')
  .option('--branch <branch>', 'branch name')
  .action(async (options) => {
    const project = await readProject();
    const branch = options.branch ?? detectGitBranch();
    const role = (options.role ?? project.projectType) as ProjectRole;
    const tasks = await client.listTasks();
    if (!tasks.some((task) => task.taskKey === options.task)) {
      await client.createTask({ taskKey: options.task, title: options.title ?? options.task, creatorName: options.creator });
    }
    await client.bindTask({ taskKey: options.task, projectKey: project.projectKey, branchName: branch, role });
    const index = await readTaskIndex();
    index.currentTaskId = options.task;
    index.branchBindings[branch] = options.task;
    index.updatedAt = new Date().toISOString();
    await writeJson(taskFile(), index);
    await writeTaskArtifact(options.task, 'binding.json', { projectKey: project.projectKey, branch, role, taskId: options.task });
    console.log(`Bound ${project.projectKey}@${branch} to ${options.task} as ${role}.`);
  });

program
  .command('task:switch')
  .description('Switch current local task context')
  .argument('<taskId>')
  .action(async (taskId) => {
    const branch = detectGitBranch();
    const index = await readTaskIndex();
    index.currentTaskId = taskId;
    index.branchBindings[branch] = taskId;
    index.updatedAt = new Date().toISOString();
    await writeJson(taskFile(), index);
    console.log(`Current task switched to ${taskId}.`);
  });

program
  .command('task:archive')
  .description('Archive local task files')
  .argument('<taskId>')
  .action(async (taskId) => {
    await archiveTask(taskId);
    console.log(`Archived local task workspace ${taskId}.`);
  });

program
  .command('sync')
  .description('Sync backend contract payload')
  .option('--status <status>', 'draft, debuggable, changed, deprecated, archived', 'draft')
  .option('--payload <file>', 'contract sync payload json')
  .option('--openapi <file>', 'OpenAPI json file')
  .option('--branch <branch>', 'branch name')
  .action(async (options) => {
    const project = await readProject();
    const taskId = await getCurrentTask();
    const branch = options.branch ?? detectGitBranch();
    let payload = options.payload
      ? await loadPayload(options.payload)
      : options.openapi
        ? await payloadFromOpenApi({ file: options.openapi, taskId, projectKey: project.projectKey, branch })
        : defaultPayload(taskId, project.projectKey, branch);

    payload = { ...payload, taskId, projectKey: project.projectKey, branch: payload.branch ?? branch };
    const result = await client.syncContract(payload, options.status as EndpointSyncStatus);
    await writeTaskArtifact(taskId, 'sync-payload.json', payload);
    await writeTaskArtifact(taskId, 'sync-result.json', result);
    console.log(`Synced ${payload.endpoints.length} endpoints. Snapshot ${result.snapshotId}, changes ${result.changes}.`);
  });

program
  .command('pull')
  .description('Pull current task AI context')
  .action(async () => {
    const taskId = await getCurrentTask();
    const context = await client.getTaskContext(taskId);
    await writeTaskArtifact(taskId, 'context.md', context.markdown);
    await writeTaskArtifact(taskId, 'contract-diff.json', context.changes);
    await writeTaskArtifact(taskId, 'openapi-fragment.json', context.endpoints);
    await writeTaskArtifact(taskId, 'mock.json', mockFromEndpoints(context.endpoints));
    console.log(`Pulled context for ${taskId} into ${taskDir(taskId)}.`);
  });

program
  .command('ack')
  .description('Confirm frontend consumed current task changes')
  .option('--note <note>', 'ack note')
  .action(async (options) => {
    const project = await readProject();
    const taskId = await getCurrentTask();
    const ack = await client.ackTask(taskId, { frontendProjectKey: project.projectKey, note: options.note });
    await writeTaskArtifact(taskId, 'ack.json', ack);
    console.log(`Acked ${taskId} for ${project.projectKey}.`);
  });

program.parseAsync().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

function detectGitRemote(): string | undefined {
  try {
    return execSync('git remote get-url origin', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return undefined;
  }
}

function detectGitBranch(): string {
  try {
    return execSync('git branch --show-current', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || 'local';
  } catch {
    return 'local';
  }
}

function defaultPayload(taskId: string, projectKey: string, branch: string) {
  // This fallback keeps early workflow testing possible before Java extraction scripts exist.
  return {
    taskId,
    projectKey,
    branch,
    source: { codeSummaryGeneratedBy: 'contracthub-cli-default' },
    endpoints: [
      {
        method: 'GET',
        path: `/api/${projectKey}/example`,
        summary: '示例接口',
        responseFields: [{ path: 'id', name: 'id', type: 'string', description: '主键 ID' }],
      },
    ],
  };
}

function mockFromEndpoints(endpoints: Array<{ method: string; path: string; responseFields?: Array<{ name: string; type: string }> }>) {
  return endpoints.map((endpoint) => ({
    method: endpoint.method,
    path: endpoint.path,
    response: Object.fromEntries((endpoint.responseFields ?? []).map((field) => [field.name, sampleValue(field.type)])),
  }));
}

function sampleValue(type: string): unknown {
  if (type === 'number' || type === 'integer') return 1;
  if (type === 'boolean') return true;
  if (type === 'array') return [];
  return 'string';
}
