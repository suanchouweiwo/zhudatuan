# AU-048（order_dingdan 订单模块）审计记录

## 一、模块边界与职责

- 模块：`order_dingdan`（本地命名 `order`）
- 理论职责：订单生命周期管理（创建、查询、收货、提醒、售后、导出）与订单域状态闭环。
- 运行入口：
  - `order` 操作集合：`orderManifest` 声明 `order.orders.create`、`order.orders.read`、`order.orders.receive`、`order.reminders.create`、`order.orders.export`、`order.aftersales.*`；
  - 作业入口：`orderexpiry`；
  - 交易入口：由 `PurchaseApiMain` 承载 `order.orders.create`，由 `WebBusinessApiMain` 承载 `order.orders.read`；
  - 前端调用：Storefront/商店页主调用链 `canonicalCheckout.ts` / `productionApi.ts`。
- 上游调用者：
  - `purchase` 入口发起下单与支付意图流程（`purchase` 承接 `quote -> order -> payment`）；
  - `storefront-web` 发起 `cart->quote->order->payment` 用户链路；
  - 订单作业 `orderexpiry` 定期回收超时订单状态。
- 数据所有权：`ordering.orderrecord`、`ordering.line`、`ordering.suborder`、`ordering.aftersale`、`ordering.reviewaction`、`ordering.stateevent`；运行中对 `checkout.session` 与 `cart.cart` 有只读/状态更新型关联。
- 下游依赖：`checkout`、`cart`、`benefit`、`voucher`、`marketing`、`payment_zhifu`、`inventory`、`fulfillment`、`finance`。
- 发布单元：`services/commerce`（`zhudatuan-purchase-api` / `zhudatuan-web-api`）、`apps/storefront-web`。

## 二、调用链核验（按真实运行入口反查）

1. 模块注册与 operation 定义
   - `orderManifest` 声明 `order` 模块 operation 与 jobs：
     - `order` owns `order.orders.create`、`order.orders.read`、`order.reminders.create`、`order.aftersale*`、`order.orders.export`；
     - `entrypoints.http=['orderOperations']`，`entrypoints.jobs=['orderexpiry']`。
     - 证据：`01_core_hexin/services/commerce/src/modules/order_dingdan/module.manifest.ts:4-37`
   - `OrderModule` 将 `orderOperations` 绑定到 `order` 模块，并明确依赖 `checkout`/`inventory`/`benefit`/`voucher`/`reporting`：
     - 证据：`01_core_hexin/services/commerce/src/modules/order_dingdan/05_interface_jieru/OrderModule.ts:1-3`
   - `OrderModule` 已加入 `BUSINESS_MODULES`，因此在 `COMMERCE_MODULES` 下可被主运行承接。
     - 证据：`01_core_hexin/services/commerce/src/app/modules.ts:22`、`36-44`

2. “创建订单”在 purchase profile 的实际承接链路
   - `PurchaseModules` 只为 `order` profile 选入 `order.orders.create`，不承接 `order.orders.read`。
     - 证据：`01_core_hexin/services/commerce/src/modules/purchase/PurchaseModules.ts:8-22`
   - `PURCHASE_OPERATION_IDS` 固定 `checkout.quote.create`、`order.orders.create`、`payment.intents.create`、`payment.intents.read`；
     - 证据：`01_core_hexin/services/commerce/src/modules/purchase/PurchaseOperations.ts:43-48`
   - `PurchaseApiMain` 将 `PURCHASE_MODULES` 与 purchase operation IDs 组装进 runtime，监听 4323（`purchase-only`）。
     - 证据：`01_core_hexin/services/commerce/src/entry/PurchaseApiMain.ts:5-22`
   - `order.orders.create` 在 purchase path 的具体执行会走 `new PlaceOrder(...).execute`。
     - 证据：`01_core_hexin/services/commerce/src/modules/purchase/PurchaseOperations.ts:78-99`
   - `PlaceOrder.execute` 执行：
     - 读取并校验报价；
     - 预留库存/券/权益/营销；
     - 写入 `ordering.orderrecord/line/suborder`；
     - 入队 `runtime.job`（`orderexpiry`）；
     - 写出 outbox（`checkout.quote.confirmed`、`inventory.stock.reserved`、`order.placed`）；
     - cart 状态从 storefront 视图收口转换为 `converted`；
     - 证据：`01_core_hexin/services/commerce/src/modules/order_dingdan/03_application_yingyong/commands_xieru/PlaceOrder.ts:58-83`、`92-103`、`118-153`

