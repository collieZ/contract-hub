---
name: contracthub-frontend-consume
description: Use in frontend projects to pull current task context, read contract diff, and update Vue API/types/views/mock files inside the allowed task boundary.
---

# ContractHub Frontend Consume

## Rules

- Run `contracthub-task-helper` first.
- Do not consume a different `taskId` than `.contracthub/task.json.currentTaskId`.
- Read `.contracthub/tasks/{taskId}/context.md` before editing.
- Do not automatically run `contracthub ack`; ask the developer to confirm after review.
- Do not modify directories outside the context boundary.

## Workflow

1. Run:

   ```bash
   contracthub pull
   ```

2. Read:

   ```text
   .contracthub/tasks/{taskId}/context.md
   .contracthub/tasks/{taskId}/contract-diff.json
   .contracthub/tasks/{taskId}/mock.json
   ```

3. Create a short change plan using `templates/frontend-change-plan.md`.
4. Update API functions, TypeScript types, Vue views, and mock data as needed.
5. Run the project typecheck or available tests.
6. Summarize changed files and remind the developer:

   ```bash
   contracthub ack
   ```

