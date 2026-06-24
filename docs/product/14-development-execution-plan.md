# Dev Contract Hub 阶段开发实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将当前已跑通的 PoC 联通流程，迭代成可供团队真实试用的 Dev Contract Hub MVP。

**Architecture:** 继续采用 monorepo。Hub 平台由 Vue3 管理端、NestJS API、PostgreSQL、Redis、CLI、SDK、本地 AI Skill 组成；本地代码项目通过 CLI/Skill 与 Hub 通信，业务代码保持无侵入。

**Tech Stack:** Vue3、TypeScript、Vite、Element Plus、Pinia、NestJS、PostgreSQL、Redis、Prisma、pnpm workspace、Turborepo、DingTalk Webhook。

---

## 0. 当前状态判断

当前已完成的是可行性验证，不是完整 MVP。

已经验证通过：

```text
后端测试项目绑定任务
  -> 后端同步接口 payload
  -> Hub 生成接口目录和字段变化
  -> 前端测试项目绑定同一任务
  -> 前端 pull 生成 .contracthub 上下文
  -> 前端 ack
```

当前主要不足：

```text
默认数据仍依赖 seed 演示数据
接口状态和消费状态在页面上容易混淆
任务详情页不足
Skill 交互偏少，缺少选择、确认、变更计划
后端 DTO/VO/Enum 提取仍靠手写 payload
存储仍是本地 JSON 文件，不适合多人试用
通知缺少任务绑定人员和配置管理
接口目录搜索、历史快照、变更对比还不完整
```

下一步不建议马上做复杂权限、多团队、发布门禁。应先把“真实试用的确定性”补齐。

## 0.1 已确认执行决策

本计划已按以下决策收敛，后续开发按这些结论执行：

```text
1. P0 阶段立即切换 PostgreSQL，不继续扩大 JSON file repository。
2. Redis 在 P0 只准备 Docker 服务和环境变量，不在 P1 强依赖；通知队列和重试在 P5 再正式接入。
3. P1 阶段任务详情页、状态拆分、默认空数据都是核心优先级。
4. Skill 必须把本地 .contracthub、CLI、Hub、AI 修改流程串起来；执行方式为先确认任务，再生成计划，再修改代码，最后由开发者确认 ack。
5. 后端 DTO / VO / Enum 提取先做 CLI 静态扫描，再由 AI 根据扫描结果和实际项目代码综合生成最终同步摘要。
```

## 0.2 执行计划文档分层

本文档是产品级阶段计划，用于确认范围、顺序、取舍和阶段验收。

后续实际开发时，优先读取专项执行计划：

```text
docs/superpowers/plans/2026-06-24-contract-hub-p0-p1-implementation.md
```

执行关系：

```text
产品阶段计划：说明为什么做、做什么、做到什么程度
Superpowers 执行计划：说明每个 task 改哪些文件、怎么测、怎么验收
根目录 task.json：记录当前阶段、任务状态、依赖和机器可读验收命令
```

## 1. 阶段划分总览

| 阶段 | 名称 | 目标 | 建议周期 | 是否进入真实试用 |
|---|---|---|---:|---|
| P0 | 环境与基础设施准备 | 把本地 JSON PoC 切到可持久化环境 | 1-2 天 | 否 |
| P1 | v0.1.1 可用性修正 | 修正默认数据、状态语义、任务详情 | 3-5 天 | 小范围 |
| P2 | v0.2 本地 AI/Skill 增强 | 让 AI 工具能确定性消费任务上下文 | 4-7 天 | 是 |
| P3 | v0.3 后端协议提取增强 | 从 Spring Boot 代码和 OpenAPI 生成更准协议 | 5-8 天 | 是 |
| P4 | v0.4 接口资产与变更中心 | 接口目录、搜索、历史对比可用 | 5-8 天 | 是 |
| P5 | v0.5 通知与团队试点 | 钉钉通知、试点流程、反馈闭环 | 3-5 天 | 团队试点 |

## 2. 前置环境准备

