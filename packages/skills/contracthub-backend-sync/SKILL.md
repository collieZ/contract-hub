---
name: contracthub-backend-sync
description: Use in backend projects to summarize OpenAPI plus DTO/VO/Enum information and sync a deterministic payload to Contract Hub through the CLI.
---

# ContractHub Backend Sync

## Rules

- Run `contracthub-task-helper` first.
- Default sync status is `draft`.
- Use `debuggable` only when the developer explicitly says the interface is ready for frontend debugging.
- Generate or reuse `.contracthub/tasks/{taskId}/sync-payload.json`.
- Do not write Hub-specific markers into Java business code.

## Workflow

1. Inspect current task binding.
2. Locate OpenAPI output or endpoint.
3. Summarize Controller / DTO / VO / Enum changes from local code.
4. Generate `sync-payload.json` using `templates/sync-payload.schema.json`.
5. Run:

   ```bash
   contracthub sync --payload .contracthub/tasks/{taskId}/sync-payload.json --status draft
   ```

6. If the developer confirms the API can be debugged by frontend, run:

   ```bash
   contracthub sync --payload .contracthub/tasks/{taskId}/sync-payload.json --status debuggable
   ```

7. Report snapshot id, change count, and task id.

