# AU-056（fulfillment 履约）审计记录

## 一、模块边界与职责

- 模块：`fulfillment`
- 核心职责：
  - 支付完成后生成履约记录与履约行；
  - 提供履约状态查询；
  - 支持履约创建后的发运状态上报；
  - 处理退货签收与质检；
  - 异步同步外部 provider 并回写 tracking。
- 对外入口：
  - `GET /api/v1/fulfillments/tracking`
  - `POST /api/v1/fulfillments/{fulfillmentid}/shipments`
  - `PUT /api/v1/fulfillments/returns/{returnid}/receipt`
  - `PUT /api/v1/fulfillments/returns/{returnid}/inspection`
  - 运行时入口由 `fulfillmentOperations`（manifest `http` entrypoints）与 `JOB_CATALOG` 的 `fulfillment`/`tracking` 注册。
- 上游调用者：
  - `payment_zhifu` 在支付成功后通过 `PaymentSettlement.capture` 调用 `fulfillmentPort.create`，创建履约并入队 `runtime.job`。
  - 运营管理端对退货/发运可能直接调用履约接口。
- 下游依赖：
  - `order_dingdan`（支付与订单完成/收货回传）；
  - `partner`（外部 provider）；
  - `runtime.job`（履约与 tracking 两类队列）；
  - `runtime.outbox`（履约发货完成事件）。
- 数据所有权：`fulfillment.fulfillmentorder`、`fulfillment.line`、`fulfillment.milestone`、`fulfillment.returnrecord`。
- 运行进程：
  - API：`ApiMain`（承载 `commerce` 全量模块）
  - Jobs：`JobsMain`（`fulfillment` 与 `tracking` worker）
  - 但当前线上 `jobs` systemd 实例以 `JOB_RUNTIME_PROFILE=payment-only` 启动 `zhudatuan-payment-jobs.service`（仅支付作业）。
- 发布单元：
  - `services/commerce`（`ApiMain`/`JobsMain` 对应产物）与 `zhudatuan` 相关 systemd/网关配置。

## 二、调用链核验（从运行入口反推）

1. 声明与入口注册
   - `fulfillmentManifest` 声明 `http: ['fulfillmentOperations']` 与 `jobs: ['fulfillment', 'tracking']`，同时声明四个 fulfillment operation。 
   - `COMMERCE_MODULES` 包含 `FulfillmentModule`，`ApiMain` 会将其在 `api` workload 中挂载；`JobsMain` 会按 `JOB_CATALOG` 注册 `fulfillment`/`tracking` workers。

2. 支付成功触发履约（链路起点）
   - `PaymentSettlement.capture` 在支付成功落账后执行 `fulfillmentPort.create(...)`。
   - `FulfillmentPort.create` 插入 `fulfillment.fulfillmentorder` 与 `fulfillment.line`。
   - 随后为每个履约插入 `runtime.job`，kind=`fulfillment`，`owner='fulfillment'`。

3. Job 处理与外部 provider 交互
   - `FulfillmentJobProcessor` 在 `kind='fulfillment'` 分支执行 provider 下单，写入 `provideroperation`、更新 `fulfillment.fulfillmentorder.state='accepted'`，并提交 `tracking` job。
   - `kind='tracking'` 分支按 provider 拉取 tracking 快照，写 milestone、更新 `fulfillmentorder.state`，必要时发 `fulfillment.shipped` / `order.received` 事件。

4. 部署与入口闭环（关键疑点）
   - `zhudatuan-purchase-api.service`/`zhudatuan-payment-webhook-api.service` 有明确端口与 profile。
   - `zhudatuan-payment-jobs.service` 明确设置 `JOB_RUNTIME_PROFILE=payment-only`，执行 `PaymentJobsOnlyMain.js`（支付作业）
   - `api.zhudatuan.com` 反代文件仅对 `/api/v1/payments/intents/*` 特例到 `127.0.0.1:4323`，其余流量到 `localhost:3001`。

## 三、关键发现

### AU-056-F-001：`payment-only` 作业 Profile 与履约 job 注册解耦

- 严重级别：P2
- 文件：
  - `01_core_hexin/packages/config/src/JobsEnvironment.ts:26-27, 87-90, 125-127`
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/systemd/zhudatuan-payment-jobs.service:15-18`
  - `01_core_hexin/services/commerce/src/entry/PaymentJobsOnlyMain.ts:1-6`
  - `01_core_hexin/services/commerce/src/app/jobs.ts:86-87, 142-144`
  - `01_core_hexin/services/commerce/src/entry/JobsMain.ts:11-18`
- 当前行为：
  - `JOB_CATALOG` 已注册 `fulfillment`/`tracking` jobs。
  - 但线上 `zhudatuan-payment-jobs` 指向 `payment-only` profile，仅允许 `paymentquery`、`paymentrefund`。
- 当前影响：
  - 在该 profile 下，`runtime.job` 中写入的履约任务不必然被执行，可能造成支付后履约不推进（影响发货与履约状态回写）。
- 根因：
  - 履约作业未与实际线上 jobs profile 一一映射，`payment-only` profile 约束导致非支付作业未启动。
- 建议方向：
  - 确认是否应为履约独立开辟 `jobs` 专用 profile 并切流；或将履约 job 合并到完整 jobs profile 并调整环境。
- 复核状态：待独立复核（未定 P0）。

### AU-056-F-002：履约 HTTP 入口的网关映射链路未在网关层显式闭环

- 严重级别：P2
- 文件：
  - `01_core_hexin/packages/contract/src/operations/CommerceOperations.ts:120-123`（履约接口路径）
  - `01_core_hexin/services/commerce/src/modules/fulfillment/module.manifest.ts:10-23`
  - `01_core_hexin/services/commerce/src/entry/ApiMain.ts:8-14`
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:108-121`
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/ecosystem.config.cjs:27-37`
- 当前行为：
  - 履约 operation 已定义 HTTP 路径（`/api/v1/fulfillments/*`）并在 manifest 注册；
  - 但生产网关仅显式转发 `/api/v1/payments/intents/*` 到 4323，其它流量走 `localhost:3001`（`ApiMain` 入口是否接管需结合运行时/实例状态二次确认）。
- 当前影响：
  - 履约接口在“网关-运行时”映射上存在可观测闭环缺口，若 3001 入口未实际承接该能力则会出现履约 API 的可达性问题。
- 根因：
  - 端到端证据停在“配置层显式反代”未覆盖 fulfillments 路径。
- 建议方向：
  - 与实际线上运行清单一起确认 3001 承载的 runtime/版本；必要时补履约路径反代规则。
- 复核状态：待独立复核（待线上闭环确认）。

### AU-056-F-003：履约模块缺少入口级集成验证测试

- 严重级别：NIT
- 文件：
  - `01_core_hexin/services/commerce/src/modules/fulfillment/06_tests_ceshi/module.manifest.test.ts:1-24`
  - `01_core_hexin/services/commerce/src/modules/fulfillment/FulfillmentMallIdentity.test.ts:12-74`
- 当前行为：
  - 现有测试覆盖 manifest 注册与数据库层职责（履约行与任务恢复逻辑），但未形成 ApiMain 与 Caddy 反代闭环级别的端到端验证。
- 建议方向：
  - 增加一层调用链路验证：`ApiMain` 路由解析 + job profile 运行状态 + 成功回放。
- 复核状态：待补充。

## 四、结论

- `fulfillment` 在代码内职责链、接口定义、支付衔接和 jobs 处理链路上是完整、可解释的；
- 关键风险集中在“部署/作业 profile 与网关映射闭环”；
- 当前批次未做修复，仅提交可复核风险清单与证据。