### 2.1 本地开发环境

必需：

```bash
node -v
pnpm -v
docker -v
docker compose version
```

建议版本：

```text
Node.js >= 24
pnpm >= 10
Docker Desktop 最新稳定版
```

可选：

```bash
java -version
mvn -v
```

建议：

```text
Java 17+
Maven 3.9+
```

用途：

```text
Java/Maven 用于验证 Spring Boot 测试后端和后续 DTO/VO 提取。
Node/pnpm 用于 Hub、CLI、SDK、Skill、Vue3 前端。
Docker 用于 PostgreSQL、Redis 本地环境。
```

### 2.2 PostgreSQL 准备

第一版正式 MVP 建议从本地 JSON 切到 PostgreSQL。

建议本地开发数据库：

```text
database: contract_hub
user: contract_hub
password: contract_hub_dev
port: 5432
```

建议 Docker Compose 服务：

```yaml
services:
  postgres:
    image: postgres:18
    container_name: contract-hub-postgres
    ports:
      - "5432:5432"
    environment:
      POSTGRES_DB: contract_hub
      POSTGRES_USER: contract_hub
      POSTGRES_PASSWORD: contract_hub_dev
    volumes:
      - contract_hub_pg_data:/var/lib/postgresql/data

volumes:
  contract_hub_pg_data:
```

本地环境变量：

```bash
DATABASE_URL="postgresql://contract_hub:contract_hub_dev@localhost:5432/contract_hub?schema=public"
```

使用原则：

```text
任务、项目、绑定、接口目录、字段、变更、ack、通知事件进入 PostgreSQL。
OpenAPI 原文、context.md、mock.json 可以先存 PostgreSQL JSONB，也可以后续迁移到对象存储。
```

### 2.3 Redis 准备

Redis 第一阶段不是强依赖，但建议 P0 就准备好。

用途：

```text
通知发送队列
后续同步任务队列
防重复通知
短期缓存接口目录查询结果
```

建议本地服务：

```yaml
services:
  redis:
    image: redis:8
    container_name: contract-hub-redis
    ports:
      - "6379:6379"
    command: ["redis-server", "--appendonly", "yes"]
    volumes:
      - contract_hub_redis_data:/data

volumes:
  contract_hub_redis_data:
```

本地环境变量：

```bash
REDIS_URL="redis://localhost:6379/0"
```

使用原则：

```text
P1 可以只接入配置，不强行引入队列。
P5 再正式用于通知队列和重试。
```

### 2.4 钉钉准备

第一版优先群机器人 Webhook。

环境变量：

```bash
DINGTALK_WEBHOOK="https://oapi.dingtalk.com/robot/send?access_token=..."
```

建议安全策略：

```text
本地开发可不配置，通知事件 sendStatus = skipped。
试点环境配置测试群机器人。
不要把 webhook 写入 Git。
后续如果启用签名，再增加 DINGTALK_SECRET。
```

### 2.5 默认数据策略

从 P1 开始改成：

```text
npm run dev：默认空数据启动
pnpm seed:demo：仅手动导入演示数据
pnpm data:reset：清空本地开发数据
```

验收标准：

```text
全新数据库启动后，项目数、任务数、接口数、变更数全部为 0。
用户执行 seed:demo 后才出现演示数据。
```

## 3. P0：环境与基础设施准备

目标：把当前 PoC 的 JSON 文件存储切换到 PostgreSQL，并准备 Redis 服务，为后续多人试用打基础。P0 完成后，Hub 默认空数据启动，核心业务状态都持久化在 PostgreSQL。

### Task P0-1：补齐 Docker Compose 基础设施

**Files:**

- Modify: `docker/docker-compose.yml`
- Create: `.env.example`
- Modify: `README.md`
- Modify: `docs/technical/README.md`

