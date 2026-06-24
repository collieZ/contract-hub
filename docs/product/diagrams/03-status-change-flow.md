# 状态变更图

## 任务状态流转

```mermaid
stateDiagram-v2
  [*] --> draft: 创建任务
  draft --> binding: 补充代码项目
  binding --> developing: 前后端绑定分支
  developing --> debuggable: 后端同步可调试接口
  debuggable --> consuming: 前端 pull
  consuming --> consumed: 前端 ack
  consumed --> done: 任务创建人确认完成
  done --> archived: 归档

  debuggable --> developing: 后端继续调整
  consumed --> debuggable: 后端再次变更
  done --> debuggable: 返工
```

## 接口同步状态流转

```mermaid
stateDiagram-v2
  [*] --> draft: 默认同步
  draft --> debuggable: 标记可调试
  debuggable --> changed: 后端再次同步且发生 diff
  changed --> debuggable: 重新确认可调试
  debuggable --> deprecated: 标记废弃
  changed --> deprecated: 标记废弃
  deprecated --> archived: 归档
```

## 前端消费状态流转

```mermaid
stateDiagram-v2
  [*] --> not_pulled: 等待前端拉取
  not_pulled --> pulled: contracthub pull
  pulled --> processing: AI / 人工修改代码
  processing --> consumed: contracthub ack
  consumed --> stale: 后端再次变更
  stale --> pulled: 重新 pull
```

## 状态联动规则

```text
后端 sync --status debuggable
  -> 接口状态进入可调试
  -> 任务可建议进入可联调
  -> 通知前端绑定人员

后端在前端 ack 后再次同步 changed
  -> 接口状态进入已变更
  -> 前端消费状态进入需重新消费
  -> 通知前端重新 pull

前端 ack
  -> 前端消费状态进入已消费
  -> 如果所有前端项目都已消费，任务可建议进入已消费
  -> 不自动完成任务
```

