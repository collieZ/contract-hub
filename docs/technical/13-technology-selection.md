# 13 技术选型建议

## 总体原则

技术选型服务于第一版产品目标：流程跑通、接入轻量、业务代码无侵入、便于后续扩展。

当前阶段不追求复杂平台能力，优先选择团队容易维护、生态成熟、和 Vue / Node / TypeScript 体系契合的技术。

版本策略：

```text
优先使用当前 LTS 或稳定主版本
避免使用刚发布且生态尚未稳定的新大版本
所有版本在正式开发前再以 npm registry 和官方 release note 校准一次
```

## 整体架构

建议采用：

```text
Vue3 管理端
  -> Node.js + TypeScript 后端 API
    -> PostgreSQL
    -> 对象存储或本地文件存储
CLI / MCP / AI Skill
  -> 调用后端 API
  -> 在本地项目生成 .contracthub 文件
```

第一版建议按以下工程边界拆分：

```text
apps/web：Vue3 管理端
apps/server：NestJS 后端服务
packages/cli：contracthub CLI
packages/skills：本地 AI Skill 模板和脚本
packages/mcp：MCP Server，第二阶段启用
packages/shared：共享类型、接口 DTO、状态枚举
packages/sdk：Hub API TypeScript SDK
```

如果第一版希望更轻，也可以先不做 monorepo，但从长期看，CLI、API、前端都需要共享任务状态、接口状态、payload 类型，monorepo 会更省维护成本。

## 前端

推荐：

```text
Vue3 + TypeScript + Vite
```

建议版本：

```text
Vue：3.x 稳定版
Vite：7.x 稳定版
TypeScript：以 Vue/Vite/Nest 生态兼容为准，优先稳定版
Element Plus：2.x 稳定版
Pinia：3.x 稳定版
Vue Router：4.x 稳定版
```

原因：

- 符合当前团队 Vue 技术背景。
- Vite 开发体验好，适合快速构建内部平台。
- TypeScript 有助于维护状态、接口、表格、表单等复杂管理页面。

UI 组件库建议二选一：

```text
Element Plus 
Naive UI
```

如果团队现有 Vue3 项目中 Element Plus 使用更多，优先 Element Plus。

前端状态管理：

```text
Pinia
```

路由：

```text
Vue Router
```

请求层：

```text
Axios 或 Fetch 封装
```

## 后端

推荐：

```text
Node.js + TypeScript + NestJS
```

建议版本：

```text
Node.js：24.x LTS
NestJS：11.x 稳定版
TypeScript：以 NestJS / Prisma / Vite 兼容为准
```

原因：

- 模块化清晰，适合按代码项目、任务、接口目录、变更中心、AI 上下文拆模块。
- TypeScript 前后端统一，类型复用成本低。
- 后续接入 CLI、MCP、Webhook、队列比较自然。
- 适合内部平台长期迭代。

备选：

```text
Fastify + TypeScript
```

Fastify 更轻，但项目模块和业务组织需要自己设计。第一版如果希望产品逻辑清晰，NestJS 更稳。

第一版 NestJS 模块建议：

```text
ProjectModule：代码项目
TaskModule：联调任务
BindingModule：项目/分支/任务绑定
ContractModule：接口快照和字段结构
DiffModule：字段级变化计算
ContextModule：AI 上下文包
AckModule：前端消费确认
NotificationModule：钉钉通知
FileModule：OpenAPI 原文和上下文文件存储
```

后端 API 第一版不需要做复杂权限，接口可以先围绕任务创建人、任务 ID、项目 Key 进行操作。

## 数据库

推荐：

```text
PostgreSQL
```

原因：

- 适合存储任务、项目、接口、状态、变更事件等关系数据。
- JSONB 适合保存 OpenAPI 片段、字段快照、diff payload。
- 后续可支持复杂搜索和历史查询。

### 为什么优先 PostgreSQL，而不是 MySQL

这个产品的数据有明显的“关系数据 + 半结构化文档”混合特征。

关系数据包括：

```text
代码项目
联调任务
任务绑定
接口目录
状态历史
前端 ack
通知事件
```

半结构化数据包括：

```text
OpenAPI 原文
DTO / VO 摘要
字段快照
字段 diff
AI context payload
Mock 示例
```

PostgreSQL 更适合作为第一版主库，主要原因：

1. JSONB 能力更适合保存和查询接口快照

   OpenAPI、字段快照、diff payload 并不是固定表结构。PostgreSQL 的 JSONB 查询、索引和表达式能力更成熟，适合先快速落地，再逐步把高频字段结构化。

2. 关系模型和文档模型可以放在同一个库里

   第一版不希望引入太多基础设施。PostgreSQL 既能可靠存关系表，也能承载 JSONB 半结构化字段，避免同时引入 MySQL + MongoDB 或 MySQL + 搜索引擎。

3. 后续接口搜索和字段搜索扩展空间更好

   第一版可以先用 PostgreSQL 的文本搜索、JSONB 查询、GIN 索引支撑接口路径、字段名、枚举值搜索。后续数据量变大，再接 Meilisearch 或 Elasticsearch。

4. 适合保存历史快照和 diff

   接口快照会不断产生历史版本。PostgreSQL 在事务、索引、JSONB、复杂查询上的综合能力，适合做“接口资产 + 历史变化”的主存储。