- [ ] Step 1: 在 `docker/docker-compose.yml` 增加 PostgreSQL 和 Redis 服务。
- [ ] Step 2: 在 `.env.example` 写入 `DATABASE_URL`、`REDIS_URL`、`DINGTALK_WEBHOOK` 示例。
- [ ] Step 3: 在 README 增加 `docker compose up -d` 启动说明。
- [ ] Step 4: 执行 `docker compose up -d`。
- [ ] Step 5: 执行 `docker compose ps`，确认 `postgres` 和 `redis` 为 running。
- [ ] Step 6: 提交：`chore: add local infra services`。

验收：

```bash
docker compose ps
```

预期：

```text
contract-hub-postgres running
contract-hub-redis running
```

### Task P0-2：引入 Prisma 和数据库迁移

**Files:**

- Create: `apps/server/prisma/schema.prisma`
- Modify: `apps/server/package.json`
- Create: `apps/server/src/modules/database/prisma.service.ts`
- Create: `apps/server/src/modules/database/database.module.ts`

- [ ] Step 1: 安装 Prisma 相关依赖。

```bash
pnpm --filter @dev-contract-hub/server add @prisma/client
pnpm --filter @dev-contract-hub/server add -D prisma
```

- [ ] Step 2: 创建 Prisma schema，覆盖 `code_project`、`project_module`、`dev_task`、`task_project_binding`、`contract_snapshot`、`api_endpoint`、`api_schema_field`、`contract_change`、`task_status_history`、`endpoint_status_history`、`consumption_ack`、`notification_event`。
- [ ] Step 3: 执行首次迁移。

```bash
pnpm --filter @dev-contract-hub/server prisma migrate dev --name init_contract_hub
```

- [ ] Step 4: 创建 `PrismaService` 和 `DatabaseModule`。
- [ ] Step 5: 执行 `pnpm verify`。
- [ ] Step 6: 提交：`feat: add postgres persistence foundation`。

验收：

```bash
pnpm --filter @dev-contract-hub/server prisma studio
```

预期：

```text
可以看到核心表结构。
```

### Task P0-3：Repository 从 JSON 文件切换到数据库

**Files:**

- Modify: `apps/server/src/modules/hub.repository.ts`
- Modify: `apps/server/src/modules/hub.service.ts`
- Modify: `apps/server/src/modules/hub.service.test.ts`
- Create: `apps/server/src/modules/hub.repository.test.ts`

- [ ] Step 1: 保留 Repository 接口边界，不让 Controller 直接依赖 Prisma。
- [ ] Step 2: 将项目、任务、绑定、接口、变更、ack、通知读写切到 Prisma。
- [ ] Step 3: 服务层测试改为使用测试数据库或临时 schema。
- [ ] Step 4: 删除默认依赖 `apps/server/data/hub-state.json` 的路径。
- [ ] Step 5: 执行 `pnpm verify`。
- [ ] Step 6: 提交：`feat: persist hub state in postgres`。

验收：

```bash
rm -rf apps/server/data
npm run dev
curl http://localhost:3301/api/dashboard
```

预期：

```json
{
  "projectCount": 0,
  "taskCount": 0,
  "endpointCount": 0,
  "changeCount": 0,
  "pendingConsumptionCount": 0
}
```

## 4. P1：v0.1.1 可用性修正

目标：修掉 PoC 后最影响理解的产品问题，让团队能正常试用。

### Task P1-1：默认空数据和数据管理命令

**Files:**

- Modify: `apps/server/src/seed-demo.ts`
- Create: `apps/server/src/reset-data.ts`
- Modify: `apps/server/package.json`
- Modify: `package.json`
- Modify: `README.md`

- [ ] Step 1: `npm run dev` 不自动 seed。
- [ ] Step 2: `pnpm seed:demo` 只作为手动演示命令。
- [ ] Step 3: 新增 `pnpm data:reset`，清空开发库或本地数据。
- [ ] Step 4: README 明确“默认数据为 0”。
- [ ] Step 5: 执行 `pnpm data:reset && npm run dev`。
- [ ] Step 6: 提交：`fix: start hub with empty data by default`。

验收：

```bash
curl http://localhost:3301/api/dashboard
```

