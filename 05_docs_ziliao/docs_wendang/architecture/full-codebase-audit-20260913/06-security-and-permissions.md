# 06-security-and-permissions.md

## 权限与鉴权链路

- `audit.records.read` 操作在契约中声明 `permission: audit.read`，audience=`operator`，schema/路径来自
  `01_core_hexin/packages/contract/definitions/operations.yml`。
- `PermissionCatalog` 公开 `audit.read`（risk=`high`，scopes=`operator`）；
- `OperationHandler` 在写入/访问审计中区分高风险操作：`read` 侧仅在高风险权限操作记录 access 审计。

## 身份边界

- API 读路径需 `requireAccess`，未登录会抛 `AUTHENTICATION_REQUIRED`（`ModuleOperations.requireAccess`）。
- 数据读写层均依赖 `scope` 约束（`audit.scope_allowed` / `app.scope_id`）；服务端 RLS 与应用层都进行 scope 校验。
- `cart` 读写也由 `requireAccess` 进行身份入口拦截，并通过 `cartOwner()` 约束必须具备 `owner` 授权 `scope` 与 `mallContext`（`01_core_hexin/services/commerce/src/modules/cart/03_application_yingyong/CartOperations.ts:72-79`）。
- 对应权限映射来自契约与权限目录：
  - `cart.current.read` -> `permission: cart.read`；
  - `cart.items.put` / `cart.items.batch` -> `permission: cart.manage`；
  - `PermissionCatalog` 中两者均为 `risk=low`、`owner` 可见（`01_core_hexin/packages/authz/src/PermissionCatalog.ts:94-95`）。

## 数据权限与 RLS

- `cart.cart` 与 `cart.item` 开启 RLS，并在 `zhudatuanwebapi` profile 下以 `web_member_allowed`/`web_scope_allowed` 为核心限制：
  - `02_platform_pingtai/database/supabase/migrations/20260902010000_restore_public_mall_role_contracts.sql:101-114`
  - `02_platform_pingtai/database/supabase/migrations/20260828173000_zhudatuan_web_business_access.sql:335-349`

## 身份与日志风险点

- 风险较低：`audit.read` 为高风险，但查询入口是 `GET /api/v1/audits`，且默认只允许 operator scope。
- 风险观察：
  - `getAuditRecordsOperations` 投影中 `fields`/`evidence` 由数据库存储返回，未在应用层再次过滤（依赖列级权限与下游查询过滤）。
  - 需与 `scope_allowed` 与权限路径联动验证结合。

## cart 模块新增观察

- Storefront（`WEB_BUSINESS_MODULES`）路径将 `cart` 操作收口为 `WebCartModule`，说明该模块确有真实外部入口，不存在“只靠内部静态导入”的风险。
- 下游 `order` 模块会在下单成功后通过 `cartPort.convert` 修改购物车状态（`state = converted`），属正常跨模块副作用，不是越权路径。

## auth-compatibility 新增观察

- `auth-web` 在客户端与测试中明确使用 `/api/v1/auth/*` 进行登录/凭据发现；
  - 证据：`01_core_hexin/apps/auth-web/src/services/auth.ts:22`、`390`、`453`；
  - 代理配置：`01_core_hexin/apps/auth-web/vite.config.ts:20-23`。
- 部署层（Caddy）也保留 `accounts.zhudatuan.com`、`console.zhudatuan.com` 的 `/api/v1/auth/*` 反代。
  - 证据：`02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:51-53`、`75-79`。
- 但主 BFF 运行入口在 `/api/v1/auth/*` 路径上返回 404（`API_NOT_FOUND`）并在认证层明确注明该路径从生产路由表移除。
  - 证据：`01_core_hexin/services/commerce-api/src/api/router.ts:20-22`、`01_core_hexin/services/commerce-api/src/api/routes/authenticatedRouter.ts:3-6`。
- 安全影响解读：
  - 若该兼容入口当前仍为用户可达，存在“可用性降级/流程中断”风险，非直接越权风险；
  - 若已完成迁移，则应将前端与部署映射同步下线，避免形成“文档-运行”灰色区域。

## purchase 新增观察

- `purchase` runtime 将会话解析交给 `PurchaseSessionResolver`，并在解析后执行 `assertPurchaseTarget`，将目标 audience 限定为 `storefront`，形成“会话来源收口”。
  - 证据：`01_core_hexin/services/commerce/src/modules/purchase/PurchaseSessionResolver.ts:9-12`、`01_core_hexin/services/commerce/src/modules/purchase/PurchasePolicy.ts:21-23`。
- `order.orders.create` 与 `payment.intents.create` 的处理链路要求 `requireAccess` 和 `assertPurchaseAssurance(access.assurance.level)`，权限链与 assurance 约束同时生效。
  - 证据：`01_core_hexin/services/commerce/src/modules/purchase/PurchaseOperations.ts:74-83`、`108-174`。
- 风险与边界：
  - 未在本批发现越权读取/写入证据，但由于 `checkout.quote.create`/`order.orders.create` 都为“关键交易入口”，其 session/assurance 约束必须与线上分流闭环保持一致；
  - 分流不闭环将放大“正常用户可见性故障”，而不一定直接导致越权。

## 结论

- 未触发明显越权写入；未发现凭据误读写入。未发现 P0 安全事故证据。
