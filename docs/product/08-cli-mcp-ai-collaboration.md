# 08 CLI、MCP 与 AI 工具协作

## 设计目标

CLI 和 MCP 是平台连接本地开发环境、AI 工具和代码项目的桥梁。

本地代码项目还需要配套一组 AI Skill。Skill 不替代 CLI，而是把 AI 工具和 CLI 串起来：负责让 Codex、Claude Code、Cursor 等工具按固定步骤读取 `.contracthub`、调用 `contracthub` 命令、整理本地代码摘要、生成同步 payload，并限制 AI 不随意猜测任务归属。

第一版目标：

- 尽量少操作。
- 不要求本地登录。
- 不侵入业务代码。
- 任务绑定必须确定。
- AI 工具可以调用，但不能自由猜测。

## 本地配置

### project.json

项目接入配置。

```json
{
  "projectKey": "cloudbase-platform",
  "projectType": "frontend",
  "repo": "git.xxx.com/cloudbase-platform.git",
  "apiDir": "src/api",
  "typesDir": "src/types",
  "viewsDir": "src/views"
}
```

### task.json

当前分支任务绑定。为了支持同一代码项目多任务并行，建议不要只用一个根级 `task.json` 表示所有任务，而是用分支绑定索引 + 任务工作区。

根级绑定索引：

```json
{
  "currentTaskId": "DT-1024",
  "branchBindings": {
    "feature/vehicle-list": "DT-1024",
    "feature/device-detail": "DT-1025"
  },
  "updatedAt": "2026-06-22T10:00:00"
}
```

`project.json` 可以提交。`task.json` 默认不提交。

### 本地目录结构

```text
.contracthub/
  project.json
  task.json
  tasks/
    DT-1024/
      binding.json
      context.md
      contract-diff.json
      openapi-fragment.json
      mock.json
      ack.json
    DT-1025/
      binding.json
      context.md
  archive/
    DT-1001/
```

## CLI 命令草案

### project init

```bash
contracthub project init
```

识别当前代码项目并绑定平台项目。

### task bind

```bash
contracthub task bind
```

为当前分支绑定联调任务。

### sync

```bash
contracthub sync
```

后端同步接口快照。同步前必须存在任务绑定。

可以指定接口同步状态：

```bash
contracthub sync --status draft
contracthub sync --status debuggable
```

### pull

```bash
contracthub pull
```

前端拉取当前任务上下文。

### ack

```bash
contracthub ack
```

前端确认已消费当前任务下的接口变化。

### task archive

```bash
contracthub task archive DT-1024
```

归档本地任务工作区，不影响平台历史数据。

## AI 工具协作

适配对象：

- Codex。
- Claude Code。
- Cursor。
- 其他能调用命令或读取本地文件的 AI 工具。

第一版协作方式：

```text
AI 读取 .contracthub/project.json
AI 读取 .contracthub/task.json
AI 按 Skill 流程调用 contracthub pull
AI 读取 .contracthub/tasks/{taskId}/context.md
AI 修改本地代码
AI 输出修改摘要
开发者检查后执行 ack
```

建议第一版提供三类本地 Skill：

```text
contracthub-backend-sync：后端项目同步接口和 DTO/VO/Enum 摘要
contracthub-frontend-consume：前端项目拉取上下文并辅助改代码
contracthub-task-helper：项目接入、任务绑定、任务切换、ack 和归档
```

详细设计见技术文档 [16 本地 AI Skill 集成设计](../technical/16-local-ai-skill-integration.md)。

## MCP 后续能力

MCP 可以作为第二阶段增强。

候选工具：

```text
hub.getCurrentBinding
hub.listTasks
hub.getTaskContext
hub.getContractDiff
hub.generateAiContext
hub.searchApiCatalog
hub.ackTask
```

MCP 第一版也不要求本地登录，沿用项目和任务绑定上下文。
