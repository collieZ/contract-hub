import { Injectable } from '@nestjs/common';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { HubState } from '@dev-contract-hub/shared';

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

@Injectable()
export class HubRepository {
  private readonly filePath = resolve(process.env.CONTRACTHUB_DATA_FILE ?? 'data/hub-state.json');

  async read(): Promise<HubState> {
    try {
      return JSON.parse(await readFile(this.filePath, 'utf8')) as HubState;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
      const state = emptyState();
      await this.write(state);
      return state;
    }
  }

  async write(state: HubState): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    await writeFile(this.filePath, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
  }

  async mutate<T>(mutator: (state: HubState) => T | Promise<T>): Promise<T> {
    const state = await this.read();
    const result = await mutator(state);
    await this.write(state);
    return result;
  }
}
