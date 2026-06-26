# Contract Hub P0/P1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move Dev Contract Hub from file-backed PoC to PostgreSQL-backed MVP foundations, then fix the first usability problems around default data, status clarity, task detail, and history.

**Architecture:** Keep the current monorepo and NestJS service boundary. Introduce PostgreSQL through Prisma behind the existing repository/service layer, keep Redis prepared but unused, and make the Web UI consume richer API summaries instead of deriving product meaning from raw endpoint status alone.

**Tech Stack:** NestJS 11, Vue 3, TypeScript, Prisma, PostgreSQL, Redis Docker service, pnpm workspace, Turborepo, Vitest, test-hub smoke projects.

---

## Context

Read these docs before executing:

- `docs/product/02-positioning-and-principles.md`
- `docs/product/05-main-workflows.md`
- `docs/product/06-mvp-scope.md`
- `docs/product/08-cli-mcp-ai-collaboration.md`
- `docs/product/12-status-and-local-files.md`
- `docs/product/14-development-execution-plan.md`
- `docs/technical/09-data-model-draft.md`
- `docs/technical/14-technical-architecture-design.md`
- `task.json`

Current confirmed decisions:

- P0 immediately switches persistence to PostgreSQL.
- Redis is prepared in Docker only; no business dependency until P5.
- P1 focuses on default empty data, endpoint consumption clarity, task detail, and status history.
- CLI and Skills remain login-free.
- Business Java/Vue code must not receive Hub-specific markers.

## Target File Structure

P0/P1 should leave these responsibilities:

```text
docker/docker-compose.yml
  Local PostgreSQL and Redis services.

.env.example
  Local environment variables for Hub development.

.env.development.example
.env.production.example
  Environment-specific templates. Server runtime loads `.env.${NODE_ENV}` first, then `.env`.

apps/server/prisma/schema.prisma
  Database schema and migrations.

apps/server/src/modules/database/database.module.ts
apps/server/src/modules/database/prisma.service.ts
  NestJS database integration.

apps/server/src/modules/hub.repository.ts
  Persistence boundary. Service code calls repository, repository calls Prisma.

apps/server/src/modules/hub.service.ts
  Product state transitions, diff, context generation, ack behavior.

apps/server/src/modules/hub.controller.ts
  HTTP API only. No persistence logic.

apps/web/src/router.ts
apps/web/src/views/task/TaskDetail.vue
  Web navigation and task detail page.

task.json
  Machine-readable execution board updated after each task.
```

## Execution Rules

- Complete tasks in order.
- Run the task-specific test before implementation when a test file is listed.
- Run `pnpm verify` at the end of each task.
- Update `task.json` task status after each completed task.
- After P0 and again after P1, run the test-hub smoke:

```bash
cd /Users/colliezhou/zzw-code-test-factory/test-hub/hub-demo-backend
./scripts/contracthub-backend-sync.sh DT-DEMO-001 feature/vehicle-page

cd /Users/colliezhou/zzw-code-test-factory/test-hub/hub-demo-frontend
./scripts/contracthub-frontend-pull.sh DT-DEMO-001 feature/vehicle-page
./scripts/contracthub-frontend-ack.sh DT-DEMO-001
```

---

### Task 1: P0-1 Local Infrastructure

**Files:**

- Create: `.env.example`
- Modify: `docker/docker-compose.yml`
- Modify: `README.md`
- Modify: `docs/technical/README.md`
- Modify: `task.json`

- [ ] **Step 1: Update Docker Compose**

Set `docker/docker-compose.yml` to include PostgreSQL and Redis:

```yaml
services:
  postgres:
    image: postgres:18
    container_name: contract-hub-postgres
    ports:
      - "${POSTGRES_HOST_PORT:-15432}:5432"
    environment:
      POSTGRES_DB: contract_hub
      POSTGRES_USER: contract_hub
      POSTGRES_PASSWORD: contract_hub_dev
    volumes:
      - contract_hub_pg_data:/var/lib/postgresql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U contract_hub -d contract_hub"]
      interval: 5s
      timeout: 5s
      retries: 10

  redis:
    image: redis:8
    container_name: contract-hub-redis
    ports:
      - "${REDIS_HOST_PORT:-16379}:6379"
    command: ["redis-server", "--appendonly", "yes"]
    volumes:
      - contract_hub_redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 5s
      retries: 10

volumes:
  contract_hub_pg_data:
  contract_hub_redis_data:
```

- [ ] **Step 2: Add environment template**

Create `.env.example`:

```bash
POSTGRES_HOST_PORT="15432"
DATABASE_URL="postgresql://contract_hub:contract_hub_dev@localhost:15432/contract_hub?schema=public"
REDIS_HOST_PORT="16379"
REDIS_URL="redis://localhost:16379/0"
DINGTALK_WEBHOOK=""
PORT="3301"
```

