# AU-047（purchase 交易入口与下单链路）审计记录

## 一、模块边界与职责

- 模块：`purchase`
- 理论职责：`/api/v1/checkouts/quotes`（报价冻结）、`/api/v1/orders`（下单）、`/api/v1/payments/intents`（支付 Intent 创建/读取）的“轻量交易入口”。
- 入口声明：
  - 运行入口文件：`01_core_hexin/services/commerce/src/entry/PurchaseApiMain.ts:10-21`
  - 运行 profile：`02_platform_pingtai/infrastructure/zhudatuan/aliyun/systemd/zhudatuan-purchase-api.service:15-22`
  - 契约声明：`01_core_hexin/packages/contract/definitions/operations.yml:1274-1289`、`1476-1491`
  - 运行入口测试：`01_core_hexin/services/commerce/src/entry/PurchaseApiEntrypoint.test.ts:29-74`
- 下游/依赖：`checkout`、`order`、`payment`、`cart`、`inventory`、`benefit`、`marketing`、`pricing`、`payment_zhifu` 等服务端口。

## 二、调用链核验（按真实运行入口反查）

1. `PurchaseApiMain` 组装 `PurchaseRuntimeModule` 与 `PURCHASE_MODULES`，并将 `PURCHASE_RUNTIME_OPERATION_IDS + PURCHASE_OPERATION_IDS` 注册给 `bootstrapApi`。
   - 证据：`01_core_hexin/services/commerce/src/entry/PurchaseApiMain.ts:10-21`
2. `PURCHASE_MODULES` 固定仅包含 `checkout/order/payment` 三个子模块；`PURCHASE_OPERATION_IDS` 固定仅包含
   `checkout.quote.create`、`order.orders.create`、`payment.intents.create`、`payment.intents.read`。
   - 证据：`01_core_hexin/services/commerce/src/modules/purchase/PurchaseModules.ts:8-22`、`43-48`
3. `purchase` 运行时通过 `PurchaseSessionResolver` 在会话解析后执行 `assertPurchaseTarget(actor.target)`，实现 audience 与会话目标联动。
   - 证据：`01_core_hexin/services/commerce/src/modules/purchase/PurchaseSessionResolver.ts:5-13`、`01_core_hexin/services/commerce/src/modules/purchase/PurchasePolicy.ts:21-23`
4. `checkout.quote.create` 与 `order.orders.create` 在 purchase 模块内执行：  
   - `checkout.quote.create` 先读取/验签报价并持久化签名会话与 evidence（含 outbox `checkout.quote.created`）；
   - `order.orders.create` 通过 `PlaceOrder.execute` 触发库存、券、权益、营销预留，写 `ordering` 与 `ordering.line/suborder`，并写出 `checkout.quote.confirmed`、`inventory.stock.reserved`、`order.placed` outbox 事件。
   - 证据：
     - `01_core_hexin/services/commerce/src/modules/purchase/PurchaseOperations.ts:56-97`
      - `01_core_hexin/services/commerce/src/modules/order_dingdan/03_application_yingyong/commands_xieru/PlaceOrder.ts:58-83`、`129-153`
5. `payment.intents.create/read` 由 purchase 路由先尝试 `ExternalPaymentIntentOperations`，遇到 `PAYMENT_EXTERNAL_TENDER_REQUIRED` 回退内部结算；`payment.intents.read` 由本地实现兜底读取。
   - 证据：`01_core_hexin/services/commerce/src/modules/purchase/PurchaseOperations.ts:108-131`
6. 路由映射验证显示 purchase API 仅暴露前述路径及只读健康；未暴露退款/Webhook/恢复/财务等管理面；但 Caddy 对 `api.zhudatuan.com` 的反代只对 `/api/v1/payments/intents/*` 走 `127.0.0.1:4323`，其余走 `localhost:3001`。
   - 证据：
     - `01_core_hexin/services/commerce/src/entry/PurchaseApiEntrypoint.test.ts:37-73`
     - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:97-121`
     - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/systemd/zhudatuan-web-api.service:15-22`

## 三、发现

### AU-047-F-001：`/api/v1/checkouts/quotes` 与 `/api/v1/orders` 的生产路由承载边界未完全闭环（高可观察风险）

- 严重级别：P2
- 模块：`purchase`
- 文件：
  - `01_core_hexin/services/commerce/src/entry/PurchaseApiMain.ts:10-21`
  - `01_core_hexin/services/commerce/src/modules/purchase/PurchaseModules.ts:8-22`
  - `01_core_hexin/services/commerce/src/entry/PurchaseApiEntrypoint.test.ts:59-73`
  - `01_core_hexin/services/commerce/src/entry/WebBusinessApiEntrypoint.test.ts:44-74`
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:107-121`
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/systemd/zhudatuan-purchase-api.service:15-22`
- 当前行为：
  - 合同与入口测试都确认 `purchase` 处理 `checkout.quote.create`、`order.orders.create`、`payment.intents.create`；
  - Caddy 目前仅把 `/api/v1/payments/intents/*` 定向到 purchase 监听端口 4323，`/api/v1/checkouts/quotes` 与 `/api/v1/orders` 并未专门转发到 4323。
