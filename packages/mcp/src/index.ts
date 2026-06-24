export const plannedMcpTools = [
  'hub.getCurrentBinding',
  'hub.listTasks',
  'hub.getTaskContext',
  'hub.getContractDiff',
  'hub.searchApiCatalog',
  'hub.ackTask',
] as const;

export function describeMcpPlan(): string {
  return `Contract Hub MCP is planned for phase 2. Tools: ${plannedMcpTools.join(', ')}`;
}