- [ ] **Step 3: Update docs**

Add a short infrastructure section to `README.md`:

````markdown
## Local Infrastructure

```bash
cp .env.example .env
docker compose -f docker/docker-compose.yml up -d
docker compose -f docker/docker-compose.yml ps
```

PostgreSQL is required from P0 onward. Redis is started now but only used by later notification queue work.
````

- [ ] **Step 4: Verify services**

Run:

```bash
docker compose -f docker/docker-compose.yml up -d
docker compose -f docker/docker-compose.yml ps
```

Expected:

```text
contract-hub-postgres healthy
contract-hub-redis healthy
```

- [ ] **Step 5: Run full verification**

Run:

```bash
pnpm verify
```

Expected: exit code 0.

- [ ] **Step 6: Update task board**

Set `task.json` phase `P0` task `P0-1` status to `completed`, and update `project.updatedAt`.

---

### Task 2: P0-2 Prisma Foundation

**Files:**

- Create: `apps/server/prisma/schema.prisma`
- Create: `apps/server/prisma.config.ts`
- Create: `apps/server/src/modules/database/prisma.service.ts`
- Create: `apps/server/src/modules/database/database.module.ts`
- Modify: `apps/server/package.json`
- Modify: `apps/server/src/modules/app.module.ts`
- Modify: `.gitignore`
- Modify: `task.json`

- [ ] **Step 1: Install dependencies**

Run:

```bash
pnpm --filter @dev-contract-hub/server add @prisma/client
pnpm --filter @dev-contract-hub/server add -D prisma
```

Expected: dependencies added to `apps/server/package.json`.

- [ ] **Step 2: Create Prisma schema**

Create models for:

```text
CodeProject
ProjectModule
DevTask
TaskProjectBinding
ContractSnapshot
ApiEndpoint
ApiSchemaField
ContractChange
TaskStatusHistory
EndpointStatusHistory
ConsumptionAck
NotificationEvent
NotificationConfig
```

Use Prisma 7 style config:

```text
apps/server/prisma.config.ts reads DATABASE_URL.
schema.prisma datasource keeps provider only.
Prisma client uses provider = "prisma-client" and output = "../src/generated/prisma".
apps/server/src/generated/prisma is ignored by Git and generated by server scripts.
```

Use `Json` fields for payloads:

```prisma
payloadJson Json
beforeJson Json?
afterJson Json?
messagePayload Json
```

Use unique constraints:

```prisma
@@unique([projectKey])
@@unique([taskKey])
@@unique([projectId, method, path])
```

- [ ] **Step 3: Add database module**

Create `PrismaService`:

```ts
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '../../generated/prisma/client.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
```

Create `DatabaseModule` exporting `PrismaService`.

- [ ] **Step 4: Wire module**

Import `DatabaseModule` in `apps/server/src/modules/app.module.ts`.

- [ ] **Step 5: Run migration**

Run:

```bash
pnpm --filter @dev-contract-hub/server prisma migrate dev --name init_contract_hub
```

Expected: migration folder created under `apps/server/prisma/migrations`.

- [ ] **Step 6: Verify**

Run:

```bash
pnpm verify
```

Expected: exit code 0.

- [ ] **Step 7: Update task board**

Set `task.json` task `P0-2` status to `completed`.

---

### Task 3: P0-3 PostgreSQL Repository

**Files:**

- Create: `apps/server/src/modules/hub.repository.test.ts`
- Create: `apps/server/src/config/env.ts`
- Create: `.env.development.example`
- Create: `.env.production.example`
- Modify: `apps/server/src/modules/hub.repository.ts`
- Modify: `apps/server/prisma/schema.prisma`
- Modify: `apps/server/package.json`
- Modify: `apps/server/src/main.ts`
- Modify: `apps/server/src/seed-demo.ts`
- Modify: `apps/server/src/modules/hub.service.ts`
- Modify: `apps/server/src/modules/hub.service.test.ts`
- Modify: `README.md`
- Modify: `docs/technical/README.md`
- Modify: `task.json`

- [ ] **Step 1: Define repository behavior tests**

Add tests proving:

```text
create project is idempotent by projectKey
create task is idempotent by taskKey
bind task is idempotent by taskKey + projectKey + branchName + role
sync stores endpoint and changes
ack clears task changes consumptionRequired
```

- [ ] **Step 2: Run repository tests and verify failure**

Run:

```bash
pnpm --filter @dev-contract-hub/server test -- hub.repository.test.ts
```

Expected: fail until repository is implemented against Prisma.

- [ ] **Step 3: Implement Prisma repository**

Keep method shape close to current repository usage:

```ts
read(): Promise<HubState>
mutate<T>(operation: (state: HubState) => T | Promise<T>): Promise<T>
```

