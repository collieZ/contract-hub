# Dev Contract Hub 产品资料

Dev Contract Hub 是一个面向前后端分离团队的联调协议协作平台。它服务于真实代码项目和开发人员日常联调流程，重点解决后端接口/字段变化、前端消费同步、AI 辅助改代码时上下文不明确的问题。

当前目录已经包含第一版 MVP 工程代码和前期产品/技术文档。第一版重点跑通项目接入、联调任务、后端同步、字段变更、前端拉取上下文、AI Skill 辅助和 ack 消费确认。

## 文档目录

文档分为产品文档和技术文档：

- [产品文档目录](docs/product/README.md)
- [技术文档目录](docs/technical/README.md)

产品文档重点覆盖产品定位、用户场景、主流程、MVP、页面信息架构、状态生命周期、钉钉通知和流程图。

技术文档重点覆盖数据模型、第一版技术选型、技术架构、monorepo 工程结构、后端/前端/CLI/Skill/MCP/存储/通知等技术建议。

## 工程目录

```text
apps/web：Vue3 管理端
apps/server：NestJS API 服务
packages/shared：共享类型、状态枚举、DTO
packages/sdk：Hub API TypeScript SDK
packages/cli：contracthub 本地 CLI
packages/skills：本地 AI Skill 模板
packages/mcp：MCP 第二阶段占位包
packages/config：共享配置占位包
```

## 本地运行

```bash
pnpm install
cp .env.development.example .env.development
docker compose -f docker/docker-compose.yml up -d
pnpm dev
```

`pnpm dev` 会先构建 `packages/shared`，再同时启动 `apps/server` 和 `apps/web`。如果只想单独启动，也可以使用 `pnpm dev:server` 或 `pnpm dev:web`。

## 本地基础设施

从 P0 阶段开始，PostgreSQL 是 Hub 的正式持久化基础设施。Redis 先作为本地服务准备好，当前阶段不作为业务逻辑强依赖，后续通知队列和重试能力再接入。

启动基础设施：

```bash
cp .env.development.example .env.development
docker compose -f docker/docker-compose.yml up -d
docker compose -f docker/docker-compose.yml ps
```

默认连接信息：

```text
PostgreSQL：postgresql://contract_hub:contract_hub_dev@localhost:15432/contract_hub?schema=public
Redis：redis://localhost:16379/0

默认宿主机端口使用 `15432` / `16379`，用于避开本机常见的 PostgreSQL / Redis 服务。需要调整时修改 `.env` 中的 `POSTGRES_HOST_PORT`、`REDIS_HOST_PORT`，并同步调整连接串。
```

## 环境变量

当前先提供开发和生产两组环境变量模板：

```text
.env.development.example
.env.production.example
```

本地开发建议复制：

```bash
cp .env.development.example .env.development
```

服务端默认 `NODE_ENV=development`，启动时会按顺序读取：

```text
.env.development -> .env
```

生产环境设置 `NODE_ENV=production` 后，会按顺序读取：

```text
.env.production -> .env
```

如果部署平台或 shell 已经显式设置了同名环境变量，文件中的值不会覆盖它。生产环境不要提交真实密码、Webhook、数据库地址等敏感配置。

演示数据需要手动导入：

```bash
pnpm seed:demo
```

访问：

```text
Web：http://localhost:3300
API：http://localhost:3301/api/health
```

CLI 示例：

```bash
pnpm cli project:init --key api-manager --type backend
pnpm cli task:bind --task DT-1024 --title 车辆列表查询字段联调 --role backend
pnpm cli sync --payload .contracthub-demo/sync-payload.json --status debuggable
pnpm cli pull
```

验证：

```bash
pnpm verify
```

## 当前实现说明

当前 Hub 后端已接入 PostgreSQL + Prisma。默认启动不再依赖 `apps/server/data/hub-state.json`，本地演示数据仍通过 `pnpm seed:demo` 显式导入。

## 当前结论

第一版产品应该围绕以下闭环展开：

```text
代码项目一次性接入
  -> 创建联调任务
  -> 前后端分支绑定同一任务
  -> 后端同步接口与 DTO/VO/Enum 信息
  -> Hub 生成字段级变更
  -> 前端拉取任务上下文
  -> AI 工具按上下文修改代码
  -> 前端确认消费
```

第一版坚持轻量原则：

- CLI / MCP 不要求登录，不做细粒度用户追踪。
- 任务创建人作为任务责任人和默认操作归属。
- 平台按真实代码项目划分，不按业务项目或服务项目划分。
- 平台重连接、轻 AI；代码理解尽量交给本地 AI 工具和 CLI。
- 业务代码无侵入，不要求 Controller、DTO、Vue 页面写 Hub 专用标识。
- 任务、接口同步、前端消费分别维护状态，避免使用方不知道什么时候可以联调、什么时候需要同步代码。
- 本地 `.contracthub` 目录按项目配置、分支绑定、任务工作区分层组织，支持同一项目多任务并行。
