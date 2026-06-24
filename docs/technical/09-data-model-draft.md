# 09 数据模型草案

## code_project

代码项目。

```text
id
project_key
name
project_type
git_url
description
created_at
updated_at
```

## project_module

代码项目模块。

```text
id
project_id
module_key
name
module_type
description
```

## dev_task

联调任务。

```text
id
task_key
title
description
creator_name
status
status_updated_at
created_at
updated_at
```

第一版用 `creator_name` 或简单创建人字段即可，不做复杂用户体系。

## task_project_binding

任务和代码项目绑定关系。

```text
id
task_id
project_id
branch_name
module_key
role
```

role 示例：

```text
frontend
backend
related
```

## task_status_history

任务状态历史。

```text
id
task_id
from_status
to_status
reason
created_at
```

## contract_snapshot

接口快照。

```text
id
project_id
task_id
branch_name
commit_hash
source_type
sync_status
snapshot_version
payload_json
created_at
```

source_type 示例：

```text
openapi
openapi_with_code_summary
manual_payload
ai_generated_summary
```

sync_status 示例：

```text
draft
debuggable
changed
deprecated
archived
```

## api_endpoint

接口目录。

```text
id
project_id
module_key
method
path
summary
description
latest_snapshot_id
current_sync_status
```

## api_schema_field

接口字段。

```text
id
endpoint_id
schema_location
field_path
field_name
field_type
required
nullable
description
enum_ref
source
```

schema_location 示例：

```text
request.query
request.body
response.body
```

## contract_change

字段变更事件。

```text
id
task_id
project_id
endpoint_id
change_type
field_path
before_json
after_json
severity
consumption_required
created_at
```

change_type 示例：

```text
endpoint_added
endpoint_removed
field_added
field_removed
field_type_changed
enum_changed
required_changed
nullable_changed
```

## endpoint_status_history

接口状态历史。

```text
id
endpoint_id
task_id
from_status
to_status
snapshot_id
created_at
```

## ai_context_package

AI 上下文包。

```text
id
task_id
package_version
content_markdown
diff_json
created_at
```

## consumption_ack

前端消费确认。

```text
id
task_id
frontend_project_id
ack_status
ack_snapshot_version
ack_note
created_at
```

ack_status 示例：

```text
pulled
processing
consumed
stale
```

## notification_config

通知配置。

```text
id
scope_type
scope_id
channel
webhook_url
enabled_events
created_at
updated_at
```

scope_type 示例：

```text
task
project
```

channel 示例：

```text
dingtalk_webhook
```

## notification_event

通知事件。

```text
id
task_id
project_id
event_type
channel
receiver_summary
message_payload
send_status
sent_at
created_at
```

event_type 示例：

```text
task_status_changed
endpoint_debuggable
endpoint_changed
frontend_ack
sync_failed
```

## skill_template

本地 AI Skill 模板元数据。

```text
id
skill_key
name
description
version
template_path
enabled
created_at
updated_at
```

第一版可以不入库，只把 Skill 模板作为 monorepo 文件管理。后续如果平台需要展示或下发 Skill，再考虑该表。