预期：

```text
所有统计为 0。
```

### Task P1-2：拆分接口状态和消费状态

**Files:**

- Modify: `packages/shared/src/index.ts`
- Modify: `apps/server/src/modules/hub.service.ts`
- Modify: `apps/web/src/App.vue`
- Modify: `apps/web/src/store.ts`
- Modify: `docs/product/12-status-and-local-files.md`

- [ ] Step 1: 保留 `EndpointSyncStatus` 表示协议状态。
- [ ] Step 2: 增加接口维度的消费摘要字段，例如 `pendingChangeCount`、`consumptionState`。
- [ ] Step 3: ack 后不强行把接口协议状态改回 `debuggable`。
- [ ] Step 4: Web 接口目录增加两列：`协议状态`、`消费状态`。
- [ ] Step 5: 执行后端同步、前端 pull、ack 流程。
- [ ] Step 6: 提交：`feat: separate endpoint sync and consumption status`。

验收：

```text
ack 后接口可以仍显示“已变更”，但消费状态必须显示“已消费”，待消费变更为 0。
```

### Task P1-3：任务详情页

**Files:**

- Create: `apps/web/src/views/task/TaskDetail.vue`
- Create: `apps/web/src/router.ts`
- Modify: `apps/web/src/App.vue`
- Modify: `apps/web/src/api.ts`
- Modify: `apps/server/src/modules/hub.controller.ts`
- Modify: `apps/server/src/modules/hub.service.ts`

- [ ] Step 1: 增加 `GET /api/tasks/:taskKey/detail`。
- [ ] Step 2: 返回任务、绑定项目、接口列表、字段变更、ack 记录、通知事件。
- [ ] Step 3: Web 增加任务详情页。
- [ ] Step 4: 从任务列表可进入详情页。
- [ ] Step 5: 执行 `pnpm verify`。
- [ ] Step 6: 提交：`feat: add task detail view`。

验收：

```text
开发者能在一个页面确认：当前任务绑定了哪些项目、后端同步了哪些接口、前端是否 ack。
```

### Task P1-4：任务状态历史和接口状态历史

**Files:**

- Modify: `apps/server/prisma/schema.prisma`
- Modify: `apps/server/src/modules/hub.service.ts`
- Modify: `apps/web/src/views/task/TaskDetail.vue`
- Modify: `docs/product/diagrams/03-status-change-flow.md`

- [ ] Step 1: 增加 `task_status_history`。
- [ ] Step 2: 增加 `endpoint_status_history`。
- [ ] Step 3: 每次状态变化写历史。
- [ ] Step 4: 任务详情页展示状态时间线。
- [ ] Step 5: 执行 `pnpm verify`。
- [ ] Step 6: 提交：`feat: record status history`。

验收：

```text
能看到任务从“待绑定 -> 开发中 -> 可联调 -> 消费中 -> 已消费”的历史。
```

## 5. P2：v0.2 本地 AI/Skill 增强

目标：让 AI 工具使用 Hub 时有更明确的确认流程，减少误改。

### Task P2-1：增强 task helper skill

**Files:**

- Modify: `packages/skills/contracthub-task-helper/SKILL.md`
- Modify: `packages/cli/src/index.ts`
- Modify: `packages/cli/src/local-files.ts`
- Modify: `docs/product/08-cli-mcp-ai-collaboration.md`

- [ ] Step 1: CLI 增加 `task:list`，列出当前项目可绑定任务。
- [ ] Step 2: CLI 增加 `task:current`，显示当前分支绑定。
- [ ] Step 3: Skill 明确要求 AI 先展示任务、分支、项目 key，再让用户确认。
- [ ] Step 4: 执行 CLI 单测。
- [ ] Step 5: 提交：`feat: improve task binding skill flow`。

验收：

```text
AI 不直接猜任务 ID；必须展示当前项目、当前分支、目标任务后再绑定。
```

### Task P2-2：前端消费计划文件

**Files:**

