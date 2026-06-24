# 主要数据流转图

## 总览

```mermaid
flowchart LR
  A["后端代码项目<br/>Spring Boot / Spring Cloud"] --> B["本地 CLI / AI Skill<br/>contracthub sync"]
  B --> C["接口信息采集<br/>OpenAPI + DTO/VO/Enum 摘要"]
  C --> D["Contract Hub API"]
  D --> E["接口快照<br/>Contract Snapshot"]
  E --> F["字段级 Diff<br/>Contract Change"]
  F --> G["联调任务<br/>Dev Task"]
  G --> H["钉钉通知<br/>前端绑定人员"]
  G --> I["前端 CLI / AI Skill<br/>contracthub pull"]
  I --> J["本地 .contracthub/tasks/{taskId}"]
  J --> K["AI 工具<br/>Codex / Claude Code / Cursor"]
  K --> L["前端代码修改<br/>api / types / views / mock"]
  L --> M["前端 ack<br/>contracthub ack"]
  M --> D
```

## 关键说明

- 后端同步不是直接通知前端代码，而是先形成接口快照和字段变更。
- 前端只按绑定任务拉取上下文，避免误消费其他任务的接口变化。
- AI 工具读取本地 `.contracthub/tasks/{taskId}`，不直接猜测任务范围。
- ack 回写到平台后，只代表前端已消费当前变化，不代表任务已完成。

## 平台内数据关系

```mermaid
flowchart TB
  P["代码项目<br/>Code Project"] --> M["模块<br/>Module"]
  P --> T["联调任务<br/>Dev Task"]
  T --> S["接口快照<br/>Contract Snapshot"]
  S --> E["接口目录<br/>API Endpoint"]
  S --> F["字段结构<br/>Schema Field"]
  S --> C["字段变更<br/>Contract Change"]
  T --> A["消费确认<br/>Consumption Ack"]
  T --> N["通知事件<br/>Notification Event"]
  T --> X["AI 上下文包<br/>AI Context Package"]
```

