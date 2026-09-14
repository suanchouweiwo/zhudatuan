# AU-053（catalog 模块）审计记录

## 一、模块边界与职责

- 模块：`catalog`
- 核心职责：
  - 商品池、商品与 listing 的管理；
  - Listing 可见范围读取与批量上下架；
  - 目录导入作业创建与查询；
  - 对外事件声明为 `catalog.listing.published` / `catalog.listing.unpublished`。
- 对外入口：
  - `ApiMain`（主运营入口）挂载 `catalog` 完整能力；
  - `IdentityRegistrationApiMain` 仅挂载 `catalog.imports.read`（读能力）；
  - `WebBusinessApiMain` 仅挂载 `catalog.listings.read`（前台读取）；
  - `catalogimport` 作业挂载到 `JobsMain`。
- 下游依赖：
  - `PgCatalogImport` 持久化层；
  - `identity`, `access`, `organization`, `notification`（部分回写/事件消费链条）；
  - `runtime.job`、`runtime.outbox`、`runtime.operation`、`runtime.permission`。
- 数据所有权：
  - `catalog.*` 表（`pool`、`poolitem`、`listing`、`product`、`sku`、`importjob`）与导入行表（`importrow`）归 `catalog` 模块；
  - `catalog` 外部副作用主要是通过 outbox 发事件，当前仅在风险决策链路可见。
- 运行进程：
  - HTTP：`services/commerce/src/entry/ApiMain.ts`、`entry/WebBusinessApiMain.ts`、`entry/IdentityRegistrationApiMain.ts`
  - Jobs：`services/commerce/src/app/jobs.ts` 通过 `catalogimport` 映射到 `CatalogImportProcessor`。
- 发布单元：
  - `services/commerce`（`zhudatuan-commerce-api` 及 `zhudatuan-commerce-jobs`）。

## 二、调用链核验（从运行入口反推）

1. 模块注册与运行装配
  - `catalogManifest` 声明 12 个 operation 与 `http` / `jobs` 入口；
    - 证据：`modules/catalog/module.manifest.ts:5-29`
  - `CatalogModule`（`defineModule('catalog', ['partner'], catalogOperations)`）被 `BUSINESS_MODULES` 引入；
    - 证据：`modules/catalog/CatalogModule.ts:1-9`、`app/modules.ts:9,36-42`

2. 入口分流与权限边界
  - 主运营入口 `ApiMain` 注入 `CatalogModule`；
  - `IdentityRegistrationApiMain` 仅通过 `CATALOG_OPERATOR_READ_OPERATION_IDS` 注入 `catalog.imports.read`；
  - `WebBusinessApiMain` 通过 `WEB_CATALOG_OPERATION_IDS` 仅暴露 `catalog.listings.read`；
    - 证据：`entry/IdentityRegistrationApiMain.ts:9-13,36-47`、`modules/catalog/IdentityOperatorCatalogModule.ts:4-6`、`modules/webbusiness/WebBusinessModules.ts:27-33`、`modules/webbusiness/WebBusinessOperationIds.ts:13-15`。

3. 业务能力与作业链路
  - `catalog` 写能力集中在 `CatalogOperations.ts`：`pools.allocate`、`listings.batch` 等；
  - `catalog.imports.create/read` 由 `CatalogImportOperations.ts` 实现；
  - 作业处理器 `CatalogImportProcessor` 由 `CatalogImportJob` 映射；
    - 证据：`modules/catalog/03_application_yingyong/CatalogOperations.ts:12-151`、`modules/catalog/03_application_yingyong/CatalogImportOperations.ts:9-34`、`modules/catalog/05_interface_jieru/job/CatalogImportJob.ts:1-9`、`app/jobs.ts:103,159-160`。

4. 契约与运行映射一致性
  - 合约声明了 `catalog.*` 全量操作（含 `pool allocate`、`listings batch`、`imports create/read`）；
  - `identity` 与 `webbusiness` 入口测试仅覆盖了读路径与读侧写法；
    - 证据：`packages/contract/src/operations/CommerceOperations.ts`（`catalog.pools.allocate`、`catalog.listings.batch`、`catalog.imports.create/read` 路径）；
      `packages/sdk/src/operations/catalog.ts:90-163`；
      `entry/WebBusinessApiEntrypoint.test.ts:68-70`；
      `entry/IdentityRegistrationApiEntrypoint.test.ts:229`。

## 三、关键发现

### AU-053-F-001：`catalog.pools.allocate` 越权复制边界缺口（权限与范围顺序）

