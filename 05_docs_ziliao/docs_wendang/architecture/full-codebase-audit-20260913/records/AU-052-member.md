# AU-052（member 模块）审计记录

## 一、模块边界与职责

- 模块：`member`
- 核心职责：
  - 成员自服务资料（`member.profile.read`）与地址读写（`member.addresses.*`）
  - 操作员能力：成员目录、邀请、导入作业查询（`member.members.read`、`member.invitations.read`、`member.imports.*`）
- 入口：
  - `ApiMain`（`COMMERCE_MODULES`）承接完整 `member` 集合；
  - `WebBusinessApiMain` 仅承接 `member.profile.read`、`member.addresses.read/manage`；
  - `IdentityRegistrationApiMain` 仅承接 `member.members.read`、`member.invitations.read`、`member.imports.read`（通过 `MEMBER_OPERATOR_READ_OPERATION_IDS`）；
  - `memberimport` 异步作业在 `app/jobs.ts` 里独立注册；
- 下游依赖：
  - `accessPort.member`（读取成员聚合）；
  - `checkout_jiesuan.AddressPort`（地址持久化）；
  - `identities.ensurePending`（待导入身份创建）与 `access.ensureImported`（创建会员关系）。
- 运行进程：
  - HTTP：`services/commerce/src/entry/ApiMain.ts`、`entry/WebBusinessApiMain.ts`、`entry/IdentityRegistrationApiMain.ts`
  - Jobs：`services/commerce/src/entry/JobsMain.ts` 通过 `app/jobs.ts` 的 `registerJobs` 注册 `memberimport`。

## 二、调用链核验（从运行入口反推）

1. 模块装配
   - `memberManifest` 声明 7 个操作并指向 `http` 与 `jobs` 入口；
     - 证据：`modules/member/module.manifest.ts:4-26`
   - `modules/member/05_interface_jieru/MemberModule.ts` 与 `IdentityOperatorMemberModule.ts` 分别在 `COMMERCE_MODULES` 与 operator profile 按不同 operation 集合装配；
     - 证据：`modules/member/05_interface_jieru/MemberModule.ts:1-4`、`IdentityOperatorMemberModule.ts:1-6`。

2. 业务操作实现
   - `memberOperations` 提供 `member.profile.read`、`member.addresses.read`、`member.addresses.manage` 及导入读写；
   - `memberOperatorReadActions` 提供 `member.members.read`、`member.invitations.read`、`member.imports.read`；
     - 证据：`modules/member/03_application_yingyong/MemberOperations.ts:3-64`、`03_application_yingyong/MemberReadOperations.ts:15-133`。

3. 导入/作业链路
   - `member.imports.create` 插入 `member.importjob` 并创建 `runtime.job(kind='memberimport', owner='member')`；
   - `app/jobs.ts` 将 `memberimport` 映射到 `MemberImportProcessor`；
   - `PgMemberImport` 实现 `stage/process/failures/complete/reject/fault` 全流程，包括逐行导入、错误记录与 `runtime.job` 续传；
   - 证据：
     - `modules/member/03_application_yingyong/MemberImportOperations.ts:10-46`
     - `modules/member/05_interface_jieru/jobs_renwu/MemberImportJob.ts:7-10`
     - `app/jobs.ts:102-109,132-175`
     - `modules/member/04_adapters_shixian/persistence/PgMemberImport.ts`。

4. 契约与入口一致性
   - 契约定义见 `contract/CommerceOperations.ts` 与 `sdk/member.ts`，`member.profile.read` 与地址路径一致；
   - `member.invitations.read` 契约为 `/api/v1/member/invitations`（单数 `member`）；
   - 证据：
     - `packages/contract/src/operations/CommerceOperations.ts`（`member.invitations.read` 行）
     - `packages/sdk/src/operations/member.ts`（`bindInvitationsRead` 行）。

## 三、关键发现

### AU-052-F-001：邀请查询路由未在现有入口测试中覆盖（验收证据缺口）

- 严重级别：P3
- 模块：`member`
- 文件：`packages/contract/src/operations/CommerceOperations.ts:53`、`packages/sdk/src/operations/member.ts:55-57`、`entry/IdentityRegistrationApiEntrypoint.test.ts`
- 当前行为：`member.invitations.read` 的契约路径为 `GET /api/v1/member/invitations`，但当前入口级测试未对该路径做正向匹配断言；`IdentityRegistrationApiEntrypoint.test.ts` 仅断言了 `GET /api/v1/members` 与 `GET /api/v1/members/imports/x`。
- 影响：若该运营入口发生路径偏移，属于契约层可观测风险，可能在运行时形成“有实现无回归覆盖”。
- 依据：
  - 契约/SDK 明确了单数路径；
  - 入口测试只覆盖了 `member.members.read` 与 `member.imports.read`。
- 建议方向：补一条 `member.invitations.read` 的入口路由断言并在运行环境一次真路由验证。
- 复核状态：待独立复核（契约-路由-线上响应闭环）。