- Modify: `packages/skills/contracthub-frontend-consume/SKILL.md`
- Modify: `packages/cli/src/index.ts`
- Create: `packages/cli/src/change-plan.ts`
- Modify: `docs/product/12-status-and-local-files.md`

- [ ] Step 1: CLI `pull` 后生成 `frontend-change-plan.md`。
- [ ] Step 2: 计划文件包含建议修改文件、字段变化、风险、是否需要 ack。
- [ ] Step 3: Skill 要求 AI 先写计划，再改代码。
- [ ] Step 4: ack 前检查 `frontend-change-plan.md` 是否存在。
- [ ] Step 5: 提交：`feat: generate frontend change plan`。

验收：

```text
前端项目 pull 后，本地存在 .contracthub/tasks/{taskId}/frontend-change-plan.md。
AI 修改代码前会先说明修改范围。
```

### Task P2-3：后端同步确认文件

**Files:**

- Modify: `packages/skills/contracthub-backend-sync/SKILL.md`
- Modify: `packages/cli/src/index.ts`
- Create: `packages/cli/src/backend-summary.ts`

- [ ] Step 1: 后端 sync 前生成 `backend-contract-summary.md`。
- [ ] Step 2: 摘要列出 Controller、DTO、VO、Enum 来源。
- [ ] Step 3: Skill 要求后端 AI 不直接同步，先展示摘要。
- [ ] Step 4: 提交：`feat: add backend contract summary`。

验收：

```text
后端 AI 同步前，开发者能看到将同步哪些接口和字段。
```

## 6. P3：v0.3 后端协议提取增强

目标：减少手写 payload，提高后端字段协议准确度。

### Task P3-1：Java DTO/VO/Enum 静态扫描

**Files:**

- Create: `packages/cli/src/java-summary.ts`
- Create: `packages/cli/src/java-summary.test.ts`
- Modify: `packages/cli/src/index.ts`
- Modify: `packages/skills/contracthub-backend-sync/templates/sync-payload.schema.json`
- Modify: `packages/skills/contracthub-backend-sync/SKILL.md`

- [ ] Step 1: CLI 增加 `summary:java`。
- [ ] Step 2: 扫描指定目录下 Controller、DTO、VO、Enum。
- [ ] Step 3: 输出 `java-summary.json`，包含类名、字段名、Java 类型、注释、Swagger 注解、枚举值。
- [ ] Step 4: 静态扫描只产出事实摘要，不让 AI 在这一层做推断。
- [ ] Step 5: 增加测试 fixture，覆盖 Spring Boot Controller、DTO、VO、Enum。
- [ ] Step 6: 提交：`feat: generate java dto summary`。

验收：

```bash
contracthub summary:java --src src/main/java --out .contracthub/tasks/DT-DEMO-001/java-summary.json
```

预期：

```text
生成包含 Controller、DTO、VO、Enum 的结构化事实摘要。
```

### Task P3-2：AI 综合后端协议摘要

**Files:**

- Create: `packages/cli/src/backend-contract-synthesis.ts`
- Create: `packages/cli/src/backend-contract-synthesis.test.ts`
- Modify: `packages/cli/src/index.ts`
- Modify: `packages/skills/contracthub-backend-sync/SKILL.md`

- [ ] Step 1: CLI 增加 `summary:synthesize`，输入 `java-summary.json` 和可选 OpenAPI 文件。
- [ ] Step 2: 生成 `backend-contract-summary.md`，要求列出事实来源和 AI 推断内容。
- [ ] Step 3: 生成 `sync-payload.json`，其中 `source.codeSummaryGeneratedBy` 标记为 `cli-static-scan-with-ai-review`。
- [ ] Step 4: Skill 要求 AI 先展示综合摘要，由用户确认后再执行 `contracthub sync`。
- [ ] Step 5: 提交：`feat: synthesize backend contract summary`。

验收：

```bash
contracthub summary:synthesize \
  --java-summary .contracthub/tasks/DT-DEMO-001/java-summary.json \
  --out .contracthub/tasks/DT-DEMO-001/sync-payload.json
```

