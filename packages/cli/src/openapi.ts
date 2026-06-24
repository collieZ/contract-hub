import { readFile } from 'node:fs/promises';
import type { ApiField, ContractSyncPayload } from '@dev-contract-hub/shared';

type OpenApiDocument = {
  paths?: Record<string, Record<string, { summary?: string; description?: string; responses?: Record<string, unknown>; parameters?: unknown[] }>>;
};

const httpMethods = new Set(['get', 'post', 'put', 'patch', 'delete']);

export async function payloadFromOpenApi(input: {
  file: string;
  taskId: string;
  projectKey: string;
  branch?: string;
}): Promise<ContractSyncPayload> {
  const document = JSON.parse(await readFile(input.file, 'utf8')) as OpenApiDocument;
  const endpoints: ContractSyncPayload['endpoints'] = [];
  for (const [path, operations] of Object.entries(document.paths ?? {})) {
    for (const [method, operation] of Object.entries(operations)) {
      if (!httpMethods.has(method)) continue;
      endpoints.push({
        method,
        path,
        summary: operation.summary,
        description: operation.description,
        requestFields: extractParameters(operation.parameters),
        responseFields: [],
      });
    }
  }
  return {
    taskId: input.taskId,
    projectKey: input.projectKey,
    branch: input.branch,
    source: { openapi: input.file },
    endpoints,
  };
}

function extractParameters(parameters: unknown[] | undefined): ApiField[] {
  return (parameters ?? []).map((item) => {
    const parameter = item as { name?: string; description?: string; required?: boolean; schema?: { type?: string } };
    return {
      path: parameter.name ?? 'unknown',
      name: parameter.name ?? 'unknown',
      type: parameter.schema?.type ?? 'unknown',
      required: parameter.required,
      description: parameter.description,
    };
  });
}
