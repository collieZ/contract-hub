# 12 状态与本地文件生命周期

## 总体设计

平台需要同时管理三类状态：

```text
任务状态：这个联调任务整体走到哪一步
接口同步状态：后端同步出来的接口现在能不能被前端使用
消费状态：前端是否已经处理了这批变化
```

这三类状态不能混用。一个任务可能处于 `可联调`，但其中某个接口仍是 `开发中`；一个接口可能是 `已变更`，但前端还没有重新消费。

## 任务状态

任务状态描述联调任务的全生命周期。

```text
draft：草稿，任务刚创建，信息未完整
binding：待绑定，需要前后端项目或分支绑定
developing：开发中，后端或前端正在开发
debuggable：可联调，至少有一批接口快照可供前端调试
consuming：消费中，前端已拉取并正在处理变化
consumed：已消费，前端已 ack 当前变化
done：已完成，任务创建人确认完成
archived：已归档，任务不再活跃
```

建议中文展示：

```text
草稿、待绑定、开发中、可联调、消费中、已消费、已完成、已归档
```

## 任务状态流转

```text
草稿 -> 待绑定 -> 开发中 -> 可联调 -> 消费中 -> 已消费 -> 已完成 -> 已归档
```

允许回退：

```text
可联调 -> 开发中：后端继续调整接口
已消费 -> 可联调：后端又同步了新变化
已完成 -> 可联调：任务返工
```

第一版不需要做复杂审批，只需要记录状态历史。

## 接口同步状态

接口同步状态描述某个接口或某次快照是否可用。

```text
draft：开发中，协议可能继续变化
debuggable：可调试，前端可以基于该版本联调
changed：已变更，较前一个可调试版本发生变化
deprecated：已废弃，不建议继续使用
archived：已归档，仅保留历史
```

后端同步时可以指定状态：

```bash
contracthub sync --status draft
contracthub sync --status debuggable
```

默认状态建议为 `draft`。这样可以避免后端还在开发时，前端误以为接口已经稳定。

## 消费状态

消费状态描述前端项目对某个任务变化的处理情况。

```text
not_pulled：未拉取
pulled：已拉取
processing：处理中
consumed：已消费
stale：需重新消费
```

当后端在前端 ack 后再次同步变化时，消费状态应从 `consumed` 变为 `stale`。

## ack 后如何处理

前端执行：

```bash
contracthub ack
```

平台侧：

- 当前前端项目的消费状态变为 `consumed`。
- 记录 ack 对应的任务、前端项目、快照版本。
- 如果任务下所有前端项目都已消费当前最新快照，任务状态可以自动建议为 `已消费`。
- 任务是否进入 `已完成` 需要任务创建人确认，不能由 ack 自动完成。

本地侧：

- 写入 `.contracthub/tasks/{taskId}/ack.json`。
- 保留 context、diff、mock 等过程文件。
- 不自动删除任务目录，避免 AI 修改后无法追溯依据。

## 本地目录结构

建议结构：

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
      sync-result.json
      ack.json
    DT-1025/
      binding.json
      context.md
  archive/
    DT-1001/
```

## 文件说明

### project.json

项目一次性接入配置，可以提交到代码仓库。

### task.json

当前本地分支与任务的绑定索引，默认不提交。

### tasks/{taskId}/binding.json

当前任务在本地项目中的绑定信息。

### tasks/{taskId}/context.md

给 AI 工具读取的上下文。

### tasks/{taskId}/contract-diff.json

结构化字段变化。

### tasks/{taskId}/openapi-fragment.json

当前任务相关接口片段。

### tasks/{taskId}/mock.json

Mock 示例数据。

### tasks/{taskId}/sync-result.json

同步结果摘要，主要用于后端项目。

### tasks/{taskId}/ack.json

前端消费确认记录。

## 多任务处理

同一代码项目可以同时存在多个任务目录。

```text
.contracthub/tasks/DT-1024
.contracthub/tasks/DT-1025
```

当前分支默认任务由 `.contracthub/task.json` 决定。如果用户需要切换任务：

```bash
contracthub task switch DT-1025
```

切换只改变当前上下文，不删除其他任务文件。

## 本地归档

任务完成后可以执行：

```bash
contracthub task archive DT-1024
```

归档效果：

```text
.contracthub/tasks/DT-1024
  -> .contracthub/archive/DT-1024
```

平台历史不受影响。本地归档只用于清理活跃任务列表。

## 清理策略

第一版不自动清理，避免误删过程文件。

后续可以支持：

```bash
contracthub clean --archived
contracthub clean --before 30d
```

