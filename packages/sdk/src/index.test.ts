import { describe, expect, it } from 'vitest';
import { HubClient } from './index.js';

describe('HubClient', () => {
  it('uses the provided base URL and parses JSON responses', async () => {
    const client = new HubClient({
      baseUrl: 'http://contract-hub.test/',
      fetchImpl: (async (input) => {
        expect(String(input)).toBe('http://contract-hub.test/api/projects');
        return new Response(JSON.stringify([]), { status: 200, headers: { 'content-type': 'application/json' } });
      }) as typeof fetch,
    });
    await expect(client.listProjects()).resolves.toEqual([]);
  });
});
