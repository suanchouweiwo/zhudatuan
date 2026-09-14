# AU-055（payment_zhifu 支付能力）审计记录

## 一、模块边界与职责

- 模块：`payment_zhifu`
- 核心职责：
  - 支付 Intent 创建与读取；
  - 支付回调处理（provider webhook）；
  - 支付失败恢复与退款重放；
  - 支付异步任务（查询/退款）消费。
- 对外入口：
  - `purchase` API runtime：`POST /api/v1/payments/intents`、`GET /api/v1/payments/intents/{paymentid}`（写/读支付）。
  - `payment-webhook` API runtime：`POST /api/v1/webhooks/wechat/payment`（只处理微信回调）。
  - `payment` jobs runtime：`paymentquery`、`paymentrefund`。
- 上游调用者：
  - L1 Storefront/小程序（支付创建与状态轮询）；
  - 微信支付平台（通知回调）。
- 下游依赖：
  - `order_dingdan`（订单冻结与状态流转）；
  - `pricing`（优惠计算上下文）；
  - `orderPort.markAuthorizing`；
  - `runtime.job`、`runtime.outbox`（异步补偿链）。
- 数据所有权：
  - `payment.intent`、`payment.intenttender`、`payment.attempt`、`payment.payment`、`payment.refund`、`payment.recoverycase` 等。
- 运行进程：
  - `PaymentWebhookApiMain`（profile `payment-webhook-only`，`127.0.0.1:4326`）；
  - `PaymentJobsMain`（profile `payment-only`）；
  - `PurchaseApiMain`（profile `purchase-only`，`127.0.0.1:4323`）中的 `payment` 读写子集。
- 发布单元：
  - `zhudatuan-payment-webhook-api`（回调专用）；
  - `zhudatuan-payment-jobs`（支付查询/退款 worker）；
  - `zhudatuan-purchase-api`（支付读写入口）。

## 二、调用链核验（从运行入口反推）

1. 运行时注册与入口绑定
   - `paymentManifest` 声明 `payment.intents.create`、`payment.intents.read`、`payment.refunds.request`、`payment.recoveries.read`、`payment.recoveries.resolve`、`payment.webhooks.wechat`，并声明 `http` 与 `jobs` 两类入口点。  
   - `PAYMENT_WEBHOOK_OPERATION_IDS` 仅包含 `payment.webhooks.wechat`；`PaymentWebhookApiMain` 使用该集合作为唯一 operationIds。  
   - 证据：
     - `services/commerce/src/modules/payment_zhifu/module.manifest.ts:19-39`
     - `services/commerce/src/bootstrap/PaymentWebhookApiRuntime.ts:25-27`
     - `services/commerce/src/entry/PaymentWebhookApiMain.ts:12-20`
     - `services/commerce/src/entry/PaymentWebhookApiEntrypoint.test.ts:26-37`

2. 支付运行时双入口分工
   - `purchase` runtime 下只挂 `payment.intents.create/read`，并通过 `purchasePaymentOperations` 进行风控与写入逻辑分发（含异常降级到外部支付意图）。  
   - `payment-webhook` runtime 完全隔离，只处理 provider webhook，不做鉴权（signature 驱动）。  
   - 证据：
     - `services/commerce/src/modules/purchase/PurchaseModules.ts:14-22`
     - `services/commerce/src/modules/purchase/PurchaseOperations.ts:43-49,108-124`
     - `services/commerce/src/bootstrap/PaymentWebhookApiRuntime.ts:25-27,89-98,165-170`
     - `services/commerce/src/entry/PaymentWebhookApiRuntime.ts:25-27`

3. 异步处理链路
   - 微信回调 -> `runtime.accept_provider_webhook` 幂等领取 -> `runtime.job` -> `paymentquery/paymentrefund` 两类 worker 处理 -> `PAYMENT_JOB_KINDS` 注册。  
   - 证据：
     - `services/commerce/src/modules/payment_zhifu/05_interface_jieru/http/PaymentWebhook.ts:60-69,64-67`
     - `services/commerce/src/modules/payment_zhifu/05_interface_jieru/jobs_renwu/PaymentJobs.ts`
     - `services/commerce/src/bootstrap/PaymentJobsRuntime.ts:20-35,65-76`
     - `services/commerce/src/bootstrap/PaymentJobsRuntime.ts:20-23`（`paymentquery`/`paymentrefund`）

4. 部署与服务映射
   - `zhudatuan-payment-webhook-api.service` 绑定 `PAYMENT_WEBHOOK_API_PROFILE=payment-webhook-only` 与 `API_PORT=4326`，并执行 `PaymentWebhookApiMain.js`。  
   - `api.zhudatuan.com` Caddy 路由只显式转发 `path /api/v1/payments/intents/*` 到 `127.0.0.1:4323`，对 `/api/v1/webhooks/wechat/payment` 仅走默认 `localhost:3001`。  
   - 证据：
     - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/systemd/zhudatuan-payment-webhook-api.service:15-20`
     - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:108-121`
     - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/systemd/zhudatuan-purchase-api.service:15-22`

## 三、关键发现

### AU-055-F-001：`payment-webhook` 回调入口未在 `api.zhudatuan.com` 路由中闭环，存在高可见线上可达性风险

- 严重级别：P2
- 文件：
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:108-121`
  - `01_core_hexin/services/commerce/src/entry/PaymentWebhookApiEntrypoint.test.ts:31-37`
  - `01_core_hexin/services/commerce/src/entry/PaymentWebhookApiMain.ts:10-20`
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/systemd/zhudatuan-payment-webhook-api.service:15-20`
- 当前行为：
  - `payment.zhifu` 已为微信回调提供独立 runtime（`/api/v1/webhooks/wechat/payment`），同时微信配置与内测测试均要求该路径；但网关 `api.zhudatuan.com` 目前只转发 `/api/v1/payments/intents/*` 到支付 write/read runtime，未显式转发 webhook 路径到 `127.0.0.1:4326`。  
- 当前影响：
  - 微信回调最可能落到默认后端（`localhost:3001`）而非 `PaymentWebhookApiMain`，在真实流量下可导致回调不可用或被错误服务处理，支付状态推进链路会被阻断。  
- 根因：
  - 部署映射未包含 webhook 反代规则与现有独立 webhook runtime 形成闭环，不是代码层错误，而是入口路由层疏漏。  
- 调用链/回归依据：
  - 回调路径在入口 runtime 测试中确认：`payment.webhooks.wechat -> POST /api/v1/webhooks/wechat/payment`。  
  - 运行服务监听与配置也已确认指向 `4326`，与 `api.zhudatuan.com` 现有反代路径不匹配。  
- 建议方向：
  - 同步补齐 `api.zhudatuan.com` 路由规则：仅对 `POST /api/v1/webhooks/wechat/payment` 转发到 `127.0.0.1:4326`。  
  - 加入一条“线上回放样例路径”验证：构造回调负载验证响应是否到达 webhook runtime（返回 `204`/`202`）。  
- 复核状态：
  - 待独立复核（P0/GX 级别以外，按 P2 复核一次即可）。

## 四、结论与模块风险图谱

- `payment_zhifu` 的运行边界分离清晰：`purchase` 承担交易发起与查询，`webhook` 承载 provider 回调，`jobs` 负责异步兜底。
- 目前最关键风险不是支付内核一致性，而是部署入口层闭环遗漏。  
- 在不改内核代码前提下，应先完成路由闭环与回归验证，确认微信回调可达后再评估是否进入下一层缺陷复核。
