import { describe, expect, it } from 'vitest';
import { describeMcpPlan } from './index.js';

describe('mcp placeholder', () => {
  it('documents planned tools', () => {
    expect(describeMcpPlan()).toContain('hub.getTaskContext');
  });
});
