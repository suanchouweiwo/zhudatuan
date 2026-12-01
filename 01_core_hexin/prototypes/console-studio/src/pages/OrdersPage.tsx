import React, { useState } from 'react';
import {
  ShoppingCart,
  Search,
  Filter,
  Truck,
  CreditCard,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  User,
  ArrowRight,
} from 'lucide-react';
import { DataTable, Column } from '../design-system/components/DataTable';
import { Toolbar } from '../design-system/components/Toolbar';
import { StatusBadge } from '../design-system/components/StatusBadge';
import { Button } from '../design-system/components/Button';
import { Drawer } from '../design-system/components/Drawer';
import { Modal } from '../design-system/components/Modal';
import { Select } from '../design-system/components/Select';
import { Input } from '../design-system/components/Input';
import { MOCK_ORDERS, OrderRecord } from '../mock/data';
import { useToast } from '../design-system/components/Toast';

export const OrdersPage: React.FC<{ density: 'comfortable' | 'compact' }> = ({ density }) => {
  const { success, warning } = useToast();
  const [data, setData] = useState<OrderRecord[]>(MOCK_ORDERS);
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [selectedChannel, setSelectedChannel] = useState('ALL');
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);
  const [shippingModalOrder, setShippingModalOrder] = useState<OrderRecord | null>(null);
  const [trackingInput, setTrackingInput] = useState('');
  const [expressInput, setExpressInput] = useState('顺丰速运');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const filteredData = data.filter((item) => {
    const matchSearch =
      !search ||
      item.orderNo.includes(search) ||
      item.memberName.includes(search) ||
      item.memberPhone.includes(search);
    const matchStatus = selectedStatus === 'ALL' || item.status === selectedStatus;
    const matchChannel = selectedChannel === 'ALL' || item.channel.includes(selectedChannel);
    return matchSearch && matchStatus && matchChannel;
  });

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
      success('订单流已同步', '已与微信支付网关及仓配中心完成对齐');
    }, 400);
  };

  const handleShipOrder = () => {
    if (!shippingModalOrder) return;
    const updated = {
      ...shippingModalOrder,
      status: '已发货' as const,
      expressCompany: expressInput,
      trackingNo: trackingInput || `SF${Date.now().toString().slice(-10)}`,
      timeline: [
        ...shippingModalOrder.timeline,
        {
          time: new Date().toLocaleTimeString(),
          title: '已打包出库发货',
          description: `${expressInput} 运单号 ${trackingInput || '自动生成'} 已揽收`,
          operator: '李后翼 (运营总监)',
        },
      ],
    };

    setData((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    if (activeOrder && activeOrder.id === updated.id) setActiveOrder(updated);
    setShippingModalOrder(null);
    setTrackingInput('');
    success(`订单 [${updated.orderNo}] 已完成出库发货`, `运单号: ${updated.trackingNo}`);
  };

  const handleApproveRefund = (order: OrderRecord) => {
    const updated = {
      ...order,
      status: '已完成' as const,
      timeline: [
        ...order.timeline,
        {
          time: new Date().toLocaleTimeString(),
          title: '售后退款已原路冲正',
          description: `退款金额 ￥${order.payAmount.toFixed(2)} 已退回至买家原付款账户`,
          operator: '财务对账系统自动结算',
        },
      ],
    };
    setData((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    if (activeOrder && activeOrder.id === updated.id) setActiveOrder(updated);
    success(`订单 [${order.orderNo}] 售后退款审批通过`, '已发起原路退款冲正指令');
  };

  const columns: Column<OrderRecord>[] = [
    {
      key: 'orderNo',
      title: '订单编号 / 下单时间',
      render: (record) => (
        <div className="flex flex-col">
          <span className="font-mono text-xs font-semibold text-[var(--console-brand)]">
            {record.orderNo}
          </span>
          <span className="text-[11px] text-[var(--console-text-muted)] tabular-nums font-mono">
            {record.createdAt}
          </span>
        </div>
      ),
    },
    {
      key: 'memberName',
      title: '买家信息',
      render: (record) => (
        <div className="flex flex-col">
          <span className="font-medium text-[var(--console-text)]">{record.memberName}</span>
          <span className="text-[11px] text-[var(--console-text-muted)] font-mono tabular-nums">
            {record.memberPhone}
          </span>
        </div>
      ),
    },
    {
      key: 'channel',
      title: '交易渠道',
      render: (record) => <span className="text-xs text-[var(--console-text-secondary)]">{record.channel}</span>,
    },
    {
      key: 'payAmount',
      title: '实付金额 / 支付方式',
      align: 'right',
      sortable: true,
      render: (record) => (
        <div className="flex flex-col items-end">
          <span className="font-mono tabular-nums text-xs font-semibold text-[var(--console-text)]">
            ￥{record.payAmount.toFixed(2)}
          </span>
          <span className="text-[11px] text-[var(--console-text-muted)]">{record.payMethod}</span>
        </div>
      ),
    },
    {
      key: 'status',
      title: '履约状态',
      render: (record) => {
        const statusMap: Record<string, 'warning' | 'info' | 'success' | 'error' | 'neutral'> = {
          待付款: 'neutral',
          待发货: 'warning',
          已发货: 'info',
          已完成: 'success',
          售后处理中: 'error',
        };
        return <StatusBadge variant={statusMap[record.status] || 'neutral'} label={record.status} />;
      },
    },
    {
      key: 'actions',
      title: '操作',
      align: 'right',
      render: (record) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => setActiveOrder(record)}
            className="text-xs font-medium text-[var(--console-accent)] hover:underline cursor-pointer px-1 py-0.5"
          >
            详情
          </button>
          {record.status === '待发货' && (
            <button
              onClick={() => {
                setShippingModalOrder(record);
                setTrackingInput(`SF${Date.now().toString().slice(-9)}`);
              }}
              className="text-xs font-medium text-[var(--console-success-text)] hover:underline cursor-pointer px-1 py-0.5"
            >
              发货
            </button>
          )}
          {record.status === '售后处理中' && (
            <button
              onClick={() => handleApproveRefund(record)}
              className="text-xs font-medium text-[var(--console-danger-text)] hover:underline cursor-pointer px-1 py-0.5"
            >
              退款
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* 统一工具栏 */}
      <Toolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="检索订单号、买家姓名或手机号..."
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
        filters={
          <>
            <div className="w-36">
              <Select
                size="sm"
                value={selectedStatus}
                onChange={setSelectedStatus}
                options={[
                  { value: 'ALL', label: '所有履约状态' },
                  { value: '待发货', label: '待发货' },
                  { value: '已发货', label: '已发货' },
                  { value: '已完成', label: '已完成' },
                  { value: '售后处理中', label: '售后处理中' },
                ]}
              />
            </div>
            <div className="w-36">
              <Select
                size="sm"
                value={selectedChannel}
                onChange={setSelectedChannel}
                options={[
                  { value: 'ALL', label: '所有来源渠道' },
                  { value: '微信小程序', label: '微信小程序' },
                  { value: '抖音电商', label: '抖音电商' },
                  { value: '快手小店', label: '快手小店' },
                  { value: '线下智慧大屏', label: '线下智慧大屏' },
                ]}
              />
            </div>
          </>
        }
        actions={
          <Button
            size="sm"
            variant="secondary"
            onClick={() => warning('演示导出功能', '将按当前筛选条件生成 CSV 电子对账单表格')}
          >
            导出订单报表
          </Button>
        }
      />

      {/* 数据表格 */}
      <DataTable<OrderRecord>
        columns={columns}
        dataSource={filteredData}
        rowKey={(r) => r.id}
        selectable
        selectedRowKeys={selectedKeys}
        onSelectChange={setSelectedKeys}
        density={density}
        emptyText="暂无符合条件的订单"
        pagination={{
          current: 1,
          pageSize: 10,
          total: filteredData.length,
          onChange: () => {},
        }}
      />

      {/* 订单详情抽屉 (Medusa / Vendure 风格) */}
      <Drawer
        isOpen={!!activeOrder}
        onClose={() => setActiveOrder(null)}
        title={activeOrder ? `订单明细 · ${activeOrder.orderNo}` : ''}
        subtitle={activeOrder ? `下单时间: ${activeOrder.createdAt} · 渠道: ${activeOrder.channel}` : ''}
        width="lg"
        footer={
          activeOrder && (
            <div className="flex items-center justify-between w-full">
              <div className="text-xs text-[var(--console-text-muted)]">
                支付方式: <strong className="text-[var(--console-text)]">{activeOrder.payMethod}</strong>
              </div>
              <div className="flex items-center gap-2">
                {activeOrder.status === '待发货' && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setShippingModalOrder(activeOrder);
                      setTrackingInput(`SF${Date.now().toString().slice(-9)}`);
                    }}
                  >
                    立即出库发货
                  </Button>
                )}
                {activeOrder.status === '售后处理中' && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleApproveRefund(activeOrder)}
                  >
                    审核通过退款冲正
                  </Button>
                )}
                <Button variant="secondary" size="sm" onClick={() => setActiveOrder(null)}>
                  关闭
                </Button>
              </div>
            </div>
          )
        }
      >
        {activeOrder && (
          <div className="space-y-6">
            {/* 顶部分区：订单概况 */}
            <div className="enterprise-card p-4 bg-[var(--console-canvas)]">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-[var(--console-text-muted)]">实付总额</span>
                  <div className="text-xl font-bold font-mono text-[var(--console-text)] tabular-nums">
                    ￥{activeOrder.payAmount.toFixed(2)}
                  </div>
                </div>
                <StatusBadge
                  variant={
                    activeOrder.status === '已完成'
                      ? 'success'
                      : activeOrder.status === '待发货'
                      ? 'warning'
                      : activeOrder.status === '售后处理中'
                      ? 'error'
                      : 'info'
                  }
                  label={activeOrder.status}
                />
              </div>

              <div className="mt-3 pt-3 border-t border-[var(--console-border)] grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[var(--console-text-muted)]">买家姓名: </span>
                  <span className="font-semibold text-[var(--console-text)]">{activeOrder.memberName}</span>
                </div>
                <div>
                  <span className="text-[var(--console-text-muted)]">联系电话: </span>
                  <span className="font-mono text-[var(--console-text)]">{activeOrder.memberPhone}</span>
                </div>
                <div className="col-span-2 flex items-start gap-1 text-[var(--console-text-secondary)]">
                  <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--console-brand)]" />
                  <span>{activeOrder.shippingAddress}</span>
                </div>
              </div>
            </div>

            {/* 分区2：商品项目明细 */}
            <div className="enterprise-card p-4">
              <h5 className="text-xs font-bold text-[var(--console-text)] mb-3 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[var(--console-brand)]" />
                <span>购买商品明细 ({activeOrder.items.length} 件)</span>
              </h5>
              <div className="border border-[var(--console-border-strong)] rounded-[2px] overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-[var(--console-canvas)] border-b border-[var(--console-border-strong)] text-[var(--console-text-secondary)]">
                    <tr>
                      <th className="p-2">商品名称与规格</th>
                      <th className="p-2 text-right">单价</th>
                      <th className="p-2 text-center">数量</th>
                      <th className="p-2 text-right">小计</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--console-border)] bg-[var(--console-surface)] font-mono">
                    {activeOrder.items.map((it, idx) => (
                      <tr key={idx}>
                        <td className="p-2 font-sans">
                          <p className="font-medium text-[var(--console-text)]">{it.productName}</p>
                          <p className="text-[11px] text-[var(--console-text-muted)]">{it.spec}</p>
                        </td>
                        <td className="p-2 text-right tabular-nums">￥{it.price.toFixed(2)}</td>
                        <td className="p-2 text-center tabular-nums">×{it.quantity}</td>
                        <td className="p-2 text-right tabular-nums font-semibold text-[var(--console-text)]">
                          ￥{it.subtotal.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 分区3：履约与售后时间线 (Timeline) */}
            <div className="enterprise-card p-4">
              <h5 className="text-xs font-bold text-[var(--console-text)] mb-3 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[var(--console-brand)]" />
                <span>订单履约与状态时间线</span>
              </h5>

              <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-[var(--console-selected)]">
                {activeOrder.timeline.map((step, idx) => (
                  <div key={idx} className="relative">
                    <div className="absolute -left-6 top-1 w-2.5 h-2.5 rounded-full bg-[var(--console-accent)] border-2 border-[var(--console-on-accent)] ring-1 ring-[var(--console-accent)]" />
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[var(--console-text)]">{step.title}</span>
                      <span className="font-mono text-[11px] text-[var(--console-text-muted)]">{step.time}</span>
                    </div>
                    <p className="text-xs text-[var(--console-text-secondary)] mt-0.5">{step.description}</p>
                    <p className="text-[11px] text-[var(--console-text-muted)] mt-0.5">经办人: {step.operator}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* 填写发货单模态窗 */}
      <Modal
        isOpen={!!shippingModalOrder}
        onClose={() => setShippingModalOrder(null)}
        title="订单出库发货确认"
        subtitle={shippingModalOrder ? `订单号: ${shippingModalOrder.orderNo}` : ''}
        onConfirm={handleShipOrder}
        confirmText="确认揽收并发货"
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--console-text-secondary)]">
            请核对包裹收件地址与物流承运商，提交后将通过渠道回调同步通知买家。
          </p>
          <Input
            label="收件地址"
            value={shippingModalOrder?.shippingAddress || ''}
            disabled
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="物流快递公司"
              value={expressInput}
              onChange={(e) => setExpressInput(e.target.value)}
            />
            <Input
              label="快递运单号"
              value={trackingInput}
              onChange={(e) => setTrackingInput(e.target.value)}
              placeholder="SF..."
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};
