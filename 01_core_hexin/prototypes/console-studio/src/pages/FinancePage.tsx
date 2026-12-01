import React, { useState } from 'react';
import {
  CircleDollarSign,
  AlertTriangle,
  FileSpreadsheet,
  CheckCircle,
  Clock,
  ArrowRight,
  Filter,
  DollarSign,
  Receipt,
  Scale,
} from 'lucide-react';
import { DataTable, Column } from '../design-system/components/DataTable';
import { Toolbar } from '../design-system/components/Toolbar';
import { StatusBadge } from '../design-system/components/StatusBadge';
import { Button } from '../design-system/components/Button';
import { Drawer } from '../design-system/components/Drawer';
import { Select } from '../design-system/components/Select';
import { MOCK_FINANCE, FinanceSettlement } from '../mock/data';
import { useToast } from '../design-system/components/Toast';

export const FinancePage: React.FC<{ density: 'comfortable' | 'compact' }> = ({ density }) => {
  const { success, warning } = useToast();
  const [data, setData] = useState<FinanceSettlement[]>(MOCK_FINANCE);
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [activeBatch, setActiveBatch] = useState<FinanceSettlement | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const filteredData = data.filter((item) => {
    const matchSearch =
      !search ||
      item.batchNo.includes(search) ||
      item.merchantOrNode.includes(search) ||
      item.auditor.includes(search);
    const matchStatus = selectedStatus === 'ALL' || item.status === selectedStatus;
    return matchSearch && matchStatus;
  });

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
      success('财务结算流水已重新校准', '三方支付通道对账单已就绪');
    }, 400);
  };

  const handleApproveSettlement = (batch: FinanceSettlement) => {
    setData((prev) =>
      prev.map((b) =>
        b.id === batch.id ? { ...b, status: '已结算', auditor: '李后翼 (运营总监)' } : b
      )
    );
    if (activeBatch && activeBatch.id === batch.id) {
      setActiveBatch({ ...activeBatch, status: '已结算', auditor: '李后翼 (运营总监)' });
    }
    success(`结算批次 [${batch.batchNo}] 终审放款通过`, '资金指令已发送至银企直连代付池');
  };

  const columns: Column<FinanceSettlement>[] = [
    {
      key: 'batchNo',
      title: '结算批次号 / 对账周期',
      render: (record) => (
        <div className="flex flex-col">
          <span className="font-mono text-xs font-semibold text-[var(--console-brand)]">
            {record.batchNo}
          </span>
          <span className="text-[11px] text-[var(--console-text-muted)] tabular-nums font-mono">
            {record.period}
          </span>
        </div>
      ),
    },
    {
      key: 'merchantOrNode',
      title: '结算主体 / 分拨节点',
      render: (record) => (
        <span className="font-medium text-[var(--console-text)]">{record.merchantOrNode}</span>
      ),
    },
    {
      key: 'orderCount',
      title: '结算单量',
      align: 'right',
      render: (record) => (
        <span className="font-mono tabular-nums text-xs text-[var(--console-text-secondary)]">
          {record.orderCount} 笔
        </span>
      ),
    },
    {
      key: 'grossAmount',
      title: '交易毛额',
      align: 'right',
      render: (record) => (
        <span className="font-mono tabular-nums text-xs text-[var(--console-text)]">
          ￥{record.grossAmount.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      key: 'commissionFee',
      title: '平台扣点/佣金',
      align: 'right',
      render: (record) => (
        <span className="font-mono tabular-nums text-xs text-[var(--console-text-muted)]">
          -￥{record.commissionFee.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      key: 'netSettlement',
      title: '应付净结算额',
      align: 'right',
      sortable: true,
      render: (record) => (
        <span className="font-mono tabular-nums text-xs font-bold text-[var(--console-brand)]">
          ￥{record.netSettlement.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      key: 'status',
      title: '对账状态',
      render: (record) => {
        const statusMap: Record<string, 'success' | 'warning' | 'error' | 'neutral'> = {
          已结算: 'success',
          待对账: 'warning',
          存在差异: 'error',
          已冻结: 'neutral',
        };
        return (
          <div className="flex flex-col gap-0.5">
            <StatusBadge variant={statusMap[record.status] || 'neutral'} label={record.status} />
            {record.discrepancyAmount !== undefined && (
              <span className="text-[10px] font-mono text-[var(--console-danger-text)] tabular-nums font-semibold">
                差异: ￥{record.discrepancyAmount.toFixed(2)}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'actions',
      title: '操作',
      align: 'right',
      render: (record) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => setActiveBatch(record)}
            className="text-xs font-medium text-[var(--console-accent)] hover:underline cursor-pointer px-1 py-0.5"
          >
            核对明细
          </button>
          {record.status === '待对账' && (
            <button
              onClick={() => handleApproveSettlement(record)}
              className="text-xs font-medium text-[var(--console-success-text)] hover:underline cursor-pointer px-1 py-0.5"
            >
              签批放款
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* 财务顶栏摘要指标 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="enterprise-card p-4 bg-[var(--console-surface)] border-l-2 border-l-[var(--console-brand)]">
          <span className="text-xs text-[var(--console-text-muted)]">本周期已结算总额</span>
          <div className="text-xl font-bold font-mono text-[var(--console-text)] tabular-nums mt-1">
            ￥461,890.00
          </div>
          <span className="text-[11px] text-[var(--console-success-text)] mt-1 block">已完成银企直连打款</span>
        </div>
        <div className="enterprise-card p-4 bg-[var(--console-surface)] border-l-2 border-l-[var(--console-warning)]">
          <span className="text-xs text-[var(--console-text-muted)]">待终审结算金额</span>
          <div className="text-xl font-bold font-mono text-[var(--console-warning-text)] tabular-nums mt-1">
            ￥207,480.00
          </div>
          <span className="text-[11px] text-[var(--console-text-muted)] mt-1 block">共 1 批次待审核确认</span>
        </div>
        <div className="enterprise-card p-4 bg-[var(--console-surface)] border-l-2 border-l-[var(--console-danger)]">
          <span className="text-xs text-[var(--console-text-muted)]">待排查差异金额</span>
          <div className="text-xl font-bold font-mono text-[var(--console-danger-text)] tabular-nums mt-1">
            -￥1,280.00
          </div>
          <span className="text-[11px] text-[var(--console-danger-text)] mt-1 block">抖音电商分店退款流水时间差</span>
        </div>
      </div>

      {/* 统一工具栏 */}
      <Toolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="检索批次号、结算主体、审核员..."
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
        filters={
          <div className="w-36">
            <Select
              size="sm"
              value={selectedStatus}
              onChange={setSelectedStatus}
              options={[
                { value: 'ALL', label: '所有对账状态' },
                { value: '已结算', label: '已结算' },
                { value: '待对账', label: '待对账' },
                { value: '存在差异', label: '存在差异' },
              ]}
            />
          </div>
        }
        actions={
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<FileSpreadsheet className="w-3.5 h-3.5" />}
            onClick={() => warning('导出对账单', '正在生成本月全渠道银企结算明细表 (XLSX)')}
          >
            导出结算清单
          </Button>
        }
      />

      {/* 数据表格 */}
      <DataTable<FinanceSettlement>
        columns={columns}
        dataSource={filteredData}
        rowKey={(r) => r.id}
        density={density}
        emptyText="暂无符合条件的结算批次"
        pagination={{
          current: 1,
          pageSize: 10,
          total: filteredData.length,
          onChange: () => {},
        }}
      />

      {/* 结算批次对账详情抽屉 */}
      <Drawer
        isOpen={!!activeBatch}
        onClose={() => setActiveBatch(null)}
        title={activeBatch ? `结算批次复核 · ${activeBatch.batchNo}` : ''}
        subtitle={activeBatch ? `主体: ${activeBatch.merchantOrNode} · 周期: ${activeBatch.period}` : ''}
        width="lg"
        footer={
          activeBatch && (
            <div className="flex items-center justify-between w-full">
              <div className="text-xs text-[var(--console-text-muted)]">
                终审人: <strong className="text-[var(--console-text)]">{activeBatch.auditor}</strong>
              </div>
              <div className="flex items-center gap-2">
                {activeBatch.status === '待对账' && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleApproveSettlement(activeBatch)}
                  >
                    终审签批并执行放款
                  </Button>
                )}
                {activeBatch.status === '存在差异' && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      warning('差异核实单已发起', '已通知抖音渠道商务与财务专员核对退款时戳');
                    }}
                  >
                    发起三方流水平账工单
                  </Button>
                )}
                <Button variant="secondary" size="sm" onClick={() => setActiveBatch(null)}>
                  关闭
                </Button>
              </div>
            </div>
          )
        }
      >
        {activeBatch && (
          <div className="space-y-6">
            <div className="enterprise-card p-4 bg-[var(--console-canvas)]">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-[var(--console-text-muted)]">本批次实付放款净额</span>
                  <div className="text-2xl font-bold font-mono text-[var(--console-brand)] tabular-nums">
                    ￥{activeBatch.netSettlement.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <StatusBadge
                  variant={
                    activeBatch.status === '已结算'
                      ? 'success'
                      : activeBatch.status === '待对账'
                      ? 'warning'
                      : 'error'
                  }
                  label={activeBatch.status}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-[var(--console-border)] text-xs font-mono">
                <div>
                  <span className="text-[var(--console-text-muted)]">交易毛额: </span>
                  <span className="font-semibold text-[var(--console-text)]">
                    ￥{activeBatch.grossAmount.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--console-text-muted)]">平台扣点: </span>
                  <span className="text-[var(--console-danger-text)] font-semibold">
                    -￥{activeBatch.commissionFee.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--console-text-muted)]">有效单量: </span>
                  <span className="text-[var(--console-text)]">{activeBatch.orderCount} 笔</span>
                </div>
                <div>
                  <span className="text-[var(--console-text-muted)]">更新时间: </span>
                  <span className="text-[var(--console-text-muted)]">{activeBatch.updatedAt}</span>
                </div>
              </div>
            </div>

            {/* 差异分析分区 (如果有差异) */}
            {activeBatch.discrepancyAmount !== undefined && (
              <div className="enterprise-card p-4 border-l-3 border-l-[var(--console-danger)] bg-[var(--console-danger-bg)]/20">
                <h5 className="text-xs font-bold text-[var(--console-danger-text)] flex items-center gap-1.5 mb-2">
                  <AlertTriangle className="w-4 h-4" />
                  <span>差异比对详情 (Discrepancy Analysis)</span>
                </h5>
                <p className="text-xs text-[var(--console-text-secondary)] leading-relaxed">
                  系统核算订单总额为 ￥98,500.00，而抖音渠道推送的结算对账单金额为 ￥97,220.00，
                  产生 <strong>￥-1,280.00</strong> 差异。
                  <br />
                  <strong>排查原因：</strong>2笔发生于 03-22 23:58 的买家退款单在抖音侧跨日冲正，
                  导致T+1账单时间戳切分不一致。建议进行跨期调账冲抵。
                </p>
              </div>
            )}

            {/* 关联订单流水抽样 */}
            <div className="enterprise-card p-4">
              <h5 className="text-xs font-bold text-[var(--console-text)] mb-3 flex items-center gap-1.5">
                <Receipt className="w-4 h-4 text-[var(--console-brand)]" />
                <span>结算批次关联订单采样</span>
              </h5>
              <div className="border border-[var(--console-border-strong)] rounded-[2px] overflow-hidden text-xs font-mono">
                <div className="p-2.5 bg-[var(--console-canvas)] border-b border-[var(--console-border-strong)] flex justify-between font-medium">
                  <span>订单编号</span>
                  <span>实付金额</span>
                  <span>平台抽成 (5%)</span>
                  <span>净入账</span>
                </div>
                <div className="divide-y divide-[var(--console-border)] bg-[var(--console-surface)]">
                  <div className="p-2.5 flex justify-between">
                    <span className="text-[var(--console-brand)]">LK-ORD-20260404-9021</span>
                    <span>￥736.00</span>
                    <span className="text-[var(--console-text-muted)]">￥36.80</span>
                    <span className="font-semibold text-[var(--console-success-text)]">￥699.20</span>
                  </div>
                  <div className="p-2.5 flex justify-between">
                    <span className="text-[var(--console-brand)]">LK-ORD-20260404-8932</span>
                    <span>￥249.00</span>
                    <span className="text-[var(--console-text-muted)]">￥12.45</span>
                    <span className="font-semibold text-[var(--console-success-text)]">￥236.55</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};