For P0, preserving this shape is acceptable to reduce service churn. Internally:

```text
read loads Prisma rows and maps them to HubState
mutate loads current state, lets service mutate it, then persists the changed aggregate
```

If this becomes too awkward during implementation, split repository into explicit methods, but keep controller and web API unchanged.

For environment handling in this task:

```text
Default NODE_ENV is development.
Development runtime loads .env.development, then .env.
Production runtime loads .env.production, then .env.
Existing shell, CI, or deployment environment variables must not be overwritten by dotenv files.
```

- [ ] **Step 4: Remove default JSON dependency**

Ensure fresh startup does not create or read `apps/server/data/hub-state.json`.

- [ ] **Step 5: Verify empty dashboard**

Run:

```bash
curl http://localhost:3301/api/dashboard
```

Expected on a fresh database:

```json
{
  "projectCount": 0,
  "taskCount": 0,
  "endpointCount": 0,
  "changeCount": 0,
  "pendingConsumptionCount": 0
}
```

- [ ] **Step 6: Run full verification**

Run:

```bash
pnpm verify
```

Expected: exit code 0.

- [ ] **Step 7: Run test-hub smoke**

Run backend sync, frontend pull, frontend ack from the Execution Rules.

Expected:

```text
DT-DEMO-001 reaches consumed
frontend .contracthub/tasks/DT-DEMO-001/ack.json exists
```

- [ ] **Step 8: Update task board**

Set `task.json` task `P0-3` status to `completed`, and phase `P0` status to `completed`.

---

### Task 4: P1-1 Default Empty Data and Reset

**Files:**

- Create: `apps/server/src/reset-data.ts`
- Modify: `apps/server/src/seed-demo.ts`
- Modify: `apps/server/package.json`
- Modify: `package.json`
- Modify: `README.md`
- Modify: `task.json`

- [ ] **Step 1: Add reset script**

Create a script that deletes rows in dependency order:

```text
notificationEvent
consumptionAck
contractChange
apiSchemaField
apiEndpoint
contractSnapshot
taskProjectBinding
taskStatusHistory
endpointStatusHistory
devTask
projectModule
codeProject
```

- [ ] **Step 2: Add package scripts**

Server package:

```json
"data:reset": "tsx src/reset-data.ts"
```

Root package:

```json
"data:reset": "pnpm --filter @dev-contract-hub/server data:reset"
```

- [ ] **Step 3: Verify default empty**

Run:

```bash
pnpm data:reset
npm run dev
curl http://localhost:3301/api/dashboard
```

Expected: all counts are 0.

- [ ] **Step 4: Verify seed remains explicit**

Run:

```bash
pnpm seed:demo
curl http://localhost:3301/api/dashboard
```

Expected: demo counts are greater than 0 only after seed.

- [ ] **Step 5: Run full verification**

Run:

```bash
pnpm verify
```

Expected: exit code 0.

- [ ] **Step 6: Update task board**

Set `task.json` task `P1-1` status to `completed`.

---

### Task 5: P1-2 Endpoint Consumption Summary

**Files:**

- Modify: `packages/shared/src/index.ts`
- Modify: `apps/server/src/modules/hub.service.ts`
- Modify: `apps/server/src/modules/hub.service.test.ts`
- Modify: `apps/web/src/api.ts`
- Modify: `apps/web/src/App.vue`
- Modify: `apps/web/src/store.ts`
- Modify: `docs/product/12-status-and-local-files.md`
- Modify: `task.json`

- [ ] **Step 1: Add shared type**

Add an endpoint summary shape:

```ts
export interface ApiEndpointCatalogItem extends ApiEndpoint {
  pendingChangeCount: number;
  consumptionState: ConsumptionStatus;
}
```

- [ ] **Step 2: Add service test**

Extend service test:

```text
sync changed endpoint
frontend ack task
catalog item still has syncStatus changed or debuggable according to protocol state
catalog item has pendingChangeCount 0
catalog item has consumptionState consumed
```

- [ ] **Step 3: Implement catalog summary**

Update catalog API to return `ApiEndpointCatalogItem[]`.

Rules:

```text
pendingChangeCount = count of changes for endpoint where consumptionRequired = true
consumptionState = consumed when pendingChangeCount is 0 and task has consumed ack
consumptionState = stale when previous ack exists but pendingChangeCount > 0
consumptionState = not_pulled when no ack and no pull evidence exists
```

- [ ] **Step 4: Update Web endpoint table**

Show two columns:

```text
协议状态: endpoint.syncStatus
消费状态: endpoint.consumptionState
```

- [ ] **Step 5: Verify ack behavior**

Run test-hub smoke.

Expected:

```text
After ack, endpoint row shows pendingChangeCount 0 and consumptionState consumed.
```

- [ ] **Step 6: Run full verification**

Run:

```bash
pnpm verify
```