- 严重级别：P3
- 模块：`catalog`
- 文件：
  - `01_core_hexin/services/commerce/src/modules/catalog/03_application_yingyong/CatalogOperations.ts:44-57`
- 当前行为：
  - `catalog.pools.allocate` 在插入新 pool 后，先执行 `insert ... catalog.poolitem ... where item.pool_id=$2` 复制源池商品，再在最后校验 `body.scope` 与 `access.scope.id`（非平台场景）。
- 影响：
  - 在调用方能猜测/持有其他 `poolId` 的情况下，可能先创建并复制他人 scope 的池内容；违反“入参校验前置”的安全与边界原则，形成跨 scope 数据混淆风险。
- 建议方向：
  - 将 `body.scope` 与 `path.poolid` 的所属范围、存在性校验前置；并为 copy 行为设定明确错误返回，避免先入库再回退。

### AU-053-F-002：`catalog.listings.batch` 对非法 `action` 不拒绝直接落库

- 严重级别：P3
- 模块：`catalog`
- 文件：
  - `01_core_hexin/services/commerce/src/modules/catalog/03_application_yingyong/CatalogOperations.ts:138-149`
- 当前行为：
  - `state = body.action === 'publish' ? 'published' : 'unpublished'`；
  - 非 `publish`/`unpublish` 规范动作全部转入 `unpublished` 分支。
- 影响：
  - 运行时对错误输入缺少显式拒绝，客户端契约容错边界与数据库实际变更不一致，放大问题定位成本。
- 建议方向：
  - 增加动作白名单校验并返回稳定错误码；同时保持 `idempotency` 语义明确化。

### AU-053-F-003：`catalog.listings.publish/unpublish` 与模块事件声明未形成统一落库闭环

- 严重级别：P3（观察）
- 模块：`catalog`
- 文件：
  - `01_core_hexin/packages/contract/src/operations/CommerceOperations.ts:70-80`
  - `01_core_hexin/services/commerce/src/modules/catalog/module.manifest.ts:24-27`
  - `01_core_hexin/services/commerce/src/modules/catalog/03_application_yingyong/CatalogOperations.ts:122-135`
  - `01_core_hexin/services/commerce/src/modules/catalog/03_application_yingyong/command/ApplyRiskDecision.ts:6-11`
  - `01_core_hexin/services/commerce/src/app/events.ts:12-16,129-136`
- 当前行为：
  - 模块声明 `publishes: ['catalog.listing.published','catalog.listing.unpublished']`；
  - 但发布/下架操作在实现中仅直接更新 `catalog.listing`，未见统一 outbox 事件写入；风险路径 (`ApplyRiskDecision`) 才明确写入 `catalog.listing.unpublished`。
- 影响：
  - 若系统下游依赖该事件（例如 projection、通知）进行展示/补偿/追踪，则会出现“写入成功但事件缺失”的观测空洞。
- 建议方向：
  - 明确是否业务上需要该事件；
  - 若需要，统一在 `catalog.listings.publish/unpublish` 处发 outbox 或修订 `publishes` 与事件链路。

### AU-053-F-004：catalog 写链路可见性缺口（测试覆盖不完整）

- 严重级别：NIT
- 模块：`catalog`
- 文件：
  - `01_core_hexin/services/commerce/src/modules/catalog/06_tests_ceshi/module.manifest.test.ts:18-33`
  - `01_core_hexin/services/commerce/src/entry/IdentityRegistrationApiEntrypoint.test.ts:47-63,125-249`
  - `01_core_hexin/services/commerce/src/entry/WebBusinessApiEntrypoint.test.ts:49-74`
- 当前行为：
  - 写链路（`pools.allocate`、`listings.batch`、`imports.create`）未在入口级路由测试中形成闭环断言；
  - 当前测试偏重 manifest 与读路径验证。
- 建议方向：
  - 将关键写路由纳入入口级闭环（至少断言 `match` 与状态码/错误码），与运行入口保持一致。

## 四、结论

- `catalog` 是高权重且真实有运行入口的高价值能力域，不属于 G0/G1 删除候选；
- 本批未识别 P0/P1 级缺陷；主要风险集中于边界校验顺序、契约错误输入拒绝、事件发布闭环与入口测试覆盖。

## 五、独立复核（本批状态）

- 该模块缺陷为 `P0/P1` 的待独立复核项暂未触发，预计复核优先级中低；
- 建议下一步单独执行 AU-053 二次复核，侧重：
  1) `catalog.pools.allocate` 的真实 scope 组合是否可被越权访问；
  2) `catalog.listings.batch` 与事件链在联调环境的契约影响；
  3) `catalog` 所有入口运行路径是否一致。
