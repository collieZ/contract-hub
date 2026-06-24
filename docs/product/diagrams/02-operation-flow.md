# 操作流程图

## 项目接入流程

```mermaid
sequenceDiagram
  participant Maintainer as 项目维护者
  participant Hub as Contract Hub
  participant Local as 本地代码项目
  participant CLI as contracthub CLI

  Maintainer->>Hub: 创建代码项目
  Hub-->>Maintainer: 返回 projectKey
  Maintainer->>Local: 进入项目根目录
  Local->>CLI: contracthub project init
  CLI->>Local: 识别 Git remote / pom.xml / package.json
  CLI->>Hub: 查询可绑定代码项目
  Hub-->>CLI: 返回项目列表
  CLI->>Local: 写入 .contracthub/project.json
```

## 后端同步流程

```mermaid
sequenceDiagram
  participant BE as 后端开发
  participant CLI as contracthub CLI
  participant Hub as Contract Hub
  participant Ding as 钉钉
  participant FE as 前端绑定人员

  BE->>CLI: contracthub task bind
  CLI->>Hub: 查询 / 绑定任务
  Hub-->>CLI: 返回任务信息
  CLI->>BE: 写入 .contracthub/task.json
  BE->>CLI: contracthub sync --status debuggable
  CLI->>BE: 采集 OpenAPI + DTO/VO/Enum 摘要
  CLI->>Hub: 上传接口快照
  Hub->>Hub: 生成字段 diff 和接口状态
  Hub->>Ding: 发送可调试/已变更通知
  Ding-->>FE: 通知前端拉取上下文
```

## 前端消费流程

```mermaid
sequenceDiagram
  participant FE as 前端开发
  participant CLI as contracthub CLI
  participant Hub as Contract Hub
  participant AI as AI 工具

  FE->>CLI: contracthub task bind
  CLI->>Hub: 绑定同一联调任务
  FE->>CLI: contracthub pull
  CLI->>Hub: 拉取任务上下文
  Hub-->>CLI: 返回 diff / mock / openapi fragment / context
  CLI->>FE: 写入 .contracthub/tasks/{taskId}
  FE->>AI: 让 AI 读取 context.md
  AI->>FE: 修改 api / types / views / mock
  FE->>CLI: contracthub ack
  CLI->>Hub: 回写消费确认
```

