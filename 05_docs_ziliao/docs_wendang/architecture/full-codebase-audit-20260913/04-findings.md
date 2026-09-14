# 04-findings.md

## AU-044（audit 模块）结论

### F-044-01：`audit.records.read` 访问控制与高敏字段审计
- 严重级别：NIT（已定义）
- 编号：AU-044-F-001
- 模块：`audit`
- 文件：`01_core_hexin/services/commerce/src/modules/audit/03_application_yingyong/query/GetAuditRecords.ts:1-12`
- 当前行为：只读接口要求 `requireAccess`，由 `ModuleOperations` 路由到 `requireAccess` 后查询。
- 依据：`requireAccess` 在 `operation` 层抛出 `AUTHENTICATION_REQUIRED`；`getAuditRecordsOperations` 使用 `request.access.scope.id` 作为过滤上下文。
- 风险评估：权限风险低。接口为 `GET`，并已绑定 `audit.read` 权限（`PermissionCatalog` 与 `operations.yml` 同步）。
- 是否已修复：未发现代码级错误；不改代码。
- 建议方向：在回归中补充一条“非权限调用 401/403”验证案例。

### F-044-02：归档作业 `auditarchive` 并发/恢复性
- 严重级别：NIT（待复核）
- 编号：AU-044-F-002
- 模块：`audit`
- 文件：`01_core_hexin/services/commerce/src/modules/audit/05_interface_jieru/job/AuditArchiveJob.ts:1-95`
- 当前行为：`schedule` 仅生成运行作业；`archiveBatch` 处理失败时抛异常导致事务回滚；成功后更新 `audit.archiveref` 并继续/终止。
- 依据：
  - `ARCHIVE` 流程在同一事务中 `completeArchive` + `schedule`；
  - `completeArchive` 对 `scope` 上 `pg_advisory_xact_lock`、幂等 `insert on conflict do nothing`。
- 风险评估：边界可靠性可接受，未形成数据不一致直接证据；但 `AUDIT_ARCHIVE_OBJECT_TOO_LARGE` 与 `MAXIMUM_OBJECT` 约束应在压测场景确认上界。
- 是否已修复：未改动。
- 建议方向：增加对象体积场景压测与告警指标核对。

## 跨模块注记

- `RecordAudit` 作为统一审计落盘入口，被多个业务模块调用；本批未发现该模块对 `audit` 模块形成绕过写入的调用链。
- 未发现 P0 级阻断性问题。

## AU-045（cart 模块）结论

### F-045-01：`cart.items.batch` 对不存在的商品行静默无效

- 严重级别：P3（边界语义）
- 编号：AU-045-F-001
- 模块：`cart`
- 文件：`01_core_hexin/services/commerce/src/modules/cart/03_application_yingyong/CartOperations.ts:54-63`
- 当前行为：批量接口仅对 `listing_id` 现有记录执行 `update` 或 `delete`，不存在的行不会新增也不报错。
- 依据：`cart.items.batch` 使用 `update cart.item ... where listing_id=$3`（无 upsert 分支）。
- 风险评估：功能语义可能与前端预期不一致（是否允许“补齐式加购”取决于调用约定）。
- 是否已修复：未改动。
- 建议方向：补充集成测试确认调用方期望；若应支持“未存在即新增”，需要补 `INSERT/UPSERT`。
- 复核状态：二次复核一致，结论不变（P3）。

### F-045-02：`cart.items.batch` 与全局幂等策略不一致

- 严重级别：NIT
- 编号：AU-045-F-002
- 模块：`cart`
- 文件：`01_core_hexin/packages/contract/src/operations/CommerceOperations.ts:109`、`01_core_hexin/services/commerce/src/foundation/application/ModuleOperations.ts`
- 当前行为：契约宣告 `cart.items.batch` 幂等可选，但运行时写入路径仍按全局规则要求 `request.input.idempotency`。
- 依据：该操作在 `idempotency` 字段为 `required` 之前路径与 `ModuleOperations` 的 `IDEMPOTENCY_KEY_REQUIRED` 流控链路一致。
- 风险评估：接口契约与运行时约束存在偏差，主要是兼容性与错误率风险，不是直接破坏性数据风险。
- 是否已修复：未改动。
- 建议方向：将“契约层”与“运行时幂等策略”归并到统一规则，或将变更记录为版本约定变更。
- 复核状态：二次复核一致，结论不变（NIT）。