3. “读取订单”在 web-business profile 的承接链路
   - `WEB_BUSINESS_OPERATION_IDS` 仅包含 `order.orders.read`；
     - 证据：`01_core_hexin/services/commerce/src/modules/webbusiness/WebBusinessOperationIds.ts:35-37`
   - `WebOrderModule` 仅注入 `order.orders.read`；
     - 证据：`01_core_hexin/services/commerce/src/modules/webbusiness/WebOrderOperations.ts:8-30`
   - `WebBusiness` 路由测试明确 `POST /api/v1/orders` 与 `POST /api/v1/checkouts/quotes` 均为 null：
     - 证据：`01_core_hexin/services/commerce/src/entry/WebBusinessApiEntrypoint.test.ts:49-74`

4. 作业链路（超时与支付恢复）
   - `app/jobs.ts` 注册 `orderexpiry`：`owner='order'`，`queue='transaction'`，并把 `OrderExpiryJobProcessor` 挂到 `pool`；
     - 证据：`01_core_hexin/services/commerce/src/app/jobs.ts:83`、`139`
   - `OrderExpiryJobProcessor` 在任务中：
     - 先释放 checkout 会话与库存；
     - 对无付款 intent 记录写 `order.cancelled` outbox，并下发 `paymentquery`；
     - 最后触发支付渠道侧过期。
     - 证据：`01_core_hexin/services/commerce/src/modules/order_dingdan/05_interface_jieru/jobs_renwu/OrderJobs.ts:14-55`

5. 前端入口映射与调用证据
   - `canonicalCheckout.ts` 使用 `checkout.quote.create` -> `order.orders.create` -> `payment.intents.create` 串行写链；
     - 证据：`01_core_hexin/apps/storefront-web/src/services/canonicalCheckout.ts:27-51`
   - `productionApi.ts` 侧的订单读取用 `order.ordersRead`。
     - 证据：`01_core_hexin/apps/storefront-web/src/services/productionApi.ts:88-93`

## 三、发现

### AU-048-F-001：订单写链路与运行 profile 分流存在“契约已覆盖但部署未闭环”的一致性风险

- 严重级别：P2
- 模块：`order_dingdan` + `purchase`
- 文件：
  - `01_core_hexin/services/commerce/src/modules/purchase/PurchaseModules.ts:8-22`
  - `01_core_hexin/services/commerce/src/modules/purchase/PurchaseOperations.ts:43-48`
  - `01_core_hexin/services/commerce/src/entry/PurchaseApiMain.ts:10-22`
  - `01_core_hexin/services/commerce/src/entry/WebBusinessApiEntrypoint.test.ts:49-74`
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:107-121`
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/systemd/zhudatuan-purchase-api.service:15-22`
- 当前行为：
  - 代码和测试侧已明确 `order.orders.create` 只应由 purchase profile 承接；
  - `web-business` profile 也有 `order.orders.read` 读取能力；
  - 但生产网关规则仅明确将 `/api/v1/payments/intents/*` 打到 4323，未显式覆盖其他 `/api/v1/orders`（含 create）到 purchase-only。
- 依据：
  - `PurchaseApiEntrypoint.test` 与 `WebBusinessApiEntrypoint.test` 分别证明 route set；
  - Caddy 对 `api.zhudatuan.com` 的路径代理规则目前仅匹配 `payment.intents` 到 `127.0.0.1:4323`，其余走 `localhost:3001`。
- 风险评估：若线上承载实际未与测试一致，`quote->order` 写链路可能被引导到不具备该 operation 的 profile，形成下单可见失败。
- 是否已修复：未改动。
- 建议方向：
  - 在不改代码情况下先行线上验真（`POST /api/v1/checkouts/quotes`、`POST /api/v1/orders`）；
  - 回执确认后再决定是补齐代理分流还是重新确认 deployment 入口边界。
- 复核状态：待独立复核（线上入口验证 + 配置复核）

### AU-048-F-002：订单创建/支付链路缺少强幂等协商，重复提交边界未显式约束

- 严重级别：P3
- 模块：`order_dingdan`
- 文件：
  - `01_core_hexin/packages/contract/src/operations/CommerceOperations.ts:110-113`
  - `01_core_hexin/services/commerce/src/modules/order_dingdan/03_application_yingyong/commands_xieru/PlaceOrder.ts:47-83`
  - `01_core_hexin/services/commerce/src/modules/order_dingdan/03_application_yingyong/commands_xieru/PlaceOrder.ts:77-82`
  - `01_core_hexin/apps/storefront-web/src/services/canonicalCheckout.ts:38-51`
