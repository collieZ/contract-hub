import { describe, expect, it } from 'vitest';
import { createId, endpointStatusText, taskStatusText } from './index.js';

describe('shared constants', () => {
  it('maps product statuses to readable Chinese text', () => {
    expect(taskStatusText.debuggable).toBe('可联调');
    expect(endpointStatusText.changed).toBe('已变更');
  });

  it('creates ids with a useful prefix', () => {
    expect(createId('task')).toMatch(/^task_/);
  });
});