### F-045-03：购物车并发更新无显式乐观锁

- 严重级别：P3
- 编号：AU-045-F-003
- 模块：`cart`
- 文件：`01_core_hexin/services/commerce/src/modules/cart/03_application_yingyong/CartOperations.ts:20-67`
- 当前行为：对 `cart.item` 的并发写入仅通过事务执行 `update`，无 `version` 条件校验与 `if-match`。
- 依据：`cart.items.put` 与 `cart.items.batch` 更新 `cart.item` 后递增版本，但未以 `WHERE ... AND version=$expected` 限制更新。
- 风险评估：高并发场景下可能出现后写覆盖先写（覆盖效应），需结合真实并发量判定是否可接受。
- 是否已修复：未改动。
- 建议方向：增加冲突重试或版本校验测试；如为关键交易链路，考虑 `version` 条件化更新。
- 复核状态：二次复核一致，结论不变（P3）。

## 跨模块注记（本批补充）

- `cartPort.convert` 在订单链路承担“收口副作用”；若 `cart` 与 `order` 解耦迁移，需保留兼容退路避免历史下单脚本依赖失效。

## AU-046（auth 兼容边界）结论

### F-046-01：兼容身份端点与运行主路由出现边界不一致

- 严重级别：P2
- 编号：AU-046-F-001
- 模块：`auth-compatibility`
- 文件：
  - `01_core_hexin/apps/auth-web/src/services/auth.ts:22`、`390`
  - `01_core_hexin/apps/auth-web/vite.config.ts:20-23`
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:51-53`、`75-79`
  - `01_core_hexin/apps/storefront-web/worker/index.ts:53-57`
  - `01_core_hexin/services/commerce-api/src/api/router.ts:20-22`
  - `01_core_hexin/services/commerce-api/src/api/routes/publicRouter.ts:12-20`
  - `01_core_hexin/services/commerce-api/src/api/routes/authenticatedRouter.ts:3-6`
- 当前行为：前端兼容登录入口仍使用 `/api/v1/auth/*`，但当前主路由层与公开路由层并未提供该路径的通道，只返回 `API_NOT_FOUND`。
- 依据：
  - `routeApi` 对 `/api/v1/auth/*` 显式返回 `API_NOT_FOUND`；
  - `routePublicRequest` 不包含任何 auth 分发；
  - Caddy 仍保留 `/api/v1/auth/*` 的反代入口到 `localhost:3000`。
- 风险评估：运行一致性风险中高，主要影响登录/兼容会话链路；已观察到 `auth-web` 仍以该路径驱动。
- 是否已修复：未改动。
- 建议方向：在统一决策前先做一次线上验证（`/api/v1/auth/login`）确认是“已刻意停用”还是“无意链路断裂”；若停用完成则同步清理前端和部署映射。
- 复核状态：二次复核一致（P2），建议按线上验真先行。

### F-046-02：测试/运行入口未完全同构

- 严重级别：NIT
- 编号：AU-046-F-002
- 模块：`auth-compatibility`
- 文件：
  - `01_core_hexin/services/commerce-api/src/api/publicRoutes.test.ts:36`、`460`
  - `01_core_hexin/services/commerce-api/src/api/routerWechatBoundaries.test.ts:14`
  - `01_core_hexin/services/commerce-api/src/api/publicRoutes.ts:59`、`138`
- 当前行为：`publicRoutes` 认证函数有函数级测试，但主路由层并未对 `/api/v1/auth/*` 分发。
- 依据：函数测试与路由测试的路径/对象不一致；当前路由测试同时确认 `/api/v1/auth/session` 走不到会话链路。
- 风险评估：主要是治理与审计误读风险，不构成直接数据破坏证据。
- 是否已修复：未改动。
- 建议方向：保留审计分类标签，避免将测试函数覆盖误判为生产入口。
- 复核状态：二次复核一致，维持 NIT。

## 跨模块注记（本批补充）

- 与 `storefront` 主入口相比，`auth` 兼容端点属于“契约上仍在、路由上未闭环”的高可观察风险区；建议在 AU-047 再次复核前，先做一次独立运行验真。

## AU-047（purchase 交易入口）结论

### F-047-01：购买主入口存在「契约已覆盖、部署分流未闭环」的高可见风险

- 严重级别：P2
- 编号：AU-047-F-001
- 模块：`purchase`
- 文件：
  - `01_core_hexin/services/commerce/src/entry/PurchaseApiMain.ts:10-21`
  - `01_core_hexin/services/commerce/src/modules/purchase/PurchaseModules.ts:8-22`
  - `01_core_hexin/services/commerce/src/entry/PurchaseApiEntrypoint.test.ts:59-73`
  - `01_core_hexin/services/commerce/src/entry/WebBusinessApiEntrypoint.test.ts:44-74`
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:107-121`
- 当前行为：`purchase` 运行时与合同明确支持 quote/order/payment 主链路，但 Caddy 仅将 `/api/v1/payments/intents/*` 转发至 `127.0.0.1:4323`，其余 `/api/v1/*` 走 `localhost:3001`。
- 依据：
  - `purchase` 的 operation 集合固定为 checkout/order/payment；
  - webbusiness 测试明确 `POST /api/v1/checkouts/quotes`、`POST /api/v1/orders` 在其 runtime 中为 null；
  - Caddy 分流在 4323 与 3001 间按路径分隔，未见 `checkouts/orders` 的显式 purchase-only 定向。
- 风险评估：若线上承载目标与代码假设不一致，用户下单主链路会出现可见错误；属于中高优先级运行一致性问题。
- 是否已修复：未改动。
- 建议方向：先做独立线上入口验真；确认后补齐分流规则或明确迁移到其他稳定入口并同步文档。
- 复核状态：二次复核一致，结论不变（P2，未发现新增阻断性证据）。

### F-047-02：下单主链路重试幂等边界不足

- 严重级别：P3
- 编号：AU-047-F-002
- 模块：`purchase`
- 文件：
  - `01_core_hexin/packages/contract/definitions/operations.yml:1274-1491`
  - `01_core_hexin/services/commerce/src/modules/order_dingdan/03_application_yingyong/commands_xieru/PlaceOrder.ts:58-83`
  - `01_core_hexin/services/commerce/src/modules/purchase/PurchaseOperations.ts:74-97`
  - `01_core_hexin/services/commerce/src/modules/purchase/PurchaseOperations.ts:108-130`
- 当前行为：`checkout.quote.create`、`order.orders.create`、`payment.intents.create` 标为非幂等，但链路中包含库存/优惠券/订单/支付 intent 多处副作用。
- 依据：operations 定义 `idempotent: false`；下单链路含 `checkoutSessionPort.confirm`、`cartPort.convert` 与 outbox 多步落库。
- 风险评估：重复提交场景会放大业务偏差风险；非必然事故但需独立确认。
- 是否已修复：未改动。
- 建议方向：补充重试语义验收；对同一 idempotency key / 前端重试策略给出明确边界。
- 复核状态：二次复核一致，结论仍为 P3。

### F-047-03：purchase 与 webbusiness 测试链路覆盖差距属运行验证缺口

- 严重级别：NIT
- 编号：AU-047-F-003
- 模块：`purchase`
- 文件：
  - `01_core_hexin/services/commerce/src/entry/PurchaseApiEntrypoint.test.ts:29-74`
  - `01_core_hexin/services/commerce/src/entry/WebBusinessApiEntrypoint.test.ts:35-74`
- 当前行为：测试主要覆盖 `bootstrap` 运行路由，未覆盖 `api.zhudatuan.com` 实际反代层的“端到端单向验证”。
- 风险评估：治理认知偏差风险，非直接缺陷。
- 是否已修复：未改动。
- 建议方向：下批将“测试断言链 + caddy 规则 +线上入口响应”三者作为统一复核动作。
- 复核状态：二次复核一致，保留 NIT。

## AU-048（order_dingdan 订单模块）结论

### F-048-01：订单写链路在部署分流上存在“契约已覆盖但运行承载未闭环”风险

- 严重级别：P2
- 编号：AU-048-F-001
- 模块：`order_dingdan` + `purchase`
- 文件：
  - `01_core_hexin/services/commerce/src/modules/purchase/PurchaseModules.ts:8-22`
  - `01_core_hexin/services/commerce/src/modules/purchase/PurchaseOperations.ts:43-48`
  - `01_core_hexin/services/commerce/src/entry/PurchaseApiMain.ts:10-21`
  - `01_core_hexin/services/commerce/src/entry/WebBusinessApiEntrypoint.test.ts:70-72`
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:107-121`
- 当前行为：`order.orders.create` 仅在 purchase runtime 声明，但 API 网关分流目前仅显式把 `/api/v1/payments/intents/*` 导向 `127.0.0.1:4323`；其余流量仍到 `localhost:3001`，与 `POST /api/v1/orders` 在运行 profile 侧可用性存在未闭环假设。
- 依据：
  - `WebBusiness` 路由测试确认 `POST /api/v1/orders` 与 `POST /api/v1/checkouts/quotes` 为 `null`；
  - 生产网关配置未见 `checkouts/orders` 到 `4323` 的明确规则。
- 风险评估：若线上真实流量沿 `api.zhudatuan.com` 仍走 webbusiness，可能出现写链路 404/错误路径。
- 是否已修复：未改动。
- 复核状态：AU-048 二次复核一致，保持 P2。
- 建议方向：先按真实入口做线上回放核验，再决定是否修正分流或调整入口边界。

### F-048-02：订单写链路的重试/幂等边界未显式封装（P3）

- 严重级别：P3
- 编号：AU-048-F-002
- 模块：`order_dingdan`
- 文件：
  - `01_core_hexin/packages/contract/src/operations/CommerceOperations.ts:111,124`
  - `01_core_hexin/services/commerce/src/modules/order_dingdan/03_application_yingyong/commands_xieru/PlaceOrder.ts:58-83`
  - `01_core_hexin/apps/storefront-web/src/services/canonicalCheckout.ts:38-51`
- 当前行为：`order.orders.create` 与 `payment.intents.create` 在契约面标记为非幂等，链路内含多步写入与外部副作用。
- 风险评估：重试场景下有重复下单/副作用放大风险；仍缺乏可审计的“二次提交安全返回”机制。
- 是否已修复：未改动。
- 复核状态：二次复核一致，仍定为 P3。
- 建议方向：在不改代码前补齐网络抖动与超时重试场景压测证据。

### F-048-03：`order.reminders` / `order.aftersales` 未形成独立线上入口复核

- 严重级别：NIT
- 编号：AU-048-F-003
- 模块：`order_dingdan`
- 文件：
  - `01_core_hexin/services/commerce/src/modules/order_dingdan/module.manifest.ts:29-36`
  - `01_core_hexin/services/commerce/src/modules/order_dingdan/03_application_yingyong/OrderOperations.ts:47-97`
- 当前行为：提醒与售后相关操作在运行定义与实现中存在，但当前批次未做专门线上入口、并发与限流复核。
- 风险评估：主要为监控与可观测性缺口，未形成当前可确认损坏证据。
- 是否已修复：未改动。
- 复核状态：待专项补齐。

## AU-052（member 模块）结论

### F-052-01：`member.invitations.read` 的入口断言闭环缺口

- 严重级别：P3
- 编号：AU-052-F-001
- 模块：`member`
- 文件：
  - `01_core_hexin/packages/contract/src/operations/CommerceOperations.ts:53`
  - `01_core_hexin/packages/sdk/src/operations/member.ts:55-57`
  - `01_core_hexin/services/commerce/src/entry/IdentityRegistrationApiEntrypoint.test.ts`
- 当前行为：契约与 SDK 使用 `GET /api/v1/member/invitations`（单数）定义了 `member.invitations.read`，但入口测试未覆盖该路径映射断言；测试重点偏向 `members/imports`。
- 风险评估：可观测性与验证一致性风险；实现仍存在。
- 复核状态：已独立复核，结论稳定为“高可信验证缺口”。

### F-052-02：`member.importjob.cursor_value` 类型与游标语义存在隐性漂移

- 严重级别：NIT
- 编号：AU-052-F-002
- 模块：`member`
- 文件：
  - `02_platform_pingtai/database/supabase/migrations/20260821015000_create_capability_member.sql:81-83`
  - `01_core_hexin/services/commerce/src/modules/member/04_adapters_shixian/persistence/PgMemberImport.ts:48-53`
- 当前行为：字段定义为 `text`，但作业逻辑按数值游标进行比较与累加。
- 风险评估：非阻断性一致性风险；目前未见直接数据损坏证据。
- 复核状态：独立复核一致，保持 NIT（非阻断）。
- 建议方向：在后续维护批次统一处理字段演进与兼容脚本。

### F-052-03：`member.imports.create` 的入口归属边界已确认（非缺陷）

- 严重级别：NIT
- 编号：AU-052-F-003
- 模块：`member`
- 文件：
  - `01_core_hexin/services/commerce/src/modules/member/03_application_yingyong/MemberImportOperations.ts:10-25`
  - `01_core_hexin/services/commerce/src/entry/IdentityRegistrationApiEntrypoint.ts`
  - `01_core_hexin/services/commerce/src/entry/IdentityRegistrationApiEntrypoint.test.ts:125-140`
- 当前行为：`member.imports.create` 在 `member` 模块内存在实现，但未被纳入 `IdentityRegistrationApiMain` 的 read-only operation 集合，属于有意边界分配。
- 风险评估：当前无直接缺陷；若未来对外放开，请同步补齐入口与复核链。
- 复核状态：独立复核确认“设计边界一致”。

## AU-053（catalog 模块）结论

### F-053-001：`catalog.pools.allocate` 先入库后校验 scope 的边界漏洞

- 严重级别：P3
- 编号：AU-053-F-001
- 模块：`catalog`
- 文件：
  - `01_core_hexin/services/commerce/src/modules/catalog/03_application_yingyong/CatalogOperations.ts:44-57`
- 当前行为：`catalog.pools.allocate` 先插入新 pool 并复制 `catalog.poolitem`，`body.scope` 与 `access.scope.id` 的一致性检查在复制后才执行。
- 风险评估：若攻击者可传入不一致 `poolId/scope` 组合，可能发生越权池内容复制；属于范围边界与数据归属一致性风险。
- 复核状态：待独立复核（非阻断）。
- 建议方向：将 scope 与源池存在性校验前置，并补充不合规参数测试。

### F-053-002：`catalog.listings.batch` 对非法 `action` 无显式拒绝

- 严重级别：NIT
- 编号：AU-053-F-002
- 模块：`catalog`
- 文件：
  - `01_core_hexin/services/commerce/src/modules/catalog/03_application_yingyong/CatalogOperations.ts:138-149`
- 当前行为：`catalog.listings.batch` 用 `state = action === 'publish' ? 'published' : 'unpublished'` 实现，未对非法 action 报错。
- 风险评估：接口契约健壮性下降，错误输入会隐式触发“下线”副作用，影响定位与回滚判断。
- 复核状态：待独立复核（NIT）。
- 建议方向：补充 action 枚举校验与错误码。

### F-053-003：目录事件发布声明与运行实现未形成完整 outbox 对齐

- 严重级别：P3
- 编号：AU-053-F-003
- 模块：`catalog`
- 文件：
  - `01_core_hexin/services/commerce/src/modules/catalog/module.manifest.ts:24-27`
  - `01_core_hexin/services/commerce/src/modules/catalog/03_application_yingyong/CatalogOperations.ts:122-135`
  - `01_core_hexin/services/commerce/src/modules/catalog/03_application_yingyong/command/ApplyRiskDecision.ts:6-11`
  - `01_core_hexin/services/commerce/src/app/events.ts:82-83,129-130`
- 当前行为：`catalog` 模块在 manifest 宣告 `catalog.listing.published/unpublished`，但普通发布/下架实现未写入 outbox，风险决策链路写了 `unpublished` 事件。
- 风险评估：若下游消费事件链路依赖该事件完成同步，可能出现可观测性与补偿缺口。
- 复核状态：待独立复核（P3）。
- 建议方向：确认是否要在 publish/unpublish 路径统一产出事件，或调整事件声明。

### F-053-004：catalog 写路由验收闭环不完整（测试覆盖偏 manifest）

- 严重级别：NIT
- 编号：AU-053-F-004
- 模块：`catalog`
- 文件：
  - `01_core_hexin/services/commerce/src/modules/catalog/06_tests_ceshi/module.manifest.test.ts:11-33`
  - `01_core_hexin/services/commerce/src/entry/IdentityRegistrationApiEntrypoint.test.ts:47-63`
  - `01_core_hexin/services/commerce/src/entry/WebBusinessApiEntrypoint.test.ts:49-74`
- 当前行为：`pools.allocate`/`listings.batch`/`imports.create` 等写接口缺少入口路由断言；当前测试以读取能力为主，覆盖度偏低。
- 风险评估：审计可见性风险，增加回归漏报概率。
- 复核状态：待独立复核（NIT）。
- 建议方向：补齐写路由 match/状态码断言与契约一致性检查。

## AU-054（pricing 模块）结论

### F-054-001：`pricing.rules.publish` 幂等声明与实现冲突

- 严重级别：P3
- 编号：AU-054-F-001
- 模块：`pricing`
- 文件：
  - `01_core_hexin/services/commerce/src/modules/pricing/03_application_yingyong/PricingOperations.ts:33-35`
  - `01_core_hexin/packages/contract/src/operations/CommerceOperations.ts:82`
  - `01_core_hexin/packages/sdk/src/operations/pricing.ts:43-45`
- 当前行为：`pricing.rules.publish` 在 SDK/contract 标记为幂等，但 SQL 仅允许 `status='draft'` 的规则发布。
- 风险评估：重复发布同一规则会返回 `VERSION_CONFLICT`，与上层幂等期望不一致，导致重试处理复杂。
- 建议方向：统一 `contract/sdk` 与运行实现的幂等定义。
- 复核状态：待独立复核。

### F-054-002：`pricing.rules.create` 缺少策略语义校验

- 严重级别：NIT
- 编号：AU-054-F-002
- 模块：`pricing`
- 文件：
  - `01_core_hexin/services/commerce/src/modules/pricing/03_application_yingyong/PricingOperations.ts:26-28`
  - `02_platform_pingtai/database/supabase/migrations/20260821017000_create_catalog_pricing.sql:195-200`
  - `01_core_hexin/services/commerce/src/modules/checkout_jiesuan/03_application_yingyong/queries_duqu/QuoteReader.ts:189`
- 当前行为：`condition`、`effect` 与 `kind` 仅在创建时做最小结构转换，无明确策略语义白名单。
- 风险评估：当前问题是下单阶段可见性与排错代价，未见直接的即时数据损坏证据。
- 建议方向：增加策略 schema 和 `kind` 白名单校验。
- 复核状态：待独立复核。

### F-054-003：`pricing.rules.*` 写入口闭环测试不足

- 严重级别：NIT
- 编号：AU-054-F-003
- 模块：`pricing`
- 文件：
  - `01_core_hexin/services/commerce/src/modules/pricing/06_tests_ceshi/module.manifest.test.ts:11-18`
  - `01_core_hexin/services/commerce/src/entry/WebBusinessApiEntrypoint.test.ts:18-33`
  - `01_core_hexin/services/commerce/src/entry/IdentityRegistrationApiEntrypoint.test.ts:47-63`
- 当前行为：`pricing.rules.create/publish` 在实现和契约存在，但入口级闭环以 manifest 验证为主。
- 风险评估：可观测性和回归验证缺口；当前未证明线上路径缺失。
- 建议方向：补齐独立写路由/错误码断言。
- 复核状态：待独立复核。

## AU-055（payment_zhifu 支付模块）结论

### F-055-001：支付回调运行入口与网关反代未闭环（P2）

- 严重级别：P2
- 编号：AU-055-F-001
- 模块：`payment_zhifu`
- 文件：
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:108-121`
  - `01_core_hexin/services/commerce/src/entry/PaymentWebhookApiEntrypoint.test.ts:26-37`
  - `01_core_hexin/services/commerce/src/entry/PaymentWebhookApiMain.ts:12-20`
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/systemd/zhudatuan-payment-webhook-api.service:15-21`
- 当前行为：
  - `payment-webhook` runtime 已实现 `POST /api/v1/webhooks/wechat/payment`；服务监听固定在 `127.0.0.1:4326`。
  - `api.zhudatuan.com` 路由仅对 `/api/v1/payments/intents/*` 明确转发到 `127.0.0.1:4323`，没有看到 `payment` 回调路径转发规则。
- 风险评估：
  - 微信回调最可能打到不支持该路径的默认运行入口，导致回调不被业务入口接收，支付状态推进链路可被阻断；该风险偏“高可见运行可用性”，非立即运行崩溃级。
- 建议方向：
  - 补齐网关反代到 `127.0.0.1:4326` 的 `POST /api/v1/webhooks/wechat/payment` 规则，并在同一批次执行一次端到端回放验证。
- 复核状态：待独立复核（P0/GX 外）。

## AU-056（fulfillment 履约）结论

### F-056-01：履约作业与 `payment-only` jobs profile 脱节

- 严重级别：P2
- 编号：AU-056-F-001
- 模块：`fulfillment`
- 文件：
  - `01_core_hexin/services/commerce/src/app/jobs.ts:86-87, 142-144`
  - `01_core_hexin/packages/config/src/JobsEnvironment.ts:26-27,87-90,125-127`
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/systemd/zhudatuan-payment-jobs.service:15-19`
  - `01_core_hexin/services/commerce/src/entry/PaymentJobsOnlyMain.ts:1-6`
- 当前行为：
  - `fulfillment` 与 `tracking` job 已在 `JOB_CATALOG` 注册。
  - 线上 `zhudatuan-payment-jobs` 使用 `payment-only` profile 并执行 `PaymentJobsOnlyMain`，与代码 catalog 中的履约 worker 不一致。
- 风险评估：支付完成后入队履约任务在当前 `payment-only` runtime 下未必被消费，可能阻断履约推进。
- 建议方向：
  - 按发布策略定义独立履约 jobs 运行入口或切换到全量 jobs profile，并更新对应 service profile。
- 复核状态：待独立复核（非 P0）。

### F-056-02：履约 HTTP 路由在网关层闭环证据不足（待二次核）

- 严重级别：P2
- 编号：AU-056-F-002
- 模块：`fulfillment`
- 文件：
  - `01_core_hexin/packages/contract/src/operations/CommerceOperations.ts:120-123`
  - `01_core_hexin/services/commerce/src/modules/fulfillment/module.manifest.ts:10-23`
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:108-121`
- 当前行为：
  - 履约 operation/路径在契约与 manifest 中存在。
  - 网关仅显式转发支付 intent；未见 `/api/v1/fulfillments/*` 的独立反代路由。
- 风险评估：履约 API 可达性受网关承载选择影响，属于高可见线上可用性风险。
- 建议方向：
  - 与 `ApiMain` 的实际运行承载做闭环复核（`3001` 目标是否承接 `fulfillment`），并补齐确认性反代测试。
- 复核状态：待独立复核。

### F-056-03：履约未形成运行入口端到端验证链

- 严重级别：NIT
- 编号：AU-056-F-003
- 模块：`fulfillment`
- 文件：
  - `01_core_hexin/services/commerce/src/modules/fulfillment/06_tests_ceshi/module.manifest.test.ts:1-24`
  - `01_core_hexin/services/commerce/src/modules/fulfillment/FulfillmentMallIdentity.test.ts:12-74`
- 当前行为：
  - 当前测试偏向 manifest 与仓库/任务逻辑，缺少 `ApiMain` 入口+Caddy+jobs profile 的闭环验证。
- 建议方向：
  - 添加端到端“api 路径 → runtime 处理 → runtime.job 消费 → outbox 传播”验收。
- 复核状态：待独立复核。

## 跨模块注记（新增）

- AU-055 与 AU-048 的共同特征是“测试-网关-生产入口”闭环不足：同一套支付/下单路径在网关层可见性较弱，建议按统一口径补齐反代规则与线上回放。
- `purchase` 与 `payment_zhifu` 的分离边界在运行态已明确，但前置于 `api.zhudatuan.com` 的路由闭环仍需统一验证。
- AU-056 与 AU-047/AU-055 共享同类缺口：功能能力在代码内定义完整，但作业 profile 与网关入口闭环未完全验证，建议用同一审计场景分批复核。