- 当前行为：
  - `order.orders.create` 与 `payment.intents.create` 在契约层均未声明幂等；
  - `PlaceOrder.execute` 由一个事务内完成多个持久化/外部副作用（预留库存、券、权益、写订单与明细、写 job、写 outbox）；
  - 前端链路显式传递 `idempotencyKey`，但代码未在 `PlaceOrder` 内形成“同一请求二次触发安全返回”的幂等分支。
- 依据：
  - `idempotent: false`；
  - 关键副作用点见 `orderPort`/`cartPort`/`inventoryPort` 及 outbox 事件链。
- 风险评估：重试场景下存在重复下单/重复预留或重复支付意图联动风险；是否可接受依赖上游网关重试策略。
- 是否已修复：未改动。
- 建议方向：对前端重试、超时重入、网络抖动场景做一次端到端复现；在合同或实现层补齐幂等边界证据。
- 复核状态：待独立复核（重试行为压测）

### AU-048-F-003：订单提醒与售后接口无公开入口复核，属于高频运维关注点但当前未纳入本批运行验证

- 严重级别：NIT
- 模块：`order_dingdan`
- 文件：
  - `01_core_hexin/services/commerce/src/modules/order_dingdan/module.manifest.ts:29-36`
  - `01_core_hexin/services/commerce/src/modules/order_dingdan/03_application_yingyong/OrderOperations.ts:47-97`
  - `01_core_hexin/services/commerce/src/modules/order_dingdan/03_application_yingyong/commands_xieru/PlaceOrder.ts:138-153`
- 当前行为：
  - `order.reminders.create`、`order.orders.export`、`order.aftersales.*` 在实现层完整存在；
  - 本批未见这些 operation 对应的生产流量入口验证路径，尤其未覆盖 reminder 异常与售后提报的并发/限流边界。
- 依据：入口测试与调用链当前偏向主链路（quote/order/payment）验证。
- 风险评估：治理可见性不足，不代表立即有缺陷，但会延后问题定位。
- 是否已修复：未改动。
- 建议方向：下一批补齐这三类 operation 的入口 + 运行负载复核脚本。
- 复核状态：待独立复核（专项入口压测）

## 四、结论

- 本批未给出可直接删除的 G3 证据；`order` 与 `purchase` 已证实属于“高耦合业务主线能力”。
- 高优先级风险点仍是“生产分流与运行入口定义”闭环一致性（P2）以及“非幂等写链重试边界”（P3），建议在不改代码前先做线上运行入口验真。

### 独立复核补充（复核者二）

- 日期：2026-09-14
- 结论版本：`AU-048` 复核未新增 P0 级风险，F-001/2 风险维持，未进入 G0+。
- 证据复核与一致性确认：
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:107-121` 仅明确了 `GET/OPTIONS /api/v1/payments/intents/*` 到 `127.0.0.1:4323`，其余 `api.zhudatuan.com` 流量仍落在 `localhost:3001`。
  - `01_core_hexin/services/commerce/src/modules/purchase/PurchaseOperations.ts:43-48` 与 `01_core_hexin/services/commerce/src/modules/purchase/PurchaseModules.ts:8-22` 仍将 `order.orders.create` 与 `payment.intents.create` 绑定到 purchase runtime（`PurchaseApiMain`）。
  - `01_core_hexin/packages/contract/src/operations/CommerceOperations.ts:111,124` 的 `order.orders.create` 与 `payment.intents.create` 仍为 `idempotent:false`，`idempotency:'required'`，与链路内多步副作用叠加。
  - `01_core_hexin/services/commerce/src/entry/WebBusinessApiEntrypoint.test.ts:70-72` 验证 `POST /api/v1/orders` 与 `POST /api/v1/checkouts/quotes` 路由为 `null`。
- 复核结论：
  - `AU-048-F-001` 仍为真实可观察一致性风险（P2）：测试面与部署面未形成完整闭环，需线上验证回放 `POST /api/v1/orders` 和 `POST /api/v1/checkouts/quotes` 路径。
  - `AU-048-F-002` 维持为 P3：在重试边界下存在双重下单概率，但未看到当前审计范围内可直接触发“确定性”数据损坏证据（无 P0）。
  - `AU-048-F-003` 仍为治理观察项（NIT）：提醒与售后能力未见专项入口压测链路。
