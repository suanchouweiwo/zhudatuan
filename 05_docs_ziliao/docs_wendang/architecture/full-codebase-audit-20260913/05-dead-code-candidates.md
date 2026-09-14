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
- G1 / G3 / GX：无新增高信度候选

## 复核要求

- G 系统不做删除与改动，仅作为后续批次回归依据更新。
