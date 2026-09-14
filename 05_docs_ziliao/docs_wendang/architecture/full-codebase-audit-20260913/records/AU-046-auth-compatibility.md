# AU-046（auth 兼容入口与运行边界）审计记录

## 一、模块边界与职责

- 模块：`auth-compatibility`
- 理论职责：`/api/v1/auth/*` 登录/注册/会话兼容链路（身份认证兼容入口）。
- 入口声明（前端运行代码）：
  - `01_core_hexin/apps/auth-web/src/services/auth.ts:22`（`buildCredentialLoginAction` 构建 `/api/v1/auth/login`）；
  - `01_core_hexin/apps/auth-web/src/services/auth.ts:390`、`425`、`453`、`470`（发起 `/api/v1/auth/*` 请求）；
  - `01_core_hexin/apps/auth-web/vite.config.ts:20-23`（代理到 `AUTH_COMPAT_API_ORIGIN`）。
- 运行端声明（部署配置）：
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:51-53`（`accounts.zhudatuan.com` 的 `/api/v1/auth/*`）；
  - `02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:75-79`（`console.zhudatuan.com` 的兼容 auth 路由）。
- 下游/依赖：`commerce-api`（`publicRoutes.ts` 的认证函数实现）、`auth-web` 登录页、`caddy` 反代入口。

## 二、调用链核验（按运行入口反查）

1. `auth-web` 侧将 `/api/v1/auth/*` 作为登录兼容目标并通过开发代理送给 `AUTH_COMPAT_API_ORIGIN`（本地默认 `http://127.0.0.1:3000`）。
   - 证据：`01_core_hexin/apps/auth-web/vite.config.ts:20-23`、`01_core_hexin/apps/auth-web/src/services/auth.ts:390`。
2. Caddy 将 `accounts.zhudatuan.com`、`console.zhudatuan.com` 的 `/api/v1/auth/*` 反代到 `localhost:3000`。
   - 证据：`02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:51-53`、`75-79`。
3. `localhost:3000` 的 Worker 为 `01_core_hexin/apps/storefront-web`，其入口只调用 `routePublicRequest`，并不会进入 `routeApi` 的认证主链路。
   - 证据：`01_core_hexin/apps/storefront-web/worker/index.ts:53-57`、`01_core_hexin/services/commerce-api/src/api/router.ts:14-40`。
4. `routePublicRequest` 的公开路径只包含 `/api/health`、`/api/v1/catalog/public/products`、`/api/v1/payments/wechat/notify`。
   - 证据：`01_core_hexin/services/commerce-api/src/api/routes/publicRouter.ts:12-20`。
5. `commerce-api/src/api/router.ts` 在 `routeApi` 入口显式拦截并拒绝 `/api/v1/auth/*`。
   - 证据：`01_core_hexin/services/commerce-api/src/api/router.ts:20-22`。
6. `01_core_hexin/services/commerce-api/src/api/routes/authenticatedRouter.ts` 注释说明 `/api/v1/auth/*` 被“刻意缺失”。
   - 证据：`01_core_hexin/services/commerce-api/src/api/routes/authenticatedRouter.ts:3-6`。
7. `01_core_hexin/services/commerce-api/src/api/publicRoutes.ts` 定义了 `handleLogin/handleRegisteredCredentialDiscovery/handleInitialPasswordChange` 等认证处理函数（`59`、`138`、`175`），但在主运行路由中未见对应分发。
   - 证据：`01_core_hexin/services/commerce-api/src/api/publicRoutes.ts:59-138`、`175-176`、`337`（仅 `handleProducts` 被 `storefrontRouter` 引用）。

## 三、发现

### AU-046-F-001：兼容 auth 边界与运行路由存在“文档/测试可见，但运行主链路未闭环”的不一致

- 严重级别：P2
- 模块：`auth-compatibility`
- 文件：`01_core_hexin/services/commerce-api/src/api/router.ts:20-22`、`01_core_hexin/services/commerce-api/src/api/routes/publicRouter.ts:12-20`、`01_core_hexin/apps/storefront-web/worker/index.ts:53-57`、`02_platform_pingtai/infrastructure/zhudatuan/aliyun/Caddyfile:51-53`、`75-79`
- 当前行为：
  - 认证前端（auth-web）持续在 `/api/v1/auth/*` 上发起请求；
  - 运维入口又把该路径指向同一 BFF（`localhost:3000`）；
  - 该运行入口当前仅能服务很少量公开路径，不覆盖认证路径。
- 依据：
  - `routeApi` 对 `/api/v1/auth/*` 直接返回 `API_NOT_FOUND`；
  - `routePublicRequest` 仅支持三类公开路径；
  - `routePublicRequest` 未在启动时挂载 `auth` 分发；
  - `publicRoutes.ts` 仍保留认证处理函数，但未在运行路由中统一注册。
- 影响：
  - 高风险于“线上运行是否可完成登录/兼容会话闭环”验证；
  - 若生产依赖该兼容入口，可能出现 `404/API_NOT_FOUND` 或进入前端兜底而非业务鉴权链；
  - 团队与测试中出现 `auth` 入口与真实路由不一致的可维护性歧义。
- 根因：身份兼容端点在文档与前端调用侧长期保留，但服务入口层仍保持了“显式移除 auth 生产链路”的状态，缺少单点归档的运行确认文档。
- 建议方向：
  - 保持现状时，先补一条“外部可验证”证据：在 `accounts.zhudatuan.com`/`console.zhudatuan.com` 实请求下确认 `/api/v1/auth/login` 的最终响应码与来源服务；
  - 若应下线兼容登录，请同步清理 `auth-web` 请求链与 Caddy 兼容映射；
  - 若应保留兼容，请在 `commerce-api` 入口层补齐 `auth` 映射（或显式指向另一个真实处理端点）并与测试路径统一。
- 复核状态：待独立复核（二次运行验证 + 线上请求回放）。

### AU-046-F-002：认证兼容边界存在“测试-路由”耦合，不宜将测试入口误当作生产入口

- 严重级别：NIT
- 模块：`auth-compatibility`
- 文件：`01_core_hexin/services/commerce-api/src/api/publicRoutes.test.ts:35`、`360`、`460`，`01_core_hexin/services/commerce-api/src/api/routerWechatBoundaries.test.ts:14`
- 当前行为：
  - 大量认证相关用例直接以函数直接调用 `handleLogin/handleRegisteredCredentialDiscovery`，而非通过 `routeApi` 的真实分发表；
  - 同时 `router` 测试明确验证 `/api/v1/auth/session` 不经过鉴权链、应返回 404。
- 依据：测试层既有直接函数驱动，也有路由驱动，二者不再指向同一入口契约。
- 风险评估：中低（主要是维护风险），但对“是否是死代码”或“是否有生产入口”结论不能单凭测试文件一端闭环得出。
- 建议方向：把“函数级测试”和“路由级测试”在风险分类里拆开复核；在复核记录中保留该差异。

## 四、结论

- 本批未定性为垃圾代码（G3）或可直接删除项。
- 已确认的核心问题是运行边界一致性缺口（P2）：前端/文档层仍声明并使用兼容 auth 入口，而当前 BFF 主路由对该路径有显式隔离。
- 当前结论以“未验证前请先行线上验真”的方式落地，不扩展为生产修复。

## 五、独立复核（复核者二）

- 日期：2026-09-14
- 结论：本批二次复核与首次记录一致，未发现可立即升级为 P0/P1 的证据。
  - `AU-046-F-001`：`/api/v1/auth/*` 仍存在部署层与运行层不一致的高可见性风险（P2），核心现象在 `Caddyfile`、`commerce-api/router.ts`、`storefront-web/worker/index.ts` 三级链路中成立；未复核到“明确线上成功”。
  - `AU-046-F-002`：`publicRoutes.test` 与路由测试的层级差异为验证方法学问题，结论维持 NIT；未发现该差异会导致当前直接可重复的生产数据损坏路径。