预期：

```text
生成可审阅的 backend-contract-summary.md 和可同步的 sync-payload.json。
```

### Task P3-3：OpenAPI 文件解析与合并增强

**Files:**

- Modify: `packages/cli/src/openapi.ts`
- Create: `packages/cli/src/openapi.test.ts`
- Modify: `packages/cli/src/backend-contract-synthesis.ts`

- [ ] Step 1: 支持从 springdoc OpenAPI 解析 path、method、request query、request body、response schema。
- [ ] Step 2: 支持 schema `$ref` 展开。
- [ ] Step 3: 支持 enum 值读取。
- [ ] Step 4: 合并规则为：Java 静态扫描事实优先，OpenAPI 补充路径、方法、schema 关系，AI 只补充解释和缺失说明。
- [ ] Step 5: 提交：`feat: merge openapi and java summary`。

验收：

```bash
contracthub summary:synthesize \
  --java-summary .contracthub/tasks/DT-DEMO-001/java-summary.json \
  --openapi ./openapi.json \
  --out .contracthub/tasks/DT-DEMO-001/sync-payload.json
```

预期：

```text
Hub 接口目录能看到字段名、类型、枚举、描述，并能追溯字段来源。
```

## 7. P4：v0.4 接口资产与变更中心

目标：让 Hub 不只是任务联调工具，也能作为项目接口资产中心使用。

### Task P4-1：全量接口目录搜索

**Files:**

- Modify: `apps/server/src/modules/hub.controller.ts`
- Modify: `apps/server/src/modules/hub.service.ts`
- Modify: `apps/web/src/App.vue`
- Create: `apps/web/src/views/catalog/EndpointCatalog.vue`

- [ ] Step 1: API 支持按项目、分支、接口路径、字段名搜索。
- [ ] Step 2: Web 增加接口目录页面。
- [ ] Step 3: 支持不属于任务的接口同步记录。
- [ ] Step 4: 提交：`feat: add endpoint catalog search`。

验收：

```text
开发者能通过接口路径搜索跨任务接口。
```

### Task P4-2：历史快照对比

**Files:**

- Modify: `apps/server/src/modules/hub.controller.ts`
- Modify: `apps/server/src/modules/hub.service.ts`
- Create: `apps/web/src/views/catalog/SnapshotCompare.vue`

- [ ] Step 1: API 支持查询接口历史快照。
- [ ] Step 2: API 支持比较两个 snapshot。
- [ ] Step 3: Web 展示字段新增、删除、类型变化、枚举变化。
- [ ] Step 4: 提交：`feat: add contract snapshot compare`。

验收：

```text
同一接口两次同步后，能查看字段差异。
```

## 8. P5：v0.5 通知与团队试点

目标：把工具放进真实团队流程，收集反馈。

### Task P5-1：钉钉通知配置

**Files:**

- Modify: `apps/server/prisma/schema.prisma`
- Modify: `apps/server/src/modules/hub.service.ts`
- Create: `apps/server/src/modules/notification.service.ts`
- Create: `apps/web/src/views/settings/NotificationSettings.vue`

- [ ] Step 1: 增加 `notification_config` 表。
- [ ] Step 2: 支持项目级/任务级 webhook。
- [ ] Step 3: 发送通知写入 `notification_event`。
- [ ] Step 4: 失败通知支持重试记录。
- [ ] Step 5: 提交：`feat: configure dingtalk notification`。

验收：

```text
后端接口变更后，钉钉测试群收到任务、接口、字段变更摘要。
```

### Task P5-2：真实项目试点

**Files:**

- Create: `docs/product/15-pilot-checklist.md`
- Create: `docs/product/16-feedback-log-template.md`
- Modify: `README.md`

- [ ] Step 1: 选择一个后端服务和一个 Vue 前端页面。
- [ ] Step 2: 创建真实联调任务。
- [ ] Step 3: 后端同步真实接口。
- [ ] Step 4: 前端用 AI 消费上下文。
- [ ] Step 5: 记录问题：状态、字段准确度、AI 修改范围、通知有效性。
- [ ] Step 6: 提交：`docs: add pilot checklist`。

