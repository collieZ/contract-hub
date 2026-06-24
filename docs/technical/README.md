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

默认宿主机端口使用 `15432` / `16379`，避免和开发机已有的 PostgreSQL / Redis 冲突。需要改端口时调整 `.env` 中的 `POSTGRES_HOST_PORT`、`REDIS_HOST_PORT`，并同步修改连接串。
```
