import React, { useState } from 'react';
import {
  Network,
  Share2,
  Users,
  Award,
  Layers,
  Building,
  CheckCircle2,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import { MetricCard } from '../design-system/components/MetricCard';
import { StatusBadge } from '../design-system/components/StatusBadge';
import { Button } from '../design-system/components/Button';
import { InstanceConfig } from '../types/instance';
import { useToast } from '../design-system/components/Toast';

export const DistributionPage: React.FC<{ instance: InstanceConfig }> = ({ instance }) => {
  const { success, info } = useToast();
  const [activeTab, setActiveTab] = useState<'nodes' | 'commission' | 'settle'>('nodes');

  return (
    <div className="space-y-6">
      {/* 顶部分布式拓扑指标 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          label="L0 总部直接纳管节点"
          value="18"
          suffix="个直属中心"
          footnote="覆盖华东、大湾区、华北"
        />
        <MetricCard
          label="L1 分布式合伙机构"
          value="42"
          suffix="家联创实体"
          footnote="独立域名与后台多实例接入"
        />
        <MetricCard
          label="本月分销佣金支出"
          prefix="￥"
          value="489,200.00"
          changeRate={11.4}
          footnote="平均团长收益 ￥3,410"
        />
      </div>

      {/* 导航标签 */}
      <div className="flex border-b border-[var(--console-border-strong)] bg-[var(--console-surface)] enterprise-card px-4">
        <button
          onClick={() => setActiveTab('nodes')}
          className={`py-3 px-4 text-xs font-medium cursor-pointer transition-colors border-b-2 ${
            activeTab === 'nodes'
              ? 'border-b-[var(--console-accent)] text-[var(--console-brand)] font-semibold'
              : 'border-b-transparent text-[var(--console-text-muted)] hover:text-[var(--console-text)]'
          }`}
        >
          分布式节点拓扑架构 (L0 / L1)
        </button>
        <button
          onClick={() => setActiveTab('commission')}
          className={`py-3 px-4 text-xs font-medium cursor-pointer transition-colors border-b-2 ${
            activeTab === 'commission'
              ? 'border-b-[var(--console-accent)] text-[var(--console-brand)] font-semibold'
              : 'border-b-transparent text-[var(--console-text-muted)] hover:text-[var(--console-text)]'
          }`}
        >
          分销层级与分润规则配置
        </button>
        <button
          onClick={() => setActiveTab('settle')}
          className={`py-3 px-4 text-xs font-medium cursor-pointer transition-colors border-b-2 ${
            activeTab === 'settle'
              ? 'border-b-[var(--console-accent)] text-[var(--console-brand)] font-semibold'
              : 'border-b-transparent text-[var(--console-text-muted)] hover:text-[var(--console-text)]'
          }`}
        >
          节点自提与核销结算流水
        </button>
      </div>

      {activeTab === 'nodes' && (
        <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--console-border)] pb-3">
            <div>
              <h4 className="text-sm font-bold text-[var(--console-text)]">主打团全网分布式节点关系树</h4>
              <p className="text-xs text-[var(--console-text-muted)]">
                基于 LK 业务核心协议，L0 实例统一调度全网库存与清分，各 L1 节点自主招募社区团长
              </p>
            </div>
            <Button
              size="sm"
              variant="primary"
              onClick={() => info('提示', '新开通 L1 节点将由 LK 自动化实例工厂分配独立租户空间与数据库')}
            >
              + 授权新开设 L1 节点
            </Button>
          </div>

          <div className="space-y-3 font-mono text-xs">
            {/* L0 根节点 */}
            <div className="p-3 bg-[var(--console-selected)] border border-[var(--console-selected-border)] rounded-[2px] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--console-brand)]" />
                <div>
                  <span className="font-bold text-[var(--console-brand)]">
                    [L0 核心旗舰] 主打团总部运营中心 (LK-CORE-001)
                  </span>
                  <p className="text-[11px] text-[var(--console-text-muted)] font-sans">
                    全网总账簿 · 商品主数据分发源 · 统一支付清算池
                  </p>
                </div>
              </div>
              <StatusBadge variant="brand" label="全局根主控" />
            </div>

            {/* 子级 L1 节点列表 */}
            <div className="pl-6 space-y-2 border-l-2 border-[var(--console-border-strong)] ml-4">
              <div className="p-3 bg-[var(--console-canvas)] border border-[var(--console-border)] rounded-[2px] flex items-center justify-between font-sans">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--console-text)]">
                      华东主商城运营联合体 (L1 授权实例)
                    </span>
                    <StatusBadge variant="success" label="运行正常" />
                  </div>
                  <p className="text-xs text-[var(--console-text-muted)] mt-0.5 font-mono">
                    管辖: 杭州仓、宁波分拨中心 · 活跃团长 184 人 · 月交易额 ￥1,420,000
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => success('查看节点', '正在切换至华东主商城独立分拨视图')}
                >
                  管辖配置
                </Button>
              </div>

              <div className="p-3 bg-[var(--console-canvas)] border border-[var(--console-border)] rounded-[2px] flex items-center justify-between font-sans">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--console-text)]">
                      大湾区供应链节点中心 (L1 授权实例)
                    </span>
                    <StatusBadge variant="success" label="运行正常" />
                  </div>
                  <p className="text-xs text-[var(--console-text-muted)] mt-0.5 font-mono">
                    管辖: 广州保税自提仓、深圳南山站 · 活跃团长 112 人 · 月交易额 ￥890,000
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => success('查看节点', '正在切换至大湾区节点管理视图')}
                >
                  管辖配置
                </Button>
              </div>

              <div className="p-3 bg-[var(--console-canvas)] border border-[var(--console-border)] rounded-[2px] flex items-center justify-between font-sans">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--console-text)]">
                      全国社区团购分销群协同网络 (分布式虚拟节点)
                    </span>
                    <StatusBadge variant="info" label="直属兼营" />
                  </div>
                  <p className="text-xs text-[var(--console-text-muted)] mt-0.5 font-mono">
                    直推社群 420 组 · 自动分佣分账规则已激活
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => success('查看节点', '查看直属社区网络')}
                >
                  社群拓扑
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'commission' && (
        <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
          <div className="border-b border-[var(--console-border)] pb-3">
            <h4 className="text-sm font-bold text-[var(--console-text)]">分销分润与晋升阶梯规则</h4>
            <p className="text-xs text-[var(--console-text-muted)]">
              遵循合规两级分销基准，返佣比例与阶梯由 LK 核心业务中台统一执行
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 border border-[var(--console-border-strong)] rounded-[2px] bg-[var(--console-canvas)]">
              <span className="text-xs font-bold text-[var(--console-brand)]">金牌团长 (L1 级分销)</span>
              <div className="text-2xl font-bold font-mono text-[var(--console-text)] mt-2">12.0%</div>
              <p className="text-xs text-[var(--console-text-muted)] mt-1">直接分享带来订单的基准佣金提成比例</p>
              <div className="mt-3 pt-3 border-t border-[var(--console-border)] text-[11px] text-[var(--console-text-muted)]">
                晋升条件：直推会员满 20 人且近30天GMV &gt; ￥10,000
              </div>
            </div>

            <div className="p-4 border border-[var(--console-border-strong)] rounded-[2px] bg-[var(--console-canvas)]">
              <span className="text-xs font-bold text-[var(--console-accent)]">核心联创 (管理津贴)</span>
              <div className="text-2xl font-bold font-mono text-[var(--console-text)] mt-2">5.0%</div>
              <p className="text-xs text-[var(--console-text-muted)] mt-1">下属团队销售额的管理育人辅导奖励</p>
              <div className="mt-3 pt-3 border-t border-[var(--console-border)] text-[11px] text-[var(--console-text-muted)]">
                晋升条件：团队累计培养 3 位金牌团长
              </div>
            </div>

            <div className="p-4 border border-[var(--console-border-strong)] rounded-[2px] bg-[var(--console-canvas)]">
              <span className="text-xs font-bold text-[var(--console-success-text)]">自提点站长核销补贴</span>
              <div className="text-2xl font-bold font-mono text-[var(--console-text)] mt-2">￥1.50 / 单</div>
              <p className="text-xs text-[var(--console-text-muted)] mt-1">社区自提柜或线下智慧门店扫码代保管核销费</p>
              <div className="mt-3 pt-3 border-t border-[var(--console-border)] text-[11px] text-[var(--console-text-muted)]">
                结算周期：T+1 自动归集进入站长账户
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'settle' && (
        <div className="enterprise-card p-5 bg-[var(--console-surface)]">
          <div className="border-b border-[var(--console-border)] pb-3 mb-3">
            <h4 className="text-sm font-bold text-[var(--console-text)]">最近节点核销流水 (实时同步)</h4>
          </div>
          <div className="border border-[var(--console-border-strong)] rounded-[2px] overflow-hidden text-xs">
            <table className="w-full text-left font-mono">
              <thead className="bg-[var(--console-canvas)] border-b border-[var(--console-border-strong)] text-[var(--console-text-secondary)]">
                <tr>
                  <th className="p-2.5">核销单号</th>
                  <th className="p-2.5">对应主商城订单</th>
                  <th className="p-2.5 font-sans">核销自提站点</th>
                  <th className="p-2.5 text-right">订单金额</th>
                  <th className="p-2.5 text-right">站长核销佣金</th>
                  <th className="p-2.5 font-sans">核销时间</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--console-border)] bg-[var(--console-surface)]">
                <tr>
                  <td className="p-2.5 text-[var(--console-brand)] font-semibold">VERIFY-88210921</td>
                  <td className="p-2.5">LK-ORD-20260403-7721</td>
                  <td className="p-2.5 font-sans">大湾区 / 粤海高新自提点</td>
                  <td className="p-2.5 text-right tabular-nums">￥129.00</td>
                  <td className="p-2.5 text-right tabular-nums text-[var(--console-success-text)] font-bold">
                    +￥1.50
                  </td>
                  <td className="p-2.5 text-[var(--console-text-muted)] font-sans">2026-04-03 17:10</td>
                </tr>
                <tr>
                  <td className="p-2.5 text-[var(--console-brand)] font-semibold">VERIFY-88210920</td>
                  <td className="p-2.5">LK-ORD-20260403-6612</td>
                  <td className="p-2.5 font-sans">华东 / 宁波鄞州万达智慧门店</td>
                  <td className="p-2.5 text-right tabular-nums">￥388.00</td>
                  <td className="p-2.5 text-right tabular-nums text-[var(--console-success-text)] font-bold">
                    +￥1.50
                  </td>
                  <td className="p-2.5 text-[var(--console-text-muted)] font-sans">2026-04-03 16:22</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
