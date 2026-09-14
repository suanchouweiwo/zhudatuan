# AU-045（cart 模块）审计记录

## 一、模块边界与职责

- 模块：`cart`
- 入口：`cart.current.read`、`cart.items.put`、`cart.items.batch`
- 路由/操作映射：`01_core_hexin/services/commerce/src/foundation/interface/OperationController.ts` 的统一 operation 分发
- 主要数据：`cart.cart`、`cart.item`
- 下游依赖：`catalog.listing`、`experience.application`、`order`（`cartPort.convert`）
- 运行入口：`COMMERCE_MODULES`（API）与 `WEB_BUSINESS_MODULES`（Storefront）

## 二、调用链确认（人工核验）

- `cart` 模块注册在 `01_core_hexin/services/commerce/src/app/modules.ts:38`（`COMMERCE_MODULES`）。
- `cartOperations` 在 `CartModule` 通过 `ModuleOperations` 输出三类写/读能力（`01_core.../modules/cart/05_interface_jieru/CartModule.ts`）。
- `WebBusinessModules` 使用 `defineSelectedModule('cart', WEB_CART_OPERATION_IDS, cartOperations)`，因此在小程序公开域也能触发 `cart` 读写（`01_core.../modules/webbusiness/WebBusinessModules.ts`）。
- 转单后流程：`order` 下单成功后会调用 `cartPort.convert` 将购物车状态置为 `converted`（`01_core.../modules/order_dingdan/.../commands_xieru/PlaceOrder.ts`）。

## 三、关键证据文件

- `01_core_hexin/services/commerce/src/modules/cart/module.manifest.ts:4-19`
- `01_core_hexin/services/commerce/src/modules/cart/03_application_yingyong/CartOperations.ts:9-80`
- `01_core_hexin/services/commerce/src/modules/cart/CartPort.ts:1-16`
- `01_core_hexin/services/commerce/src/modules/webbusiness/WebBusinessModules.ts:1-28`
- `01_core_hexin/services/commerce/src/modules/webbusiness/WebBusinessOperationIds.ts:1-39`
- `01_core_hexin/services/commerce/src/app/modules.ts:1-45`
- `01_core_hexin/services/commerce/src/foundation/interface/OperationController.ts:96-106`
- `01_core_hexin/packages/contract/src/operations/CommerceOperations.ts:107-109`
- `01_core_hexin/packages/authz/src/PermissionCatalog.ts:94-95`
- `02_platform_pingtai/database/supabase/migrations/20260902010000_restore_public_mall_role_contracts.sql:101-114`
- `02_platform_pingtai/database/supabase/migrations/20260828173000_zhudatuan_web_business_access.sql:335-349`
- `02_platform_pingtai/database/supabase/migrations/20260821019000_create_cart_checkout_order.sql:3-21`

## 四、发现（此批）

### AU-045-F-001：`cart.items.batch` 对新增场景默默失效

- 严重级别：P3
- 模块：`cart`
- 文件：`01_core_hexin/services/commerce/src/modules/cart/03_application_yingyong/CartOperations.ts:54-63`
- 现象：`cart.items.batch` 的每条更新逻辑仅执行 `update cart.item ... where listing_id=$3`，若 listing 不存在则返回 0 且无错误（也不会插入新 item）。
- 影响：对接该接口的调用若期望“补偿式加购”会得到静默无效结果，但不会报错；需确认调用者契约是否只是批量改量而非补充创建。
- 建议：补一条该场景的集成测试；若需求要求“缺失即新增”则应补 `insert`/`upsert` 逻辑。
- 复核状态：待独立复核（与实际前端调用约定确认）。

### AU-045-F-002：`cart.items.batch` 与全局幂等策略不完全一致

- 严重级别：NIT
- 模块：`cart`
- 文件：`01_core_hexin/packages/contract/src/operations/CommerceOperations.ts:109` 与 `01_core_hexin/services/commerce/src/foundation/application/ModuleOperations.ts`
- 现象：契约中 `cart.items.batch` 标记 `idempotency: optional`（实质上不要求），但框架写入入口默认要求 `request.input.idempotency`（`IDEMPOTENCY_KEY_REQUIRED`）。
- 影响：客户端若仅按合约声明发送，可能触发 4xx；但行为模式在本仓库当前多写操作上可重复出现，未限定本模块。
- 建议：将其纳入“运行契约一致性”专题验证；本批不作修复。
- 复核状态：待独立复核（跨模块一致性问题）。

### AU-045-F-003：购物车并发更新缺少显式乐观校验

- 严重级别：P3
- 模块：`cart`
- 文件：`01_core_hexin/services/commerce/src/modules/cart/03_application_yingyong/CartOperations.ts:23-67`
- 现象：`cart.items.put` 和 `cart.items.batch` 在同一事务内增量更新 `cart.item`，未使用 `version`/`if-match` 条件做并发乐观锁控制。
- 影响：高并发下后写覆盖先写（最后提交赢）是可能的；当前代码风格下该风险在业务层可接受/未见补偿，需与体验指标确认。
- 建议：在高并发场景增加压测与 idempotency/版本冲突验证。
- 复核状态：待独立复核。

## 五、独立复核（复核者二）

- 日期：2026-09-14
- 结论：复核三项结论结构不变，未发现 P0/P1 级新增风险；继续维持 `cart` 现阶段高风险等级以 `P3` 为主。
- 复核要点：
  - `AU-045-F-001`：更新链路确实属于“存在但静默失败”类型，不产生错误码，需与调用方契约确认是否应改为补齐式创建。
  - `AU-045-F-002`：契约与框架网关层幂等声明不完全对齐为一致性问题，建议统一到运行契约治理，不作为单点缺陷。
  - `AU-045-F-003`：并发覆盖场景主要为状态一致性风险，当前未见直接可复现的数据毁坏证据。
