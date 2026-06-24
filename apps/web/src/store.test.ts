import { describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useHubStore } from './store';

describe('hub store', () => {
  it('starts with empty dashboard state', () => {
    setActivePinia(createPinia());
    const store = useHubStore();
    expect(store.activeTasks).toEqual([]);
    expect(store.error).toBe('');
  });
});
