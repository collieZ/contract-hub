# 11 待确认问题

## 产品命名

是否继续使用 `Dev Contract Hub` / `联调协议中心`，还是换成更贴近团队习惯的名称。（Contract Hub叫这个名字）

## 任务 ID 规则

需要确认任务 ID 是平台自动生成，还是允许完全自定义。（平台生成）

候选：

```text
DT-1024
JD-20260618-001
vehicle-list-contract
```

## CLI 是否完全无身份

当前倾向：

```text
CLI / MCP 不登录
任务创建人作为默认责任人
本地操作不做细粒度用户归属
```

后续如果需要更细审计，再引入 token。（目前不做身份处理）

## project.json 是否提交

建议：

```text
.contracthub/project.json 可提交
.contracthub/task.json 不提交
.contracthub/tasks/{taskId}/ 过程文件默认不提交
```

需要确认团队是否接受在代码项目中保留 `.contracthub` 目录。

## 后端代码摘要方式

需要确认第一版 DTO / VO / Enum 摘要由谁生成：

- CLI 自带简单扫描。
- AI skill 生成 payload。
- Maven 插件后续补充。

当前建议第一版先支持 AI skill / CLI payload，不做复杂 Java 解析器。

## 同步触发点优先级

当前建议：

```text
第一版：主动 sync + AI 辅助 sync
第二版：CI sync
后续：Git Hook 可选
```

需要确认团队是否希望第一版就接入 CI。

## 钉钉通知方式

当前建议第一版先支持钉钉群机器人 Webhook。

待确认：

- 每个联调任务是否都配置独立群机器人。
- 是否按代码项目配置默认机器人。
- 是否需要第一版支持个人定向通知。
- 通知频率是否只覆盖可调试、已变更、ack、失败等关键事件。
