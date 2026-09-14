# AU-044（audit 模块）审计记录

## 一、模块边界与职责

- 模块：`audit`  
- 职责：运行时审计记录读取、记录落库、归档作业执行与可见性控制。  
- 运行入口：
  - `getAuditRecords` 只读接口：`audit.records.read`
  - `RecordAudit` 统一审计落盘链路（多模块共用）
  - `AuditArchiveJob` 归档作业（`jobs` runtime）
- 上游调用：
  - 多个业务模块写入 `RecordAudit`；
  - 内部发布作业读取 `audit.archiveref` 执行归档。

## 二、关键发现（对照 `04-findings.md`）

### AU-044-F-001：`audit.records.read` 访问控制与高敏字段审计

- 严重级别：NIT  
- 模块：`audit`
- 文件：  
  - `01_core_hexin/services/commerce/src/modules/audit/03_application_yingyong/query/GetAuditRecords.ts:1-12`  
  - `01_core_hexin/services/commerce/src/modules/audit/module.manifest.ts:1-24`（`requireAccess` 与 operation 绑定）
- 结论：`getAuditRecordsOperations` 通过访问上下文过滤 scope，权限链条已闭合，未发现可直接删除或越权写入证据。  
- 建议：回归补一条“未授权/跨 scope 调用”验收用例用于持续性回归。

### AU-044-F-002：归档作业 `auditarchive` 并发/恢复性

- 严重级别：NIT（待复核）  
- 模块：`audit`
- 文件：  
  - `01_core_hexin/services/commerce/src/modules/audit/05_interface_jieru/job/AuditArchiveJob.ts:1-95`  
  - `01_core_hexin/services/commerce/src/modules/audit/05_interface_jieru/job/AuditArchiveJob.ts`（对象体量上限约束字段）
- 结论：在回滚和失败路径上有事务回滚保护，未见直接数据损坏证据；但对象体量阈值（`MAXIMUM_OBJECT`）与并发压力应补压测验证。

## 三、结论

- 未识别可直接删除（G3）证据，`audit` 属于线上运行数据审计核心边界。  
- 本批未发现 P0/P1；当前保守结论为治理与可观察性改进项。  
- 与 AU-045~052 一致：建议保持“未改代码”前提下完成线上复验后再讨论优化优先级。
