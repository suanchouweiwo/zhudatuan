# 03-module-inventory.md

## 已审计模块（当前批次）

| 模块 | 职责 | 入口 | 上游调用者 | 下游依赖 | 数据所有权 | 运行进程 | 发布单元 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `observability`（上批） | 客户端错误记录与查询 | `GET/POST /api/v1/telemetry/clienterrors` | 前端运行时上报与相关业务流程 | `ClientErrorOperations`、`ClientErrorBuffer` | 运行时内存视图（无审计级持久化） | API + 定期巡检（无 jobs） | commerce 模块 |
| `audit`（本批） | 审计记录读取与归档执行 | `GET /api/v1/audits`（`audit.records.read`） | API 鉴权链统一分派 | `PgAuditRepository`、`RecordAudit`、`AuditArchiveJob` | `audit.record / audit.accessrecord / audit.archiveref` | API 与 jobs（`maintenance`） | commerce 模块 |
| `cart`（本批） | 购物车快照读取、逐件增删改及批量更新；下单后置换状态 | `GET /api/v1/carts/current`、`PUT /api/v1/carts/current/items/{listingid}`、`POST /api/v1/carts/current/items/batches` | API 鉴权链统一分派；Storefront 侧 `WEB_BUSINESS_MODULES` | `cart.cart`、`cart.item`、`catalog.listing`、`experience.application`、`PlaceOrder`（`cartPort.convert`） | `cart.cart`/`cart.item`（按 `member_id` 与 `mall_id`） | API 与 WebBusiness API；下游触发 `order` 流程时跨模块 | commerce 模块 |
| `catalog`（本批） | 商品池/商品/listing 管理、目录导入与 listing 批量上下架；跨作用域商品池分配 | `POST /api/v1/catalog/pools/{poolid}/allocations`、`POST /api/v1/catalog/listings/batches`、`POST /api/v1/catalog/imports`（`ApiMain`）；`GET /api/v1/catalog/listings`（`WebBusiness`）；`GET /api/v1/catalog/imports/{importid}`（`IdentityRegistration`） | API 鉴权链统一分派；Storefront 读路径走 webbusiness runtime；运营端写路径走 API 主入口；作业触发来自 `runtime.job`（`catalogimport`） | `WebBusiness`、`IdentityRegistration`、`jobs`、`risk`（下架事件）、`Partner`（模块依赖） | `catalog.pool`/`catalog.poolitem`/`catalog.product`/`catalog.sku`/`catalog.listing`/`catalog.importjob/importrow/importerror` | API 与 WebBusiness API；`JobsMain`（`catalogimport`） | `services/commerce`（`zhudatuan-commerce-api`） |
| `pricing`（本批） | 规则定义（创建与发布）与报价读取；下游 quote 计算读取发布规则与报价表 | `POST /api/v1/pricing/rules`、`PUT /api/v1/pricing/rules/{ruleid}/publication`（`ApiMain`）；`GET /api/v1/pricing/offers`（`WebBusiness`） | API 鉴权链统一分派；Storefront 读路径走 `webbusiness runtime` | `checkout_jiesuan`（`QuoteReader`）、`catalog`（`requires`） | `pricing.rule/pricebook/price/quote` | API 与 WebBusiness API（同服务 runtime） | `services/commerce`（`zhudatuan-commerce-api`） |
| `auth-compatibility`（本批） | `/api/v1/auth/*` 兼容登录/注册端点的前端契约与部署映射；校验其是否有生产承载端点 | `GET/POST /api/v1/auth/*`（`auth-web` 与部署 Caddy 配置） | `apps/auth-web`、`apps/storefront-web`（兼容代理目标） | `commerce-api` 鉴权函数 (`publicRoutes.ts`)；会话和会员上下文 RPC | 未确认持久数据所有权；目前更偏向会话契约层，不直接持有 `cart`/`order` 等主数据 | storefront worker 入口（`:3000`） + Caddy 反代层 | `apps/auth-web` + `commerce-api`（运行承载待确认） |
| `purchase`（本批） | 交易主入口（受限）：报价冻结、下单提交、支付 Intent 创建/读取 | `POST /api/v1/checkouts/quotes`、`POST /api/v1/orders`、`POST /api/v1/payments/intents`、`GET /api/v1/payments/intents/{id}` | Storefront/MiniApp 前端调用 purchase runtime；与 webbusiness API 契约明显分离 | `checkout`、`order`、`payment`、`cart`、`inventory`、`marketing`、`benefit`、`pricing`、`payment_zhifu` | `checkout.session`、`pricing.quote`、`ordering.orderrecord` 等；发布 `checkout.quote.confirmed`、`order.placed` 等 outbox 事件 | 独立 purchase API runtime（profile `purchase-only`，`127.0.0.1:4323`）与 `api.zhudatuan.com` 反代层 | `services/commerce`（`zhudatuan-purchase-api`） |

## 当前边界观察

- `audit` 是“读/存储与归档”职责收口模块，不承担业务域写入决策；它主要提供审计不可变记录、只读查询和生命周期归档。
- `auditarchive` 作业是 `audit` 所属，但在 `jobs` runtime 执行，和 `api` runtime 共享同一数据库连接池 profile 不同（`api`/`jobs`）。
- `cart` 是“边界可见能力 + 交易副作用”混合模块：`web` 侧公开读取/写入接口，同时下单后会被 `order` 流程统一调用 `cartPort.convert` 完成转化状态更新。
- `auth-compatibility` 在前端契约和部署映射上仍出现“入口保留但运行主链路未闭环”的证据，属于高可见观察模块；当前仅作为边界核对对象，不作为死代码清理对象。
- `purchase` 与 `webbusiness` 在模块边界和 operation 集合上明确分离，但部署分流目前对 `/api/v1/checkouts/quotes` 与 `/api/v1/orders` 的承载目标仍需线上复核。
- `catalog` 写能力与读能力明显分域：运营端在 API 主入口，门面端仅有只读。当前证据表明需继续复核：scope 边界校验顺序、批量动作语义与事件发布一致性。
- `pricing` 写能力在 API runtime 与 `webbusiness` 读能力分离；当前已确认 `pricing.offers.read` 可见，但 `pricing.rules.*` 缺少独立入口路由回归测试。
