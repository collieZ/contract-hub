# 技术文档目录

- [09 数据模型草案](09-data-model-draft.md)
- [13 技术选型建议](13-technology-selection.md)
- [14 第一版技术架构设计](14-technical-architecture-design.md)
- [15 Monorepo 工程结构设计](15-monorepo-structure.md)
- [16 本地 AI Skill 集成设计](16-local-ai-skill-integration.md)

技术文档目前服务第一版 MVP，重点说明前端、后端、数据库、CLI、MCP、通知、部署和测试的建议组合。

## P0 本地基础设施

P0 阶段开始，Hub 从文件存储 PoC 迁移到 PostgreSQL 持久化。Redis 只在 P0 准备本地 Docker 服务和 `REDIS_URL`，不在 P1 强依赖；通知队列和重试能力放到 P5 接入。

启动命令：

```bash
cp .env.example .env
docker compose -f docker/docker-compose.yml up -d
docker compose -f docker/docker-compose.yml ps
```

默认服务：

```text
PostgreSQL：localhost:15432 / contract_hub
Redis：localhost:16379
```

默认宿主机端口使用 `15432` / `16379`，避免和开发机已有的 PostgreSQL / Redis 冲突。需要改端口时调整 `.env` 中的 `POSTGRES_HOST_PORT`、`REDIS_HOST_PORT`，并同步修改连接串。

## 环境变量分层

当前先支持开发、生产两组环境变量模板：

```text
.env.development.example
.env.production.example
```

服务端默认 `NODE_ENV=development`。运行时环境变量加载顺序：

```text
development: .env.development -> .env
production:  .env.production  -> .env
```

加载策略是“不覆盖已存在环境变量”：如果 shell、CI 或部署平台已经设置了 `DATABASE_URL`、`PORT` 等变量，dotenv 文件不会覆盖它。

## P0 Prisma 数据库基础

服务端使用 Prisma 7 连接 PostgreSQL。Prisma 7 的 datasource URL 从 `apps/server/prisma.config.ts` 读取，配置会优先加载根目录 `.env`，没有 `.env` 时使用本地默认开发库：

```text
postgresql://contract_hub:contract_hub_dev@localhost:15432/contract_hub?schema=public
```

常用命令：

```bash
pnpm --filter @dev-contract-hub/server prisma validate
pnpm --filter @dev-contract-hub/server prisma migrate dev --name init_contract_hub
pnpm --filter @dev-contract-hub/server prisma generate
```

Prisma client 生成到 `apps/server/src/generated/prisma`，该目录不提交到 Git。server 包的 lint、typecheck、test、build 脚本会先执行 `prisma generate`，保证 clean clone 后校验命令可以自动生成 client。

## P0 PostgreSQL 仓储

P0-3 后，`HubRepository` 默认读写 PostgreSQL，不再创建或读取 `apps/server/data/hub-state.json`。

当前为了减少 service/controller 改动，仓储仍暴露聚合接口：

```ts
read(): Promise<HubState>
mutate<T>(mutator: (state: HubState) => T | Promise<T>): Promise<T>
```

内部实现会把 PostgreSQL 表数据组装成 `HubState`，让现有 `HubService` 继续按聚合对象处理状态流转；写回时再把聚合状态持久化到 PostgreSQL。这个做法适合 P0 迁移期，后续数据量和查询需求上来后，可以逐步拆成更明确的 repository 方法。
