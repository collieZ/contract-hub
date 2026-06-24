---
name: contracthub-task-helper
description: Use in local code projects to initialize Contract Hub project binding, bind/switch tasks, and inspect .contracthub state before other Contract Hub work.
---

# ContractHub Task Helper

Use this skill before backend sync or frontend consume work.

## Rules

- Read `.contracthub/project.json` first.
- Read `.contracthub/task.json` second.
- Do not guess a `taskId`.
- Do not overwrite an existing task binding without showing the current and target task IDs.
- Use the CLI for platform interaction.

## Workflow

1. If `.contracthub/project.json` is missing, run:

   ```bash
   contracthub project:init
   ```

2. If `.contracthub/task.json` is missing or has no `currentTaskId`, ask the developer for the task ID, then run:

   ```bash
   contracthub task:bind --task <TASK_ID> --role <frontend|backend>
   ```

3. Before task-specific work, summarize:

   ```text
   projectKey
   projectType
   currentTaskId
   branch
   ```

