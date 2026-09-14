# 02-runtime-map.md

## Commerce 运行入口

- API 入口：`01_core_hexin/services/commerce/src/entry/ApiMain.ts`、`ApiBootstrap.ts`、`CommerceRuntime.ts`
- 任务入口：`01_core_hexin/services/commerce/src/entry/FullJobsMain.ts`、`JobsBootstrap.ts`
- Webhooks/支付/发布入口：各自独立 `*Entrypoint`，通过同一 `CommerceRuntime` 进行依赖注入与权限栈。

## Audit 路由注册与执行

1. `modules.ts` 引入 `AuditModule` 到 `BUSINESS_MODULES`。
2. `AuditModule`（`05_interface_jieru/AuditModule.ts`）在 `ModuleRegistry` 中声明 module id `audit`，并接入 `auditRoutes`。
3. `auditRoutes` 返回 `ModuleOperations('audit', ...)`，绑定 `getAuditRecordsOperations`。
4. `OperationController` 使用 `OperationCatalog` 分发 `audit.records.read` 到 `auditRoutes`。

## 后台作业链路

1. `app/jobs.ts` 注册 `auditarchive`：
   - owner=`audit`
   - queue=`maintenance`
   - 处理类 `AuditArchiveJobProcessor`
2. `JobsBootstrap` 由 `registerJobs` 注入处理器，最终进入 worker 循环消费 `runtime.job` 队列。
3. 归档任务链：`archiveBatch` -> `upload/recover` -> `completeArchive` -> `scheduleArchive`。

## Purchase API 专用运行入口与分流（待复核）

1. `PurchaseApiMain.ts` 通过 `bootstrapApi` 启动 `PURCHASE_MODULES` 作为独立运行入口，监听 `127.0.0.1:4323` 的 `purchase-only` profile。
   - 配置入口：`01_core_hexin/services/commerce/src/entry/PurchaseApiMain.ts`、`02_platform_pingtai/infrastructure/zhudatuan/aliyun/systemd/zhudatuan-purchase-api.service`
2. 支付意图查询接口与商户下单链路在 purchase runtime 对应 operation：
   - `checkout.quote.create`
   - `order.orders.create`
   - `payment.intents.create`
   - `payment.intents.read`
   - 来源：`01_core_hexin/services/commerce/src/modules/purchase/PurchaseModules.ts`、`PurchaseOperations.ts`、`operations.yml`
3. `api.zhudatuan.com` 的 Caddy 规则目前将 `/api/v1/payments/intents/*` 指向 4323，其余 `/api/v1/*` 指向 3001（webbusiness）；该分流点与 purchase 代码契约有待线下/线上闭环复核。
4. `WebBusiness` 侧（`web-business-only` profile）明确不含 `checkout.quote.create` / `order.orders.create` / `payment.intents.create`，运行时返回 null（测试可见）。
   - 参见：`01_core_hexin/services/commerce/src/entry/WebBusinessApiEntrypoint.test.ts`、`01_core_hexin/services/commerce/src/entry/WebBusinessApiMain.ts`
