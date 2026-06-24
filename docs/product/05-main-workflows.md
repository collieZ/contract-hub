# 05 主流程设计

## 流程一：代码项目一次性接入

### 平台端

项目维护者在平台创建代码项目：

```text
项目名称：cloudbase-platform
项目类型：frontend
Git 地址：git.xxx.com/cloudbase-platform.git
默认目录：
- src/api
- src/types
- src/views
```

后端代码项目示例：

```text
项目名称：api-manager
项目类型：backend
Git 地址：git.xxx.com/api-manager.git
项目结构：Maven 多模块
默认接口来源：OpenAPI + DTO/VO 扫描摘要
```

### 本地端

开发者在项目根目录执行：

```bash
contracthub project init
```

脚本识别 Git remote、项目名、分支、pom.xml 或 package.json，并绑定到平台代码项目。

生成：

```text
.contracthub/project.json
```

该文件可以提交到代码仓库，作为团队统一工具配置。

## 流程二：创建联调任务

任务创建人在平台创建任务：

```text
任务 ID：DT-1024
任务名称：车辆列表查询字段联调
任务状态：待绑定
关联代码项目：
- api-manager
- cloudbase-platform
说明：车辆列表查询、表格字段、状态枚举联调
```

第一版中，任务创建人就是该任务的默认责任人。CLI / MCP 不做登录，也不做细粒度用户追踪。

## 流程三：后端绑定任务并同步

后端开发在本地分支执行：

```bash
contracthub task bind
```

选择任务：

```text
当前项目：api-manager
当前分支：feature/vehicle-list

请选择联调任务：
1. DT-1024 车辆列表查询字段联调
2. 手动输入任务 ID
```

生成：

```text
.contracthub/task.json
```

后续执行：

```bash
contracthub sync
```

同步内容：

- 当前项目。
- 当前分支。
- 当前任务。
- OpenAPI 信息。
- DTO / VO / Enum 摘要。
- 本地 AI 工具补充的结构化字段信息。

平台生成接口快照和字段级变更。

后端同步时需要同时维护接口同步状态：

```text
开发中：接口协议仍可能调整，前端可以提前查看但不建议正式联调
可调试：后端认为当前快照可供前端联调
已变更：相对上一轮可调试快照发生变化，前端需要重新拉取
已废弃：接口不再建议使用
```

CLI 可以允许后端显式指定状态：

```bash
contracthub sync --status draft
contracthub sync --status debuggable
```

如果不指定，默认进入 `draft`。当后端认为可以联调时，再执行 `contracthub sync --status debuggable` 或在平台页面中切换状态。

## 流程四：前端绑定任务并拉取上下文

前端开发在本地分支执行：

```bash
contracthub task bind
contracthub pull
```

平台根据同一个任务返回：

- 接口变更。
- 字段 diff。
- Mock 数据。
- AI 修改上下文。
- 前端建议修改范围。

本地生成：

```text
.contracthub/tasks/DT-1024/context.md
.contracthub/tasks/DT-1024/contract-diff.json
.contracthub/tasks/DT-1024/openapi-fragment.json
.contracthub/tasks/DT-1024/mock.json
```

## 流程五：AI 修改前端代码

开发者把 `.contracthub/tasks/DT-1024/context.md` 交给 Codex、Claude Code 或 Cursor。

AI 需要遵守：

- 只处理当前任务。
- 只修改上下文中允许的目录。
- 不根据猜测扩大接口范围。
- 修改完成后输出变更摘要。

## 流程六：前端消费确认

前端开发检查代码后执行：

```bash
contracthub ack
```

第一版 ack 可以只记录到任务，不细分到具体本地用户。

ack 后状态处理：

- 当前前端项目对应的消费状态变为 `已消费`。
- 如果任务下所有关联前端项目都已 ack，任务可以从 `可联调` 自动建议切换为 `已消费`。
- 是否进入 `已完成` 仍由任务创建人或页面操作确认。
- 本地 `.contracthub/tasks/DT-1024` 不自动删除，避免 AI 修改后缺少追溯材料。

本地文件建议保留为任务工作区。用户可以手动执行：

```bash
contracthub task archive DT-1024
```

归档后本地移动到：

```text
.contracthub/archive/DT-1024/
```

详细规则见 [12 状态与本地文件生命周期](12-status-and-local-files.md)。
