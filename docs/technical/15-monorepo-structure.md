# 15 Monorepo 工程结构设计

## 结论

项目采用 monorepo。

推荐工具：

```text
pnpm workspace
Turborepo
TypeScript project references
```

原因：

- 前端、后端、CLI、MCP、Skill 都需要共享类型。
- 状态枚举、API DTO、同步 payload、diff 类型要保持一致。
- 第一版工程不大，monorepo 可以减少多仓同步成本。
- 后续如果 CLI 独立发包，也可以从 monorepo 中单独发布。

## 目录结构

```text
dev-contract-hub/
  apps/
    web/
    server/
  packages/
    cli/
    shared/
    sdk/
    skills/
    mcp/
    config/
  docs/
    product/
    technical/
  scripts/
  docker/
  package.json
  pnpm-workspace.yaml
  turbo.json
  tsconfig.base.json
```

## apps/web

Vue3 管理端。

建议技术：

```text
Vue3
Vite
TypeScript
Element Plus
Pinia
Vue Router
```

职责：

- 工作台。
- 代码项目管理。
- 联调任务管理。
- 接口目录。
- 变更中心。
- AI 上下文查看。
- 钉钉通知配置。

## apps/server

NestJS 后端服务。

职责：

- 提供管理端 API。
- 提供 CLI API。
- 保存接口快照。
- 生成 diff。
- 管理任务状态。
- 发送钉钉通知。
- 生成 AI 上下文包。

## packages/cli

本地 CLI。

命令：

```text
contracthub project init
contracthub task bind
contracthub task switch
contracthub sync
contracthub pull
contracthub ack
contracthub task archive
```

职责：

- 管理 `.contracthub` 本地目录。
- 调用 Hub API。
- 采集 OpenAPI。
- 接收本地 AI Skill 生成的 DTO/VO/Enum 摘要 payload。
- 写入 AI 上下文文件。

## packages/shared

共享类型包。

内容：

```text
状态枚举
任务 DTO
项目 DTO
接口同步 payload 类型
字段 diff 类型
AI context 类型
通知事件类型
```

示例：

```text
TaskStatus
EndpointSyncStatus
ConsumptionStatus
ContractSyncPayload
ContractChangeType
AiContextPackage
```

## packages/sdk

Hub API TypeScript SDK。

被以下模块复用：

- `apps/web`
- `packages/cli`
- `packages/mcp`
- `packages/skills` 中的脚本

职责：

- 封装 HTTP 请求。
- 统一错误处理。
- 统一响应类型。

## packages/skills

本地 AI Skill 模板。

内容：

```text
contracthub-backend-sync/
contracthub-frontend-consume/
contracthub-task-helper/
shared-prompts/
scripts/
```

职责：

- 定义 AI 工具操作步骤。
- 约束 AI 读取 `.contracthub`。
- 约束 AI 调 CLI。
- 生成代码摘要 payload。
- 生成前端修改计划。

## packages/mcp

MCP Server，第二阶段启用。

第一版可以保留目录和接口设计，不必完整实现。

候选工具：

```text
hub.getCurrentBinding
hub.listTasks
hub.getTaskContext
hub.getContractDiff
hub.searchApiCatalog
hub.ackTask
```

## packages/config

共享工程配置。

内容：

```text
eslint config
prettier config
tsconfig presets
vitest config
```

## scripts

工程脚本。

示例：

```text
dev-all
build-all
lint-all
typecheck-all
db-migrate
seed-demo
```

## docker

本地部署和开发环境。

内容：

```text
docker-compose.yml
postgres init script
server Dockerfile
web Dockerfile
```

## pnpm workspace

示例：

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

## 第一版开发命令

```bash
pnpm install
pnpm dev
pnpm build
pnpm lint
pnpm typecheck
pnpm test
```

## 版本建议

第一版建议：

```text
Node.js：24.x LTS
pnpm：10.x
TypeScript：稳定版，以 Vue/Nest/Prisma 兼容为准
Vue：3.x
Vite：7.x
NestJS：11.x
Prisma：稳定版
PostgreSQL：18.x 或当前团队可用稳定版本
```

正式开发前需要再执行一次版本校准：

```bash
pnpm view vue version
pnpm view vite version
pnpm view @nestjs/core version
pnpm view prisma version
pnpm view typescript version
```

如果最新版本刚发布且生态适配不完整，优先选择上一个稳定小版本。
