# 05-dead-code-candidates.md

## G 分类汇总（当前批次）

### G0（不是垃圾）
- `01_core_hexin/services/commerce/src/modules/audit/module.manifest.ts`
- `01_core_hexin/services/commerce/src/modules/audit/AuditModule.ts`
- `01_core_hexin/services/commerce/src/modules/audit/05_interface_jieru/http/AuditRoutes.ts`
- `01_core_hexin/services/commerce/src/modules/audit/03_application_yingyong/query/GetAuditRecords.ts`
- `01_core_hexin/services/commerce/src/modules/audit/03_application_yingyong/command/RecordAudit.ts`
- `01_core_hexin/services/commerce/src/modules/audit/04_adapters_shixian/persistence/PgAuditRepository.ts`
- `01_core_hexin/services/commerce/src/modules/audit/05_interface_jieru/job/AuditArchiveJob.ts`
- `01_core_hexin/services/commerce/src/app/jobs.ts`（`auditarchive` 条目）
- `01_core_hexin/services/commerce/src/modules/cart/module.manifest.ts`
- `01_core_hexin/services/commerce/src/modules/cart/03_application_yingyong/CartOperations.ts`
- `01_core_hexin/services/commerce/src/modules/cart/05_interface_jieru/CartModule.ts`
- `01_core_hexin/services/commerce/src/modules/cart/05_interface_jieru/CartPort.ts`
- `01_core_hexin/services/commerce/src/modules/cart/06_tests_ceshi/module.manifest.test.ts`
- `01_core_hexin/services/commerce/src/modules/cart/CartPort.ts`（`order` 模块收口转换）

### G1 / G2 / G3 / GX（当前未入选）
- G2（待独立复核）：
  - `01_core_hexin/services/commerce-api/src/api/publicRoutes.ts`（`handleLogin` / `handleRegisteredCredentialDiscovery` / `handleInitialPasswordChange` 等函数当前无路由分发入口；但该文件同时承载 `handleProducts`，不应直接清理整文件）
- G1 / G2 / G3 / GX（本批更新）：
  - `01_core_hexin/services/commerce/src/modules/purchase/PurchaseOperations.ts`：当前无高信度删线候选；文件承担核心交易职责，且由 `PurchaseApiMain` + `PURCHASE_MODULES` 直接承载。
  - `01_core_hexin/services/commerce/src/modules/purchase/PurchaseModules.ts`：无可删候选，承载交易三段能力（checkout/order/payment）运行入口。
  - `01_core_hexin/services/commerce/src/modules/purchase/module.manifest.ts`：无可删候选；声明 `purchase` 数据发布与运行入口绑定。
  - `01_core_hexin/services/commerce/src/modules/purchase/PurchaseSessionResolver.ts`：无可删候选；为支付链路执行入口强制 audience 校验。
  - `01_core_hexin/services/commerce/src/modules/order_dingdan/03_application_yingyong/commands_xieru/PlaceOrder.ts`：高耦合交易核心，当前保留高风险，不进入 G3。

## 复核要求

- G 系统不做删除与改动，仅作为后续批次回归依据更新。