Expected: exit code 0.

- [ ] **Step 7: Update task board**

Set `task.json` task `P1-2` status to `completed`.

---

### Task 6: P1-3 Task Detail

**Files:**

- Create: `apps/web/src/router.ts`
- Create: `apps/web/src/views/task/TaskDetail.vue`
- Modify: `apps/web/src/main.ts`
- Modify: `apps/web/src/App.vue`
- Modify: `apps/web/src/api.ts`
- Modify: `apps/server/src/modules/hub.controller.ts`
- Modify: `apps/server/src/modules/hub.service.ts`
- Modify: `packages/shared/src/index.ts`
- Modify: `task.json`

- [ ] **Step 1: Add shared detail type**

Add:

```ts
export interface TaskDetail {
  task: DevTask;
  projectBindings: TaskProjectBinding[];
  endpoints: ApiEndpointCatalogItem[];
  changes: ContractChange[];
  acks: ConsumptionAck[];
  notifications: NotificationEvent[];
}
```

- [ ] **Step 2: Add API**

Add:

```text
GET /api/tasks/:taskKey/detail
```

Response: `TaskDetail`.

- [ ] **Step 3: Add router**

Routes:

```text
/ -> dashboard
/tasks/:taskKey -> task detail
```

- [ ] **Step 4: Add detail page**

Page sections:

```text
task summary
bound projects
endpoint protocol and consumption status
field changes
ack records
notification records
```

- [ ] **Step 5: Verify navigation**

Run:

```bash
npm run dev
```

Open:

```text
http://localhost:3300/tasks/DT-DEMO-001
```

Expected: page renders task detail after test-hub smoke.

- [ ] **Step 6: Run full verification**

Run:

```bash
pnpm verify
```

Expected: exit code 0.

- [ ] **Step 7: Update task board**

Set `task.json` task `P1-3` status to `completed`.

---

### Task 7: P1-4 Status History

**Files:**

- Modify: `apps/server/prisma/schema.prisma`
- Modify: `apps/server/src/modules/hub.service.ts`
- Modify: `apps/server/src/modules/hub.service.test.ts`
- Modify: `apps/web/src/views/task/TaskDetail.vue`
- Modify: `packages/shared/src/index.ts`
- Modify: `docs/product/diagrams/03-status-change-flow.md`
- Modify: `task.json`

- [ ] **Step 1: Add shared history types**

Add:

```ts
export interface TaskStatusHistoryItem {
  id: string;
  taskKey: string;
  fromStatus?: TaskStatus;
  toStatus: TaskStatus;
  reason?: string;
  createdAt: string;
}

export interface EndpointStatusHistoryItem {
  id: string;
  endpointKey: string;
  taskKey?: string;
  fromStatus?: EndpointSyncStatus;
  toStatus: EndpointSyncStatus;
  snapshotId?: string;
  createdAt: string;
}
```

- [ ] **Step 2: Add Prisma migration**

Run:

```bash
pnpm --filter @dev-contract-hub/server prisma migrate dev --name add_status_history
```

Expected: migration created.

- [ ] **Step 3: Write history on transition**

Update `moveTaskStatus` and endpoint upsert logic:

```text
When status changes, create a history row.
When status does not change, do not create a duplicate history row.
```

- [ ] **Step 4: Show history in task detail**

Add status timeline cards or table.

- [ ] **Step 5: Verify history**

Run test-hub smoke.

Expected task history includes:

```text
binding/developing/debuggable/consuming/consumed
```

- [ ] **Step 6: Run full verification**

Run:

```bash
pnpm verify
```

Expected: exit code 0.

- [ ] **Step 7: Update task board**

Set `task.json` task `P1-4` status to `completed`, and phase `P1` status to `completed`.

---

## Phase Completion Gate

P0/P1 is complete only when:

```text
PostgreSQL is the source of truth.
Fresh startup has zero data.
Redis service exists but is not required by business logic.
Endpoint protocol status and consumption status are both visible.
Task detail page shows bindings, endpoints, changes, acks, notifications, and status history.
test-hub backend sync -> frontend pull -> frontend ack passes.
pnpm verify passes.
task.json marks P0 and P1 completed.
```

## Self-Review

Spec coverage:

```text
P0 PostgreSQL migration: Task 1-3.
Redis preparation without dependency: Task 1.
Default empty data: Task 4.
Endpoint status clarity: Task 5.
Task detail: Task 6.
Status history: Task 7.
test-hub smoke: Execution Rules and phase gate.
```

Placeholder scan:

```text
No unfinished placeholder markers are intentionally left in this plan.
```

Type consistency:

```text
ApiEndpointCatalogItem and TaskDetail are introduced before Web usage.
TaskStatusHistoryItem and EndpointStatusHistoryItem are introduced before detail timeline usage.
```
