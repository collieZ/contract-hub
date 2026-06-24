import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import type { ContractSyncPayload, ProjectType } from '@dev-contract-hub/shared';

export interface LocalProjectConfig {
  projectKey: string;
  projectType: ProjectType;
  repo?: string;
  apiDir?: string;
  typesDir?: string;
  viewsDir?: string;
}

export interface LocalTaskIndex {
  currentTaskId?: string;
  branchBindings: Record<string, string>;
  updatedAt: string;
}

export const hubDir = (cwd = process.cwd()) => join(cwd, '.contracthub');
export const projectFile = (cwd = process.cwd()) => join(hubDir(cwd), 'project.json');
export const taskFile = (cwd = process.cwd()) => join(hubDir(cwd), 'task.json');
export const taskDir = (taskId: string, cwd = process.cwd()) => join(hubDir(cwd), 'tasks', taskId);

export async function ensureHubDir(cwd = process.cwd()): Promise<void> {
  await mkdir(join(hubDir(cwd), 'tasks'), { recursive: true });
}

export async function writeJson(file: string, value: unknown): Promise<void> {
  await mkdir(resolve(file, '..'), { recursive: true });
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

export async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, 'utf8')) as T;
}

export async function readProject(cwd = process.cwd()): Promise<LocalProjectConfig> {
  return readJson<LocalProjectConfig>(projectFile(cwd));
}

export async function readTaskIndex(cwd = process.cwd()): Promise<LocalTaskIndex> {
  if (!existsSync(taskFile(cwd))) return { branchBindings: {}, updatedAt: new Date().toISOString() };
  return readJson<LocalTaskIndex>(taskFile(cwd));
}

export async function getCurrentTask(cwd = process.cwd()): Promise<string> {
  const task = await readTaskIndex(cwd);
  if (!task.currentTaskId) throw new Error('No current task bound. Run contracthub task bind first.');
  return task.currentTaskId;
}

export async function archiveTask(taskId: string, cwd = process.cwd()): Promise<void> {
  const from = taskDir(taskId, cwd);
  const to = join(hubDir(cwd), 'archive', taskId);
  if (!existsSync(from)) return;
  await mkdir(join(hubDir(cwd), 'archive'), { recursive: true });
  await rename(from, to);
}

export async function writeTaskArtifact(taskId: string, name: string, content: string | object, cwd = process.cwd()): Promise<void> {
  const dir = taskDir(taskId, cwd);
  await mkdir(dir, { recursive: true });
  if (typeof content === 'string') {
    await writeFile(join(dir, name), content, 'utf8');
  } else {
    await writeJson(join(dir, name), content);
  }
}

export function inferProjectKey(cwd = process.cwd()): string {
  return basename(cwd).replace(/[^a-zA-Z0-9_-]/g, '-');
}

export function inferProjectType(cwd = process.cwd()): ProjectType {
  return existsSync(join(cwd, 'package.json')) ? 'frontend' : 'backend';
}

export async function loadPayload(file: string): Promise<ContractSyncPayload> {
  return readJson<ContractSyncPayload>(resolve(file));
}