验收：

```text
至少完成一个真实业务接口从后端变更到前端 ack 的试点记录。
```

## 9. 阶段验收标准

### v0.1.1 验收

```text
默认空数据启动
接口状态和消费状态分开展示
任务详情页可查看完整上下文
ack 后待消费数为 0
状态历史可追溯
```

### v0.2 验收

```text
AI 绑定任务前必须确认任务和分支
前端 pull 后生成 change plan
前端 ack 前有明确修改依据
后端 sync 前有 contract summary
```

### v0.3 验收

```text
Spring Boot OpenAPI 能解析字段
Java DTO/VO/Enum 能生成摘要
OpenAPI 和 Java 摘要能合并为 sync payload
字段描述和枚举准确度明显高于原始 Swagger
```

### v0.4 验收

```text
能跨任务搜索接口
能按字段名搜索接口
能查看接口历史快照
能对比两次同步的字段差异
```

### v0.5 验收

```text
钉钉通知可配置
真实项目完成试点
有反馈记录
能判断是否进入更大范围团队试用
```

## 10. 风险与取舍

### 风险 1：状态过多导致用户看不懂

处理：

```text
页面主展示只保留关键状态。
详情页展示完整历史。
用“协议状态”和“消费状态”两个词固定语义。
```

### 风险 2：AI 自动操作不确定

处理：

```text
Skill 强制先确认任务、分支、项目。
前端修改前生成 change plan。
ack 必须由开发者确认后执行。
```

### 风险 3：Swagger / OpenAPI 描述不准

处理：

```text
OpenAPI 只作为基础来源。
本地 AI 或 CLI 读取 DTO/VO/Enum 生成补充摘要。
Hub 保存来源标记，区分 openapi、codeSummary、manual。
```

### 风险 4：过早做复杂权限

处理：

```text
P1-P3 不做复杂权限。
只保留任务创建人、绑定项目、通知对象。
团队试点后再判断是否需要登录和角色权限。
```

### 风险 5：本地 JSON 和数据库迁移成本

处理：

```text
P0 优先完成 PostgreSQL。
后续功能基于 Prisma repository 开发。
不继续扩大 JSON file repository。
```

## 11. 建议执行顺序

第一轮只做 P0 + P1：

```text
P0-1 Docker Compose
P0-2 Prisma schema
P0-3 Repository PostgreSQL
P1-1 默认空数据
P1-2 状态拆分
P1-3 任务详情
P1-4 状态历史
```

完成后再审一次产品体验。

P0 + P1 的详细执行步骤以以下文件为准：

```text
docs/superpowers/plans/2026-06-24-contract-hub-p0-p1-implementation.md
```

如果 P0 + P1 审核通过，再进入 P2：

```text
P2-1 task helper skill
P2-2 frontend change plan
P2-3 backend contract summary
```

P3 之后再开始接真实 Spring Boot 项目。

## 12. 执行前确认清单

以下内容已确认，后续执行时不再反复讨论：

```text
P0：立即切 PostgreSQL。
Redis：P0 只准备 Docker 服务和 REDIS_URL，P5 再正式使用。
P1：任务详情页、状态拆分、默认空数据作为优先项。
Skill：串联本地文件、CLI、Hub、AI 修改计划和人工 ack。
后端协议提取：先 CLI 静态扫描，再 AI 综合，最后合并 OpenAPI。
```

开始开发前需要确认：

```text
1. 本地 Docker 可以正常启动 PostgreSQL 和 Redis。
2. DATABASE_URL 使用 .env 或 shell 环境变量提供。
3. 当前开发分支用于 P0/P1，不与测试项目 test-hub 混在一起。
4. 每完成一个 Task 运行 pnpm verify。
5. 每完成一个阶段用 test-hub 跑一次后端 sync -> 前端 pull -> ack 验证。
```