MySQL 也可以做第一版，尤其团队 DBA 和运维体系如果更熟悉 MySQL，落地成本会更低。但如果从产品数据形态出发，PostgreSQL 更贴近该平台的长期需求。

### 什么时候可以选择 MySQL

如果出现以下情况，可以改用 MySQL：

```text
团队只有 MySQL 运维经验
内部平台必须统一 MySQL
第一版 JSON 查询很少，只把 OpenAPI 原文当文本存储
不需要复杂字段搜索和 JSONB 索引
```

如果使用 MySQL，建议把大 JSON 只作为原文存储，高频查询字段单独拆表，否则后续字段搜索和 diff 查询会比较难维护。

ORM 推荐：

```text
Prisma
```

或：

```text
TypeORM
```

如果团队更关注类型体验和迁移清晰度，优先 Prisma。如果团队更熟悉 NestJS + TypeORM，也可以使用 TypeORM。

## 文件存储

第一版：

```text
本地文件系统
```

用于保存较大的 OpenAPI 原文、AI context 包、mock 文件等。

当前代码 MVP 还使用 `data/hub-state.json` 保存项目、任务、接口、变更和 ack 状态，目的是让第一版无需准备 PostgreSQL 即可跑通完整流程。正式进入多人试用时，建议把 `HubRepository` 替换为 Prisma + PostgreSQL 实现。

后续：

```text
MinIO / S3 兼容对象存储
```

## 搜索

第一版：

```text
PostgreSQL 模糊搜索 + JSONB 查询
```

后续接口数量增加后：

```text
Meilisearch / Elasticsearch
```

第一版不建议过早引入搜索引擎。

## 队列与异步任务

第一版可以先不用队列，同步处理。

后续如果 OpenAPI diff、代码摘要处理、通知发送变重，可以加入：

```text
Redis + BullMQ
```

## CLI

推荐：

```text
Node.js + TypeScript + Commander
```

CLI 作为本地工具，要尽量减少运行环境要求。建议和服务端统一 Node.js 24.x LTS，但需要避免依赖过新的 Node-only 特性，方便部分开发机短期仍处于 Node 22 LTS 时也能迁移。

原因：

- 和后端同语言，复用类型和 API SDK 更方便。
- 容易通过 npm 包分发。
- 便于 AI 工具调用。

候选命令：

```text
contracthub project init
contracthub task bind
contracthub task switch
contracthub sync
contracthub pull
contracthub ack
contracthub task archive
```

## MCP Server

MCP 放到第二阶段。

推荐：

```text
Node.js + TypeScript
```

以独立包或后端子模块形式提供。第一版先保证 CLI 和本地文件上下文可用。

## 本地 AI Skill

本地 AI Skill 放在第一版就设计，但实现可以先从模板开始。

建议包括：

```text
contracthub-backend-sync
contracthub-frontend-consume
contracthub-task-helper
```

Skill 的职责是约束 AI 工具按确定流程调用 CLI，不直接代替平台判断任务归属。

## 后端接口信息提取

第一版建议采用组合方式：

```text
OpenAPI / Swagger
DTO / VO / Enum 摘要 payload
本地 AI skill 生成补充信息
```

不建议第一版就做复杂 Java AST 解析器。

后续可考虑：

```text
Java Maven 插件
Java Parser
SpringDoc 集成
```

## 通知

第一版可先支持钉钉群机器人 Webhook：

```text
钉钉群机器人 Webhook
```

通知内容：

- 任务进入可联调。
- 接口已变更。
- 前端需要重新消费。
- 同步失败。

后续再扩展：

```text
飞书 / 企业微信
钉钉企业内部应用
个人定向通知
消息按钮交互
```

技术实现建议：

```text
NotificationModule
  -> 根据任务状态和接口状态生成通知事件
  -> 按任务配置找到钉钉 Webhook
  -> 渲染 Markdown 消息
  -> 发送钉钉机器人
  -> 记录 notification_event
```

第一版发送失败可以记录日志和失败状态，不需要复杂重试。后续可用 BullMQ 做异步重试。

## 部署

第一版建议：

```text
Docker Compose
```

包含：

```text
web
server
postgres
```

后续团队使用扩大后，再考虑 Kubernetes。

## 测试

前端：

```text
Vitest
Playwright
```

后端：

```text
Vitest 或 Jest
```

CLI：

```text
Vitest + 临时目录测试
```

## 第一版推荐组合

```text
前端：Vue3 + TypeScript + Vite + Element Plus + Pinia
后端：Node.js 24 LTS + TypeScript + NestJS 11
数据库：PostgreSQL 18
ORM：Prisma
CLI：Node.js + TypeScript + Commander
本地 AI Skill：Markdown Skill 模板 + CLI 调用规范
文件存储：本地文件系统
通知：钉钉群机器人 Webhook
部署：Docker Compose
```

## 版本校准依据

开发前需要再按官方发布信息确认一次版本：

```text
Node.js：选择 Active LTS 或 Maintenance LTS，第一版建议 Node.js 24 LTS
PostgreSQL：选择当前受支持主版本，第一版建议 PostgreSQL 18
npm 生态包：以 npm registry 当前稳定版本和框架兼容说明为准
```

## 暂缓技术

第一版暂缓：

- Kubernetes。
- Elasticsearch。
- 复杂权限系统。
- Java AST 深度解析。
- 完整 MCP Server。
- 工作流引擎。
- 自动代码修改服务。
