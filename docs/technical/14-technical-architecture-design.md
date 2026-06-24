# 14 第一版技术架构设计

## 架构目标

第一版架构目标是支撑 MVP 流程闭环：

```text
代码项目接入
  -> 联调任务绑定
  -> 后端接口同步
  -> 字段级 diff
  -> 钉钉通知
  -> 前端拉取上下文
  -> AI 工具辅助修改
  -> 前端 ack
```

架构设计原则：

- 平台重连接，轻 AI。
- 业务代码无侵入。
- 本地项目通过 CLI 和 Skill 接入。
- Hub 平台负责事实存储、状态流转和通知。
- 第一版保持单体后端，按模块组织，后续可拆。

## 总体架构

```mermaid
flowchart LR
  subgraph Local["本地代码项目"]
    BE["后端代码<br/>Spring Boot / Spring Cloud"]
    FE["前端代码<br/>Vue2 / Vue3"]
    Skill["本地 AI Skill"]
    CLI["contracthub CLI"]
    Files[".contracthub<br/>本地过程文件"]
  end

  subgraph Hub["Contract Hub 平台"]
    Web["Vue3 管理端"]
    API["NestJS API"]
    DB["PostgreSQL"]
    Storage["本地文件存储"]
    Notify["钉钉通知模块"]
  end

  AI["AI 工具<br/>Codex / Claude Code / Cursor"] --> Skill
  Skill --> CLI
  CLI --> Files
  BE --> Skill
  FE --> Skill
  CLI --> API
  Web --> API
  API --> DB
  API --> Storage
  API --> Notify
  Notify --> Ding["钉钉群机器人"]
```

## 后端服务模块

第一版使用 NestJS 单体服务，内部按业务模块拆分。

```text
ProjectModule
TaskModule
BindingModule
ContractModule
DiffModule
ContextModule
AckModule
NotificationModule
FileModule
HealthModule
```

### ProjectModule

负责代码项目管理。

能力：

- 创建前端/后端代码项目。
- 维护 Git 地址、项目类型、默认目录。
- 维护后端模块信息。
- 查询项目接入状态。

核心实体：

```text
code_project
project_module
```

### TaskModule

负责联调任务管理。

能力：

- 创建自定义任务。
- 查询任务详情。
- 更新任务状态。
- 查看任务状态历史。
- 查看任务关联项目和分支。

核心实体：

```text
dev_task
task_status_history
```

### BindingModule

负责任务与代码项目、分支、模块的绑定。

能力：

- 绑定任务和代码项目。
- 绑定任务和分支。
- 查询当前项目可选任务。
- 支持 CLI `task bind` 和 `task switch`。

核心实体：

```text
task_project_binding
```

### ContractModule

负责接口快照、接口目录、字段结构。

能力：

- 接收 OpenAPI。
- 接收 DTO / VO / Enum 摘要 payload。
- 生成 Contract Snapshot。
- 更新 API Catalog。
- 维护接口同步状态。

核心实体：

```text
contract_snapshot
api_endpoint
api_schema_field
endpoint_status_history
```

### DiffModule

负责字段级 diff。

能力：

- 比较同任务、同接口的快照变化。
- 识别接口新增、字段新增、字段删除、类型变化、枚举变化。
- 识别是否需要前端重新消费。
- 标记 breaking change。

核心实体：

```text
contract_change
```

第一版 diff 算法可以先按结构化 JSON 比较，不做语义推断。

### ContextModule

负责生成 AI 上下文包。

能力：

- 按任务生成 `context.md`。
- 生成 `contract-diff.json`。
- 生成 `openapi-fragment.json`。
- 生成 `mock.json`。
- 标记确定性内容和建议性内容。

核心实体：

```text
ai_context_package
```

### AckModule

负责前端消费确认。

能力：

- 记录前端项目对任务变化的消费状态。
- ack 后更新消费状态。
- 后端再次变更后将已消费状态标记为 stale。

核心实体：

```text
consumption_ack
```

### NotificationModule

负责通知事件和钉钉触达。

能力：

- 任务状态变化通知。
- 接口可调试通知。
- 接口已变更通知。
- 前端 ack 通知。
- 同步失败通知。

核心实体：

```text
notification_config
notification_event
```

### FileModule

负责大文本和过程文件服务端存储。

第一版可以使用本地文件系统。

存储对象：

```text
OpenAPI 原文
AI context markdown
mock json
diff json
```

## API 分层

建议 API 分成三类：

```text
管理端 API：给 Vue3 页面使用
CLI API：给 contracthub CLI 使用
Webhook API：给后续 CI / Git hook 使用
```

示例：

```text
GET    /api/projects
POST   /api/projects
GET    /api/tasks
POST   /api/tasks
POST   /api/tasks/:taskKey/bindings
POST   /api/contracts/sync
GET    /api/tasks/:taskKey/context
POST   /api/tasks/:taskKey/ack
GET    /api/catalog/endpoints
```

## 状态联动

### 后端同步可调试接口

```text
CLI sync --status debuggable
  -> ContractModule 保存快照
  -> DiffModule 生成字段变化
  -> ContractModule 更新接口状态
  -> TaskModule 建议任务进入可联调
  -> NotificationModule 通知前端绑定人员
```

### 前端 ack 后

```text
CLI ack
  -> AckModule 写入消费确认
  -> TaskModule 检查是否所有前端项目已消费
  -> TaskModule 建议任务进入已消费
  -> NotificationModule 通知任务创建人和后端绑定人员
```

### 后端在 ack 后再次变更

```text
CLI sync
  -> DiffModule 识别 changed
  -> AckModule 将消费状态置为 stale
  -> NotificationModule 通知前端重新 pull
```

## 第一版不做的架构能力

- 不做微服务拆分。
- 不做复杂权限系统。
- 不做分布式任务队列。
- 不做完整 MCP Server。
- 不做 Java AST 深度解析。
- 不做自动改代码服务。