### AU-052-F-002：`member.importjob.cursor_value` 数据类型与处理逻辑不一致

- 严重级别：NIT
- 模块：`member`
- 文件：`02_platform_pingtai/database/supabase/migrations/20260821015000_create_capability_member.sql:81-83`、`modules/member/04_adapters_shixian/persistence/PgMemberImport.ts:48-89`
- 当前行为：迁移定义 `member.importjob.cursor_value` 为 `text`，而作业处理逻辑按数字页码执行 `for update`、`row_number > cursor`、`cursor_value + 1`、续传 `cursor_value`。
- 影响：类型隐式转换虽可工作，但会放大“边界索引一致性”风险（尤其在异常与后续迁移演进下）；目前未见直接数据损坏证据。
- 建议方向：将 `cursor_value` 演进为 `integer/bigint` 并通过回填/兼容脚本统一比较逻辑。
- 复核状态：待独立复核（迁移兼容链条 + 压测）。

### AU-052-F-003：`member.imports.create` 在测试中缺少独立入口闭环验证

- 严重级别：NIT
- 模块：`member`
- 文件：`modules/member/03_application_yingyong/MemberImportOperations.ts:10-25`、`entry/IdentityRegistrationApiEntrypoint.test.ts:200-201`、`entry/WebBusinessApiEntrypoint.test.ts`
- 当前行为：`member.imports.create` 在 `ApiMain` 和 `member` 作业链条中存在实现与入口，但当前审计周期内没有针对该写操作的入口级路由断言测试。
- 影响：接口真实可达性与幂等行为未形成生产入口验证闭环，主要是治理可见性风险。
- 建议方向：新增 `POST /api/v1/members/imports` 的路由与 idempotency 断言、对象存储 mock 或受控集成验证。
- 复核状态：待独立复核。

## 四、结论

- `member` 模块是高耦合但完整的线上能力域，不属于删除候选（G0）。
- 当前未识别 P0/P1 级缺陷；主要是入口验证闭环与类型治理层面的 NIT/P3 风险。

## 五、独立复核（复核者二）结论

- 结论 1：`AU-052-F-001` 仍成立，且为高可信证据。  
  - 依据：
    - `IdentityRegistrationApiMain.ts:39` 仅将 `MEMBER_OPERATOR_READ_OPERATION_IDS`（读权限集合）注入入口，不包含 `member.imports.create`；
    - `IdentityRegistrationApiEntrypoint.test.ts:125-140` 与 `200-201` 的 `route.match` 校验中，虽然校验了 `member.invitations.read` 与 `member.imports.read` 的操作 ID（`85-87`、`129-137`、`200-201`），但缺失 `'/api/v1/member/invitations'` 的路由映射断言；
    - `CommerceOperations.ts:53` 真实契约是 `/api/v1/member/invitations`（单数 `member`）；
  - 影响说明：确认是“测试缺失入口断言”导致的可见性风险，而非当前代码里已不存在该能力。  
  - 建议方向：保留该项为 NIT，优先补充一条入口路由断言。

- 结论 2：`AU-052-F-002` 不构成本批阻断级问题，但仍需保守处理。  
  - 依据：
    - 迁移定义将 `member.importjob.cursor_value` 设为 `text`（`.../20260821015000_create_capability_member.sql:81`）；
    - 作业实现将其当数值游标使用：`cursor_value + 1`、`row_number > cursor_value`，并回写 `cursor_value`（`PgMemberImport.ts:48-53`）；
    - 当前数据库层未出现直接异常证据；但隐含类型漂移与排序边界风险仍存在。
  - 结论：保留为 NIT，不升级为 P 级；作为治理复核清单保留。

- 结论 3：`AU-052-F-003` 结论更新为“设计边界一致，不构成本批缺陷”。  
  - 依据：
    - `IdentityRegistrationApiMain.ts` 入口 operation 集合仅含 `MEMBER_OPERATOR_READ_OPERATION_IDS`（仅读）；
    - 写入创建操作 `member.imports.create` 位于 `memberImportOperations.ts` 并由 `memberImportOperations` 暴露，但未纳入 `IdentityRegistrationApiEntrypoint` 的 `operationIds` 运行集合（`IdentityRegistrationApiEntrypoint.test.ts:125-140`）。
  - 说明：能力存在于模块与接口层，但被有意限定在非 Identity registration 主入口，属于职责边界问题而非直接缺陷。应在后续修订时确认是否应外放创建入口，并补齐对应闭环。

## 六、修复策略建议（不在当前批执行）

- 优先做入口测试补齐（`/api/v1/member/invitations`），并复核 `member.imports.create` 的承载入口是谁；  
- 若将 `member.imports.create` 作为对外入口启用，应同步放宽 `IdentityRegistrationApiMain` 的 operation 集合并补齐线上路由验真；  
- `cursor_value` 类型问题建议在后续数据库变更批次中一次性做迁移兼容演进（字段类型+回填+回归测试）。