- 依据：
  - 购买服务启动 profile 固定 4323（purchase-only）；
  - 线上 Caddy 规则将 `api.zhudatuan.com` 的其他 `/api/v1/*` 导向 `localhost:3001`；
  - `webbusiness` 入口测试明确不包含 `POST /api/v1/checkouts/quotes` 与 `POST /api/v1/orders`（返回 null）。
- 影响：
  - 可能出现“文档/运行入口声明为可执行的支付主链路操作”但部分请求未被 `purchase` 服务承载，导致线上 404/错误分流；
  - 尤其涉及下单前置（quote）与下单主链路（order），会放大首单成功率风险。
- 根因：运行层“端口/服务边界”与接口契约边界存在不对齐，当前缺少一条来自真实入口（`api.zhudatuan.com`）的独立验真证据说明 `/api/v1/checkouts/quotes` 与 `/api/v1/orders` 的实际承载目标。
- 建议方向：
  - 先做一次独立线上验真（真实 `api.zhudatuan.com` 上 `POST /api/v1/checkouts/quotes`、`POST /api/v1/orders`、`POST /api/v1/payments/intents` 的真实来源与响应码），
    并把验证结果作为该批次证据收口；
  - 若应统一由 purchase-only 承载，补齐 Caddy 定向规则；
  - 若已改为外部入口承载，补齐发布文档与契约映射，不要保留混乱双承载。
- 复核状态：待独立复核（二次线上验证）

### AU-047-F-002：下单链路存在“重试/幂等”边界未显式加码风险

- 严重级别：P3
- 模块：`purchase`（下单/支付链路）
- 文件：
  - `01_core_hexin/packages/contract/definitions/operations.yml:1274-1491`
  - `01_core_hexin/services/commerce/src/modules/purchase/PurchaseOperations.ts:74-97`
  - `01_core_hexin/services/commerce/src/modules/purchase/PurchaseOperations.ts:129-174`
  - `01_core_hexin/services/commerce/src/modules/order_dingdan/03_application_yingyong/commands_xieru/PlaceOrder.ts:58-83`、`133-153`
- 当前行为：
  - 三个关键交易操作在 contract 中标记 `idempotent: false`；
  - `order.orders.create` 执行链路包含库存预留、券权益预留、快照落库、支付意图生成、cart 转换、订单过期 job 入队和多条 outbox 事件，未见可见的重复提交幂等避险注释/标识；
  - 支付创建依赖 `request.input.idempotency` 传入支付网关，仅在 payment.plan 时透传；
  - `purchase` 与 `webbusiness` 操作集合明确物理分离。
- 依据：
  - contract 标注非幂等（`idempotent: false`）；
  - `PlaceOrder.execute` 中多点外部可见副作用（库表写入与 outbox 发射）。
- 风险评估：
  - 重试导致的重复下单/重试窗口风险非“必然事故”，但属于交易一致性边界风险；在网关重试或前端重点触发下有可能形成重复副作用。
- 建议方向：
  - 上线前补充一次“重试/二次提交”行为确认：`quote` 与 `order` 同一个客户端 idempotency key 下的最终状态是否可控；
  - 明确放宽/约束重试策略（前端与网关层）。
- 复核状态：待独立复核（二次验真）

### AU-047-F-003：测试-运行入口一致性需要保留为持续观察项

- 严重级别：NIT
- 模块：`purchase`
- 文件：
  - `01_core_hexin/services/commerce/src/entry/PurchaseApiEntrypoint.test.ts:29-74`
  - `01_core_hexin/services/commerce/src/entry/WebBusinessApiEntrypoint.test.ts:35-74`
- 当前行为：当前两套入口测试分别覆盖了 purchase 与 webbusiness 的独立运行契约，但二者未覆盖“真实反代层 + 真实域名”的完整闭环。
- 依据：`api.zhudatuan.com` 路由规则在 caddy 配置中体现了“支付/非支付分流”。
- 风险评估：低；为治理准确性风险，不是直接缺陷。
- 建议方向：将“测试断言链路”与“Caddy 分流链路”在下一轮验真中合并为一条线。
- 复核状态：待独立复核（验真链路补齐）

## 四、结论

- 本批未确定可直接删除的 G3 项。
- 本批核心问题是运行承载边界与契约入口的一致性：`purchase` 与 `webbusiness` 的路由职责清晰，但与 `api.zhudatuan.com` 的当前分流规则尚缺少独立线上验真闭环。

## 五、独立复核（复核者二）

- 日期：2026-09-14
- 复核范围：`AU-047-F-001` ~ `AU-047-F-003`
- 复核结论：
  - `F-001` 复核一致：依赖证据链仍成立，`POST /api/v1/checkouts/quotes` 与 `POST /api/v1/orders` 的承载目标缺少线上统一闭环证据。
    - 证据锚点：`02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:107-121`；`01_core_hexin/services/commerce/src/entry/WebBusinessApiEntrypoint.test.ts:49-74`；`01_core_hexin/services/commerce/src/modules/purchase/PurchaseModules.ts:8-22`
    - 风险级别保留：P2（未升级）。
  - `F-002` 复核一致：多步副作用链路下重试幂等界面仍未显式防重；未见直接可复现数据损坏证据，维持 P3。
  - `F-003` 复核一致：测试/线上验真分离仍是治理可观察性差距，保留 NIT。
- 审计边界声明：未发现 P0/P1；未触发“立即停工”条件。
