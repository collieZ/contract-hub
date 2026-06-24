# 16 本地 AI Skill 集成设计

## 目标

本地代码项目需要一套配套 Skill，把 AI 工具、CLI、本地 `.contracthub` 文件和 Hub 平台串起来。

Skill 的定位：

```text
让 AI 按确定流程工作
让 AI 知道该读哪些本地文件
让 AI 知道该调用哪些 CLI 命令
让 AI 不要猜任务归属
让 AI 生成 Hub 可消费的结构化摘要
```

Skill 不负责：

- 替代 Hub 平台判断任务状态。
- 静默切换任务。
- 自动确认 ack。
- 自动完成任务。
- 直接绕过 CLI 调平台接口。

## 三类 Skill

第一版建议提供三类 Skill。

```text
contracthub-task-helper
contracthub-backend-sync
contracthub-frontend-consume
```

## contracthub-task-helper

适用场景：

- 项目接入。
- 任务绑定。
- 任务切换。
- 查看当前任务。
- 本地归档。

AI 执行原则：

```text
先读 .contracthub/project.json
再读 .contracthub/task.json
涉及绑定和切换任务时必须展示 taskId
不得自行猜测 taskId
不得静默覆盖已有任务绑定
```

推荐流程：

```text
1. 检查当前目录是否存在 .contracthub/project.json
2. 如果不存在，引导执行 contracthub project init
3. 检查当前分支是否已绑定任务
4. 如果未绑定，引导执行 contracthub task bind
5. 输出当前 projectKey、branch、taskId
```

## contracthub-backend-sync

适用场景：

- 后端开发完成接口。
- 后端希望同步 draft 或 debuggable 快照。
- 后端希望补充 DTO/VO/Enum 信息。

输入：

```text
.contracthub/project.json
.contracthub/task.json
OpenAPI 地址或文件
Java Controller / DTO / VO / Enum 代码
```

输出：

```text
.contracthub/tasks/{taskId}/sync-payload.json
.contracthub/tasks/{taskId}/sync-summary.md
```

AI 工作步骤：

```text
1. 确认当前任务绑定
2. 读取后端项目结构
3. 获取 OpenAPI
4. 扫描或总结 Controller / DTO / VO / Enum
5. 生成 sync-payload.json
6. 调用 contracthub sync --payload sync-payload.json
7. 根据后端意图选择 --status draft 或 --status debuggable
8. 输出同步摘要
```

payload 示例：

```json
{
  "taskId": "DT-1024",
  "projectKey": "api-manager",
  "branch": "feature/vehicle-list",
  "source": {
    "openapi": "./target/openapi.json",
    "codeSummaryGeneratedBy": "contracthub-backend-sync"
  },
  "controllers": [],
  "schemas": [],
  "enums": []
}
```

安全规则：

```text
默认 sync 状态是 draft
只有用户明确表达“可以联调”时才使用 debuggable
如果无法确认任务 ID，停止并提示用户绑定任务
```

## contracthub-frontend-consume

适用场景：

- 前端收到接口可调试通知。
- 前端要拉取当前任务上下文。
- 前端希望 AI 根据字段变化修改代码。

输入：

```text
.contracthub/project.json
.contracthub/task.json
.contracthub/tasks/{taskId}/context.md
.contracthub/tasks/{taskId}/contract-diff.json
前端 api / types / views / mock 目录
```

AI 工作步骤：

```text
1. 确认当前任务绑定
2. 调用 contracthub pull
3. 读取 .contracthub/tasks/{taskId}/context.md
4. 读取允许修改范围
5. 生成修改计划
6. 修改前端 api / types / views / mock
7. 运行类型检查或项目约定检查
8. 输出修改摘要
9. 提醒用户检查后再执行 contracthub ack
```

安全规则：

```text
不得修改 context 中禁止修改的目录
不得处理其他 taskId 的 diff
不得自动执行 ack，除非用户明确要求
发现后端状态不是 debuggable 或 changed 时，需要提示当前接口可能仍在开发中
```

## Skill 与 CLI 的关系

```mermaid
flowchart LR
  User["开发者"] --> AI["AI 工具"]
  AI --> Skill["ContractHub Skill"]
  Skill --> Local["读取 .contracthub"]
  Skill --> CLI["调用 contracthub CLI"]
  CLI --> Hub["Contract Hub API"]
  Hub --> CLI
  CLI --> Files["写入任务上下文文件"]
  Skill --> Code["读取/修改本地代码"]
```

## Skill 与 MCP 的关系

第一版优先 Skill + CLI。

第二阶段再补 MCP：

```text
Skill：定义 AI 应该怎么工作
CLI：负责本地文件和命令交互
MCP：让 AI 直接查询 Hub 数据
Hub：保存事实和状态
```

即使后续有 MCP，Skill 仍然有价值，因为 Skill 可以定义团队工作流和安全边界。

## Skill 文件组织

建议放在 monorepo：

```text
packages/skills/
  contracthub-task-helper/
    SKILL.md
  contracthub-backend-sync/
    SKILL.md
    templates/sync-payload.schema.json
  contracthub-frontend-consume/
    SKILL.md
    templates/frontend-change-plan.md
  shared-prompts/
```

## 本地项目接入 Skill 的方式

第一版可以提供两种方式：

```text
方式一：团队把 Skill 安装到 AI 工具的 skills 目录
方式二：CLI 在项目 .contracthub/skills 下生成本项目专用提示文件
```

项目本地生成：

```text
.contracthub/
  skills/
    backend-sync.md
    frontend-consume.md
    task-helper.md
```

这样即使某些 AI 工具不支持正式 Skill，也可以读取本地 Markdown 作为上下文。

## 第一版验收标准

后端场景：

```text
用户说：帮我同步当前任务接口
AI 能检查任务绑定
AI 能生成 sync-payload
AI 能调用 contracthub sync
Hub 能生成接口快照
```

前端场景：

```text
用户说：帮我消费当前任务接口变化
AI 能调用 contracthub pull
AI 能读取 context.md
AI 只修改允许范围
AI 能输出修改摘要
用户检查后 ack
```

