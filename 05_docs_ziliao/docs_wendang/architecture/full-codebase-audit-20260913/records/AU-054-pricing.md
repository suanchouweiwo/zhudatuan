# AU-054（pricing 模块）审计记录

## 一、模块边界与职责

- 模块：`pricing`
- 核心职责：
  - 价格规则创建与发布（用于下单前的优惠/限制策略执行）。
  - 前台商品价格读取（基于激活报价表与有效期）。
- 对外入口：
  - `ApiMain`（`COMMERCE_MODULES`）承接 `pricing.rules.*` 与 `pricing.offers.read`。
  - `WebBusinessApiMain` 通过 `WEB_PRICING_OPERATION_IDS` 仅承接 `pricing.offers.read`。
- 下游依赖：
  - `catalog`（`requires`）
  - `checkout_jiesuan`（`pricing.rule` 查询与折扣应用）
  - `Contract/SDK`（统一 operation 定义）
- 数据所有权：
  - `pricing.rule / pricing.pricebook / pricing.price / pricing.quote` 属于 `pricing` 业务区；`pricing.quote` 同时承担 quote 与折扣计算上下文。
- 运行进程：
  - HTTP：`services/commerce/src/entry/ApiMain.ts`
  - WebBusiness：`services/commerce/src/entry/WebBusinessApiMain.ts`

## 二、调用链核验（从运行入口反推）

1. 模块装配与注册
   - `pricingManifest` 声明 `pricing.offers.read / pricing.rules.create / pricing.rules.publish`，HTTP 入口为 `pricingOperations`。
   - `PricingModule` 在 `BUSINESS_MODULES`/`COMMERCE_MODULES` 内按顺序装配。
   - 证据：
     - `modules/pricing/module.manifest.ts:10-18`
     - `modules/pricing/05_interface_jieru/PricingModule.ts:1-4`
     - `app/modules.ts:26,37-38`
     - `entry/ApiMain.ts:5-13`
2. 业务操作实现
   - `pricing.rules.create`：`body.kind` 与 `body.condition/effect` 直接透传入库（仅做最小字段格式转换）；写入 `status='draft'`。
   - `pricing.rules.publish`：按 `id + status='draft' (+version?expected)` 变更为 `published`。
   - `pricing.offers.read`：根据 `access.scope.id` 与 `sku` 查询有效 pricebook 与最新生效价格。
   - 证据：
     - `modules/pricing/03_application_yingyong/PricingOperations.ts:23-37`
3. 契约与 SDK 对齐
   - Contract 与 SDK 均收录 `pricing.rules.create`、`pricing.rules.publish`、`pricing.offers.read`。
   - `pricing.rules.publish` 在 SDK 标记 `idempotent: true`。
   - 证据：
     - `packages/contract/src/operations/CommerceOperations.ts:81-83`
     - `packages/sdk/src/operations/pricing.ts:35-45`
4. WebBusiness 侧入口限制
   - `WEB_PRICING_OPERATION_IDS` 明确仅导出 `pricing.offers.read`。
   - `WebPricingOperations` 仅实现只读查询。
   - 证据：
     - `modules/webbusiness/WebBusinessOperationIds.ts:17-19`
     - `modules/webbusiness/WebBusinessModules.ts:28-33`
     - `modules/webbusiness/WebPricingOperations.ts:1-23`
5. 下游调用与数据约束
   - `pricing.rule` 约束为 `condition/effect` JSONB object。
   - 下游 `QuoteReader` 只消费 `status='published'` 的规则。
   - 证据：
     - `02_platform_pingtai/database/supabase/migrations/20260821017000_create_catalog_pricing.sql:195-200`
     - `modules/checkout_jiesuan/03_application_yingyong/queries_duqu/QuoteReader.ts:188-190`

## 三、关键发现

### AU-054-F-001：`pricing.rules.publish` 契约标记为幂等但实现按 draft 再发布，已发布规则再次调用会回报冲突

- 严重级别：P3
- 文件：
  - `modules/pricing/03_application_yingyong/PricingOperations.ts:33-35`
  - `packages/contract/src/operations/CommerceOperations.ts:82`
  - `packages/sdk/src/operations/pricing.ts:44`
- 当前行为：`pricing.rules.publish` 虽在 SDK 标记 `idempotent: true`，但 SQL 只允许 `status='draft'` 的规则更新。
- 影响：调用方重试/重复确认同一规则时，会在首次成功后返回 `VERSION_CONFLICT`，违背幂等预期，干扰上层重试策略。
- 建议方向：统一契约/实现幂等定义（要么放宽发布条件并返回统一幂等态，要么 SDK/contract 标记为非幂等）。
- 复核状态：待独立复核。

### AU-054-F-002：`pricing.rules.create` 对规则语义字段几乎无约束，依赖下游消费期发现错误

- 严重级别：NIT
- 文件：
  - `modules/pricing/03_application_yingyong/PricingOperations.ts:26-28`
  - `02_platform_pingtai/database/supabase/migrations/20260821017000_create_catalog_pricing.sql:195-200`
  - `modules/checkout_jiesuan/03_application_yingyong/queries_duqu/QuoteReader.ts:188-190`
- 当前行为：`kind`、`condition`、`effect` 只有最小类型入参约束（`condition/effect` 只做对象化写入并交由数据库 JSONB 检查）。
- 影响：规则语义错误可能绕过创建期校验并在下单期触发更复杂的运行异常。当前影响主要为契约可观测性与问题定位成本，不构成已验证数据破坏。
- 建议方向：引入最小策略 schema 校验；对未知 `kind` 进行白名单与版本兼容校验。
- 复核状态：待独立复核。

### AU-054-F-003：`pricing` 写路由契约闭环只覆盖 manifest，入口与运行断言不完整

- 严重级别：NIT
- 文件：
  - `modules/pricing/module.manifest.ts:10-10`
  - `modules/pricing/06_tests_ceshi/module.manifest.test.ts:12-18`
  - `entry/WebBusinessApiEntrypoint.test.ts:18-33`
  - `entry/IdentityRegistrationApiEntrypoint.test.ts:47-63`
- 当前行为：`pricing.rules.create/publish` 在运行定义存在，但 `IdentityRegistration/WebBusiness` 侧测试对这些写入口的 route 级闭环断言不足。
- 影响：该缺口影响“线上可达性与重试语义”验证，不直接改变当前运行行为。
- 建议方向：补齐单独的 `pricing` 写路由与错误码断言。
- 复核状态：待独立复核。

## 四、结论

- `pricing` 是高价值交易能力模块：下游 quote/checkout、支付与订单链路均依赖其规则与报价读。
- 该模块存在可执行边界和幂等语义不一致问题，应优先在 P2~P3 级别治理清单中保留。

## 五、独立复核（复核者二）建议

- 建议复核重点：
  1) 在受控环境分别验证发布重复调用语义；
  2) 验证 `kind` 非预期值在 quote 阶段的异常传播；
  3) 补齐 `pricing.rules.create/publish` 的入口路由回归验证。
