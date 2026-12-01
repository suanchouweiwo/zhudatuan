import React, { useState } from 'react';
import {
  Users,
  Search,
  Filter,
  UserCheck,
  ShieldAlert,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  Clock,
  Phone,
  Network,
  CreditCard,
} from 'lucide-react';
import { DataTable, Column } from '../design-system/components/DataTable';
import { Toolbar } from '../design-system/components/Toolbar';
import { StatusBadge } from '../design-system/components/StatusBadge';
import { Button } from '../design-system/components/Button';
import { Drawer } from '../design-system/components/Drawer';
import { Select } from '../design-system/components/Select';
import { MOCK_MEMBERS, MemberRecord } from '../mock/data';
import { useToast } from '../design-system/components/Toast';

export const MembersPage: React.FC<{ density: 'comfortable' | 'compact' }> = ({ density }) => {
  const { success, warning } = useToast();
  const [data, setData] = useState<MemberRecord[]>(MOCK_MEMBERS);
  const [search, setSearch] = useState('');
  const [selectedTier, setSelectedTier] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [activeMember, setActiveMember] = useState<MemberRecord | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // 过滤逻辑
  const filteredData = data.filter((item) => {
    const matchSearch =
      !search ||
      item.name.includes(search) ||
      item.memberNo.includes(search) ||
      item.phone.includes(search);
    const matchTier = selectedTier === 'ALL' || item.tier === selectedTier;
    const matchStatus = selectedStatus === 'ALL' || item.status === selectedStatus;
    return matchSearch && matchTier && matchStatus;
  });

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
      success('会员列表已刷新', '数据同步时间：刚刚');
    }, 400);
  };

  const handleToggleFreeze = (member: MemberRecord) => {
    const nextStatus = member.status === '已冻结' ? '正常' : '已冻结';
    setData((prev) =>
      prev.map((m) => (m.id === member.id ? { ...m, status: nextStatus } : m))
    );
    if (activeMember && activeMember.id === member.id) {
      setActiveMember({ ...activeMember, status: nextStatus });
    }
    if (nextStatus === '已冻结') {
      warning(`已冻结会员 [${member.name}]`, '该账号暂时无法下单及享受推广佣金');
    } else {
      success(`已解除会员 [${member.name}] 的冻结状态`);
    }
  };

  const handleApprove = (member: MemberRecord) => {
    setData((prev) =>
      prev.map((m) => (m.id === member.id ? { ...m, status: '正常' } : m))
    );
    if (activeMember && activeMember.id === member.id) {
      setActiveMember({ ...activeMember, status: '正常' });
    }
    success(`会员 [${member.name}] 资质审核通过`, '已正式激活社区分销团长权限');
  };

  const columns: Column<MemberRecord>[] = [
    {
      key: 'memberNo',
      title: '会员编号 / 手机',
      render: (record) => (
        <div className="flex flex-col">
          <span className="font-mono text-xs font-semibold text-[var(--console-brand)]">
            {record.memberNo}
          </span>
          <span className="text-[11px] text-[var(--console-text-muted)] tabular-nums font-mono">{record.phone}</span>
        </div>
      ),
    },
    {
      key: 'name',
      title: '会员名称',
      render: (record) => (
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-[var(--console-selected)] border border-[var(--console-selected-border)] text-[var(--console-brand)] flex items-center justify-center text-xs font-bold shrink-0">
            {record.name.slice(0, 1)}
          </div>
          <span className="font-medium text-[var(--console-text)]">{record.name}</span>
        </div>
      ),
    },
    {
      key: 'tier',
      title: '会员身份 / 等级',
      render: (record) => {
        const tierBadgeMap: Record<string, 'brand' | 'info' | 'warning' | 'neutral'> = {
          核心联创: 'brand',
          金牌团长: 'warning',
          银牌店长: 'info',
          普通会员: 'neutral',
        };
        return <StatusBadge variant={tierBadgeMap[record.tier] || 'neutral'} label={record.tier} />;
      },
    },
    {
      key: 'inviterName',
      title: '所属关系链 (推荐人)',
      render: (record) => (
        <div className="flex flex-col">
          <span className="text-xs text-[var(--console-text)]">{record.inviterName}</span>
          <span className="text-[11px] text-[var(--console-text-muted)] truncate max-w-[140px]">
            {record.nodeBranch}
          </span>
        </div>
      ),
    },
    {
      key: 'totalSpent',
      title: '累计消费额',
      align: 'right',
      sortable: true,
      render: (record) => (
        <div className="flex flex-col items-end">
          <span className="font-mono tabular-nums text-xs font-semibold text-[var(--console-text)]">
            ￥{record.totalSpent.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
          </span>
          <span className="text-[11px] text-[var(--console-text-muted)]">{record.orderCount} 笔订单</span>
        </div>
      ),
    },
    {
      key: 'balance',
      title: '钱包余额',
      align: 'right',
      render: (record) => (
        <span className="font-mono tabular-nums text-xs text-[var(--console-success-text)]">
          ￥{record.balance.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      key: 'status',
      title: '状态',
      render: (record) => {
        const statusMap: Record<string, 'success' | 'error' | 'warning'> = {
          正常: 'success',
          已冻结: 'error',
          待审核: 'warning',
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
            onClick={() => setActiveMember(record)}
            className="text-xs font-medium text-[var(--console-accent)] hover:underline cursor-pointer px-1 py-0.5"
          >
            详情
          </button>
          {record.status === '待审核' && (
            <button
              onClick={() => handleApprove(record)}
              className="text-xs font-medium text-[var(--console-success-text)] hover:underline cursor-pointer px-1 py-0.5"
            >
              通过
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
        searchPlaceholder="检索会员姓名、手机号或编号..."
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
        filters={
          <>
            <div className="w-36">
              <Select
                size="sm"
                value={selectedTier}
                onChange={setSelectedTier}
                options={[
                  { value: 'ALL', label: '所有身份等级' },
                  { value: '核心联创', label: '核心联创' },
                  { value: '金牌团长', label: '金牌团长' },
                  { value: '银牌店长', label: '银牌店长' },
                  { value: '普通会员', label: '普通会员' },
                ]}
              />
            </div>
            <div className="w-32">
              <Select
                size="sm"
                value={selectedStatus}
                onChange={setSelectedStatus}
                options={[
                  { value: 'ALL', label: '所有账号状态' },
                  { value: '正常', label: '正常' },
                  { value: '已冻结', label: '已冻结' },
                  { value: '待审核', label: '待审核' },
                ]}
              />
            </div>
          </>
        }
        actions={
          <Button
            size="sm"
            variant="primary"
            onClick={() => warning('演示环境说明', '会员由前台微信/H5或邀请链接注册生成，后台仅支持特邀录入')}
          >
            + 邀请新会员
          </Button>
        }
      />

      {/* 数据表格 */}
      <DataTable<MemberRecord>
        columns={columns}
        dataSource={filteredData}
        rowKey={(r) => r.id}
        selectable
        selectedRowKeys={selectedKeys}
        onSelectChange={setSelectedKeys}
        density={density}
        emptyText="没有检索到符合条件的会员档案"
        pagination={{
          current: 1,
          pageSize: 10,
          total: filteredData.length,
          onChange: () => {},
        }}
      />

      {/* 会员详情抽屉 (Medusa / Vendure 风格) */}
      <Drawer
        isOpen={!!activeMember}
        onClose={() => setActiveMember(null)}
        title={activeMember ? `会员档案详情 · ${activeMember.name}` : ''}
        subtitle={activeMember ? `编号: ${activeMember.memberNo} · 注册于 ${activeMember.joinedAt}` : ''}
        width="lg"
        footer={
          activeMember && (
            <div className="flex items-center justify-between w-full">
              <Button
                variant={activeMember.status === '已冻结' ? 'secondary' : 'danger'}
                size="sm"
                onClick={() => handleToggleFreeze(activeMember)}
              >
                {activeMember.status === '已冻结' ? '解除账号冻结' : '冻结该会员'}
              </Button>

              <div className="flex items-center gap-2">
                {activeMember.status === '待审核' && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleApprove(activeMember)}
                  >
                    审核通过升级
                  </Button>
                )}
                <Button variant="secondary" size="sm" onClick={() => setActiveMember(null)}>
                  关闭
                </Button>
              </div>
            </div>
          )
        }
      >
        {activeMember && (
          <div className="space-y-6">
            {/* 顶部分区：身份与关键指标 */}
            <div className="enterprise-card p-4 bg-[var(--console-canvas)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-[var(--console-brand-fill)] text-[var(--console-on-accent)] flex items-center justify-center text-lg font-bold">
                    {activeMember.name.slice(0, 1)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-base font-bold text-[var(--console-text)]">{activeMember.name}</h4>
                      <StatusBadge variant="brand" label={activeMember.tier} />
                      <StatusBadge
                        variant={activeMember.status === '正常' ? 'success' : 'error'}
                        label={activeMember.status}
                      />
                    </div>
                    <p className="text-xs text-[var(--console-text-muted)] mt-0.5 flex items-center gap-1 font-mono">
                      <Phone className="w-3.5 h-3.5" />
                      <span>{activeMember.phone}</span>
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[11px] text-[var(--console-text-muted)] block">最近活跃</span>
                  <span className="text-xs font-medium text-[var(--console-text-secondary)]">{activeMember.lastActive}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-[var(--console-border)] text-center">
                <div className="p-2 bg-[var(--console-surface)] border border-[var(--console-border)] rounded-[2px]">
                  <span className="text-[11px] text-[var(--console-text-muted)] block">累计消费额</span>
                  <span className="text-sm font-bold text-[var(--console-text)] font-mono tabular-nums">
                    ￥{activeMember.totalSpent.toLocaleString()}
                  </span>
                </div>
                <div className="p-2 bg-[var(--console-surface)] border border-[var(--console-border)] rounded-[2px]">
                  <span className="text-[11px] text-[var(--console-text-muted)] block">钱包余额</span>
                  <span className="text-sm font-bold text-[var(--console-success-text)] font-mono tabular-nums">
                    ￥{activeMember.balance.toFixed(2)}
                  </span>
                </div>
                <div className="p-2 bg-[var(--console-surface)] border border-[var(--console-border)] rounded-[2px]">
                  <span className="text-[11px] text-[var(--console-text-muted)] block">积分存量</span>
                  <span className="text-sm font-bold text-[var(--console-brand)] font-mono tabular-nums">
                    {activeMember.points}
                  </span>
                </div>
              </div>
            </div>

            {/* 分区二：所属推荐关系与拓扑 */}
            <div className="enterprise-card p-4">
              <h5 className="text-xs font-bold text-[var(--console-text)] mb-3 flex items-center gap-1.5">
                <Network className="w-4 h-4 text-[var(--console-brand)]" />
                <span>分销归属与推荐人关系链</span>
              </h5>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-[var(--console-border)]">
                  <span className="text-[var(--console-text-muted)]">直接上级推荐人</span>
                  <span className="font-semibold text-[var(--console-text)]">{activeMember.inviterName} ({activeMember.inviterPhone})</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-[var(--console-border)]">
                  <span className="text-[var(--console-text-muted)]">归属组织与分拨节点</span>
                  <span className="font-medium text-[var(--console-text)]">{activeMember.nodeBranch}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-[var(--console-text-muted)]">直推团队人数</span>
                  <span className="font-mono tabular-nums font-bold text-[var(--console-accent)]">24 人 (累计产生GMV ￥89,200)</span>
                </div>
              </div>
            </div>

            {/* 分区三：近期关联业务记录 */}
            <div className="enterprise-card p-4">
              <h5 className="text-xs font-bold text-[var(--console-text)] mb-3 flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-[var(--console-brand)]" />
                <span>最近订单记录</span>
              </h5>
              <div className="border border-[var(--console-border)] rounded-[2px] divide-y divide-[var(--console-border)] text-xs">
                <div className="p-2.5 flex items-center justify-between bg-[var(--console-canvas)]">
                  <span className="font-mono text-[11px] text-[var(--console-brand)]">LK-ORD-20260404-9021</span>
                  <span className="font-mono font-semibold tabular-nums">￥736.00</span>
                  <StatusBadge variant="warning" label="待发货" />
                </div>
                <div className="p-2.5 flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[var(--console-brand)]">LK-ORD-20260322-1102</span>
                  <span className="font-mono font-semibold tabular-nums">￥388.00</span>
                  <StatusBadge variant="success" label="已完成" />
                </div>
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};
