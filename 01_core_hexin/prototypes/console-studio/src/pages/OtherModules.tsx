import React, { useState } from 'react';
import {
  BarChart3,
  Store,
  AppWindow,
  Truck,
  Radio,
  Ticket,
  ShieldCheck,
  FileCheck2,
  Headphones,
  Cpu,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ArrowRight,
  ExternalLink,
  Plus,
  RefreshCw,
  FileText,
  UserPlus,
  Zap,
} from 'lucide-react';
import { Button } from '../design-system/components/Button';
import { StatusBadge } from '../design-system/components/StatusBadge';
import { MetricCard } from '../design-system/components/MetricCard';
import { DataTable, Column } from '../design-system/components/DataTable';
import { Toolbar } from '../design-system/components/Toolbar';
import { Drawer } from '../design-system/components/Drawer';
import { Input } from '../design-system/components/Input';
import { useToast } from '../design-system/components/Toast';
import { InstanceConfig } from '../types/instance';

/**
 * 1. 数据报表模块 (AnalyticsView)
 */
export const AnalyticsView: React.FC = () => {
  const { success } = useToast();
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <MetricCard label="访客 UV (全渠道)" value="48,290" changeRate={18.2} footnote="微信+抖音+门店" />
        <MetricCard label="下单转化率 (CVR)" value="4.82%" changeRate={0.6} footnote="行业基准 3.2%" />
        <MetricCard label="综合客单价 (AOV)" prefix="￥" value="142.12" changeRate={3.5} footnote="较上月稳步攀升" />
        <MetricCard label="退款退货率" value="1.84%" changeRate={-0.3} footnote="处于安全低位" />
      </div>

      <div className="enterprise-card p-5 bg-[var(--console-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--console-border)] pb-3 mb-4">
          <div>
            <h4 className="text-sm font-bold text-[var(--console-text)]">全渠道销售漏斗转化分析</h4>
            <p className="text-xs text-[var(--console-text-muted)]">
              从商品曝光浏览、加入购物车、发起提单至最终完成支付的全链路转化损耗
            </p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => success('数据已导出', '已生成分析报表')}>
            导出漏斗 CSV
          </Button>
        </div>

        <div className="space-y-3 max-w-2xl font-mono text-xs">
          {[
            { step: '1. 商品详情页曝光访问 (PV)', count: '182,490 次', rate: '100%' },
            { step: '2. 挑选SKU并加入购物车 / 立即购买', count: '32,180 次', rate: '17.6%' },
            { step: '3. 提交订单并进入结算中心', count: '16,210 次', rate: '8.8%' },
            { step: '4. 微信/支付宝/余额支付成功', count: '8,790 笔', rate: '4.8%' },
          ].map((item, idx) => (
            <div key={idx} className="p-3 bg-[var(--console-canvas)] border border-[var(--console-border-strong)] rounded-[2px] flex items-center justify-between">
              <span className="font-sans font-medium text-[var(--console-text)]">{item.step}</span>
              <div className="flex items-center gap-4">
                <span className="text-[var(--console-text-muted)] tabular-nums">{item.count}</span>
                <span className="font-bold text-[var(--console-brand)] tabular-nums">{item.rate}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/**
 * 2. 商家服务中心 (MerchantServicesView)
 */
export const MerchantServicesView: React.FC = () => {
  const { success } = useToast();
  return (
    <div className="space-y-6">
      <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--console-border)] pb-3">
          <div>
            <h4 className="text-sm font-bold text-[var(--console-text)]">入驻商家与供应商服务中心</h4>
            <p className="text-xs text-[var(--console-text-muted)]">管理供应链厂商入驻初审、合同签署及违规预警</p>
          </div>
          <Button size="sm" variant="primary" onClick={() => success('已发起邀请', '入驻专属通道链接已生成')}>
            + 邀请品牌商入驻
          </Button>
        </div>

        <div className="border border-[var(--console-border-strong)] rounded-[2px] overflow-hidden text-xs">
          <table className="w-full text-left">
            <thead className="bg-[var(--console-canvas)] border-b border-[var(--console-border-strong)] text-[var(--console-text-secondary)]">
              <tr>
                <th className="p-3">商户全称 / 法人</th>
                <th className="p-3">供货品类</th>
                <th className="p-3">入驻资质</th>
                <th className="p-3">保证金缴纳</th>
                <th className="p-3">状态</th>
                <th className="p-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--console-border)] bg-[var(--console-surface)]">
              <tr>
                <td className="p-3 font-medium">浙江安吉白茶原产地直销联合社 (王兴林)</td>
                <td className="p-3 text-[var(--console-text-muted)]">茗茶滋补</td>
                <td className="p-3"><StatusBadge variant="success" label="四证合一已验" /></td>
                <td className="p-3 font-mono tabular-nums">￥20,000 (已冻结)</td>
                <td className="p-3"><StatusBadge variant="brand" label="在约正常" /></td>
                <td className="p-3 text-right">
                  <button onClick={() => success('查看档案', '已载入商户主体档案')} className="text-[var(--console-accent)] hover:underline cursor-pointer">
                    服务合同
                  </button>
                </td>
              </tr>
              <tr>
                <td className="p-3 font-medium">吉林长白山生态养蜂专业合作社 (孙建华)</td>
                <td className="p-3 text-[var(--console-text-muted)]">生鲜农产</td>
                <td className="p-3"><StatusBadge variant="success" label="食品流通许可已核" /></td>
                <td className="p-3 font-mono tabular-nums">￥10,000 (已冻结)</td>
                <td className="p-3"><StatusBadge variant="brand" label="在约正常" /></td>
                <td className="p-3 text-right">
                  <button onClick={() => success('查看档案', '已载入商户主体档案')} className="text-[var(--console-accent)] hover:underline cursor-pointer">
                    服务合同
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/**
 * 3. 商城与应用 (MallAppsView)
 */
export const MallAppsView: React.FC = () => {
  const { success } = useToast();
  return (
    <div className="space-y-6">
      <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
        <div className="border-b border-[var(--console-border)] pb-3">
          <h4 className="text-sm font-bold text-[var(--console-text)]">商城终端与功能应用生态</h4>
          <p className="text-xs text-[var(--console-text-muted)]">各端装修布局、微商城主题、营销插件与业务拓展扩展包</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 border border-[var(--console-border-strong)] rounded-[2px] bg-[var(--console-canvas)] flex flex-col justify-between h-44">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-[var(--console-text)]">微信小程序客户端 (主商城)</span>
                <StatusBadge variant="success" label="线上运行中" />
              </div>
              <p className="text-xs text-[var(--console-text-muted)] mt-1.5 leading-relaxed">
                AppID: wx9821098a72b · 版本 v3.8.4 · 包含社区拼团、自提核销与钱包模块
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => success('进入装修', '打开可视化微商城页面装修编排器')}>
              可视化装修
            </Button>
          </div>

          <div className="p-4 border border-[var(--console-border-strong)] rounded-[2px] bg-[var(--console-canvas)] flex flex-col justify-between h-44">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-[var(--console-text)]">H5 微商城 (社交裂变端)</span>
                <StatusBadge variant="success" label="线上运行中" />
              </div>
              <p className="text-xs text-[var(--console-text-muted)] mt-1.5 leading-relaxed">
                域名: m.zhudatuan.com · 适配企业微信与朋友圈带货分享海报自动生成
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => success('配置分享', '已加载 H5 社交分享模板')}>
              分享规则配置
            </Button>
          </div>

          <div className="p-4 border border-[var(--console-border-strong)] rounded-[2px] bg-[var(--console-canvas)] flex flex-col justify-between h-44">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-[var(--console-text)]">智能补货与分拨插件</span>
                <StatusBadge variant="brand" label="LK 核心增强" />
              </div>
              <p className="text-xs text-[var(--console-text-muted)] mt-1.5 leading-relaxed">
                依据前7日各社区自提点动销速率，自动计算并生成中心仓采购建议
              </p>
            </div>
            <Button size="sm" variant="primary" onClick={() => success('应用已开启', '已启动自动补货运算计划')}>
              调度参数配置
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * 4. 供应链 (SupplyChainView)
 */
export const SupplyChainView: React.FC = () => {
  const { success } = useToast();
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard label="在库实物货值" prefix="￥" value="2,480,900.00" footnote="华东仓 + 大湾区仓" />
        <MetricCard label="待入库采购单" value="3" suffix="笔" footnote="预计明日送达 1,200件" />
        <MetricCard label="库存警戒商品" value="2" suffix="款" status="warning" footnote="需尽快向安吉茶园追单" />
      </div>

      <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--console-border)] pb-3">
          <div>
            <h4 className="text-sm font-bold text-[var(--console-text)]">仓储库存与调拨队列</h4>
            <p className="text-xs text-[var(--console-text-muted)]">实体仓、虚拟配额与跨大区调拨调度记录</p>
          </div>
          <Button size="sm" variant="primary" onClick={() => success('创建采购单', '采购入库向导已启动')}>
            + 发起采购入库
          </Button>
        </div>

        <div className="border border-[var(--console-border-strong)] rounded-[2px] overflow-hidden text-xs">
          <table className="w-full text-left font-mono">
            <thead className="bg-[var(--console-canvas)] border-b border-[var(--console-border-strong)] text-[var(--console-text-secondary)]">
              <tr>
                <th className="p-3">仓库名称</th>
                <th className="p-3 font-sans">所在区域</th>
                <th className="p-3 text-right">SKU 存量</th>
                <th className="p-3 text-right">占用容积</th>
                <th className="p-3 font-sans">状态</th>
                <th className="p-3 text-right font-sans">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--console-border)] bg-[var(--console-surface)]">
              <tr>
                <td className="p-3 text-[var(--console-brand)] font-bold">华东中央一号仓 (杭州)</td>
                <td className="p-3 font-sans">浙江省杭州市萧山区</td>
                <td className="p-3 text-right tabular-nums">48,200 件</td>
                <td className="p-3 text-right tabular-nums">64%</td>
                <td className="p-3 font-sans"><StatusBadge variant="success" label="收发货正常" /></td>
                <td className="p-3 text-right font-sans">
                  <button onClick={() => success('查看盘点', '正在获取货位库位图')} className="text-[var(--console-accent)] hover:underline cursor-pointer">
                    盘点清单
                  </button>
                </td>
              </tr>
              <tr>
                <td className="p-3 text-[var(--console-brand)] font-bold">大湾区保税恒温仓 (深圳)</td>
                <td className="p-3 font-sans">广东省深圳市宝安区</td>
                <td className="p-3 text-right tabular-nums">19,450 件</td>
                <td className="p-3 text-right tabular-nums">42%</td>
                <td className="p-3 font-sans"><StatusBadge variant="success" label="恒温22℃正常" /></td>
                <td className="p-3 text-right font-sans">
                  <button onClick={() => success('查看盘点', '正在获取货位库位图')} className="text-[var(--console-accent)] hover:underline cursor-pointer">
                    盘点清单
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/**
 * 5. 渠道接入 (ChannelsView)
 */
export const ChannelsView: React.FC = () => {
  const { success } = useToast();
  return (
    <div className="space-y-6">
      <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
        <div className="border-b border-[var(--console-border)] pb-3">
          <h4 className="text-sm font-bold text-[var(--console-text)]">全域销售渠道连接器</h4>
          <p className="text-xs text-[var(--console-text-muted)]">
            商品信息、库存配额与订单状态双向打通，统一由主打团后台履约清算
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {[
            {
              name: '微信生态 (小程序 & 视频号小店)',
              type: '微信官方直连',
              status: '在线连通',
              stat: '昨日订单 892 笔 · 延迟 24ms',
            },
            {
              name: '抖音电商矩阵分发 (巨量千川/抖店开放平台)',
              type: 'API 授权网关',
              status: '在线连通',
              stat: '昨日订单 310 笔 · 延迟 58ms',
            },
            {
              name: '快手小店直播货盘分发',
              type: '快手商家后台直连',
              status: '在线连通',
              stat: '昨日订单 82 笔 · 延迟 45ms',
            },
            {
              name: '线下智慧大屏自提网点 (门店POS)',
              type: '硬件端直连',
              status: '在线连通',
              stat: '在线终端 38 台 · 实时扫码核销',
            },
          ].map((ch) => (
            <div key={ch.name} className="p-4 border border-[var(--console-border-strong)] rounded-[2px] bg-[var(--console-canvas)] flex flex-col justify-between h-32">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[var(--console-text)]">{ch.name}</span>
                <StatusBadge variant="success" label={ch.status} />
              </div>
              <p className="text-[11px] text-[var(--console-text-muted)] font-mono">{ch.stat}</p>
              <div className="flex items-center justify-between pt-2 border-t border-[var(--console-border)]">
                <span className="text-[var(--console-text-muted)]">{ch.type}</span>
                <button
                  onClick={() => success('接口检测通过', 'API 秘钥与回调签名有效')}
                  className="text-[var(--console-accent)] font-semibold hover:underline cursor-pointer"
                >
                  测试链路心跳
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/**
 * 6. 卡券模块 (CouponsView)
 */
export const CouponsView: React.FC = () => {
  const { success } = useToast();
  return (
    <div className="space-y-6">
      <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--console-border)] pb-3">
          <div>
            <h4 className="text-sm font-bold text-[var(--console-text)]">营销卡券与权益资产</h4>
            <p className="text-xs text-[var(--console-text-muted)]">满减券、折扣券、兑换券及团长专属推广权益</p>
          </div>
          <Button size="sm" variant="primary" onClick={() => success('新建券模板', '已开启卡券创建引导')}>
            + 发放新卡券
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 border border-[var(--console-border-strong)] rounded-[2px] bg-[var(--console-canvas)]">
            <span className="font-bold text-[var(--console-brand)]">新春开春明前白茶 专享券</span>
            <div className="text-xl font-bold font-mono text-[var(--console-danger-text)] mt-2">满 ￥300 减 ￥40</div>
            <p className="text-[11px] text-[var(--console-text-muted)] mt-1">已领 2,400 张 / 已核销 1,820 张</p>
            <div className="mt-3 pt-2 border-t border-[var(--console-border)] flex justify-between">
              <StatusBadge variant="success" label="投放中" />
              <button onClick={() => success('暂停领券', '已停止该券前台发放')} className="text-[var(--console-danger-text)] hover:underline cursor-pointer">
                停止发放
              </button>
            </div>
          </div>

          <div className="p-4 border border-[var(--console-border-strong)] rounded-[2px] bg-[var(--console-canvas)]">
            <span className="font-bold text-[var(--console-brand)]">新用户首单包邮立减券</span>
            <div className="text-xl font-bold font-mono text-[var(--console-success-text)] mt-2">无门槛立减 ￥15</div>
            <p className="text-[11px] text-[var(--console-text-muted)] mt-1">已领 8,200 张 / 已核销 4,110 张</p>
            <div className="mt-3 pt-2 border-t border-[var(--console-border)] flex justify-between">
              <StatusBadge variant="success" label="投放中" />
              <button onClick={() => success('修改配额', '进入配额修改面板')} className="text-[var(--console-accent)] hover:underline cursor-pointer">
                调整预算
              </button>
            </div>
          </div>

          <div className="p-4 border border-[var(--console-border-strong)] rounded-[2px] bg-[var(--console-canvas)]">
            <span className="font-bold text-[var(--console-brand)]">金牌团长线下沙龙品鉴礼品券</span>
            <div className="text-xl font-bold font-mono text-[var(--console-accent)] mt-2">免费兑换 椴树蜜*1</div>
            <p className="text-[11px] text-[var(--console-text-muted)] mt-1">定向发放 300 张 / 已核销 268 张</p>
            <div className="mt-3 pt-2 border-t border-[var(--console-border)] flex justify-between">
              <StatusBadge variant="neutral" label="已收尾" />
              <span className="text-[var(--console-text-muted)]">已自动归档</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * 7. 组织与权限 (OrgPermissionsView)
 */
export const OrgPermissionsView: React.FC = () => {
  const { success } = useToast();
  return (
    <div className="space-y-6">
      <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--console-border)] pb-3">
          <div>
            <h4 className="text-sm font-bold text-[var(--console-text)]">企业组织架构与 RBAC 权限矩阵</h4>
            <p className="text-xs text-[var(--console-text-muted)]">按岗位与管理职责细化角色，保障资金与订单数据安全</p>
          </div>
          <Button size="sm" variant="primary" onClick={() => success('添加员工', '已打开管理员录入面板')}>
            + 添加管理成员
          </Button>
        </div>

        <div className="border border-[var(--console-border-strong)] rounded-[2px] overflow-hidden text-xs">
          <table className="w-full text-left">
            <thead className="bg-[var(--console-canvas)] border-b border-[var(--console-border-strong)] text-[var(--console-text-secondary)]">
              <tr>
                <th className="p-3">姓名 / 账号</th>
                <th className="p-3">所属部门</th>
                <th className="p-3">系统角色</th>
                <th className="p-3">业务管辖范围</th>
                <th className="p-3">最后登录</th>
                <th className="p-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--console-border)] bg-[var(--console-surface)]">
              <tr>
                <td className="p-3 font-semibold text-[var(--console-text)]">李后翼 (lihouyi7586)</td>
                <td className="p-3">运营总经办</td>
                <td className="p-3"><StatusBadge variant="brand" label="运营总监 (超级管理)" /></td>
                <td className="p-3 text-[var(--console-brand)] font-medium">全平台所有节点与财务</td>
                <td className="p-3 text-[var(--console-text-muted)] font-mono">刚刚 (本机登录)</td>
                <td className="p-3 text-right text-[var(--console-text-muted)]">当前用户</td>
              </tr>
              <tr>
                <td className="p-3 font-semibold text-[var(--console-text)]">周会计 (zhou_fin)</td>
                <td className="p-3">财务结算中心</td>
                <td className="p-3"><StatusBadge variant="info" label="财务主管" /></td>
                <td className="p-3 text-[var(--console-text-secondary)]">资金结算、退款冲正、发票</td>
                <td className="p-3 text-[var(--console-text-muted)] font-mono">今天 09:12</td>
                <td className="p-3 text-right">
                  <button onClick={() => success('权限详情', '已调出角色权限清单')} className="text-[var(--console-accent)] hover:underline cursor-pointer">
                    编辑权限
                  </button>
                </td>
              </tr>
              <tr>
                <td className="p-3 font-semibold text-[var(--console-text)]">王仓管 (wang_scm)</td>
                <td className="p-3">供应链与仓配中心</td>
                <td className="p-3"><StatusBadge variant="neutral" label="仓储物流专员" /></td>
                <td className="p-3 text-[var(--console-text-secondary)]">华东中央仓商品出库发货</td>
                <td className="p-3 text-[var(--console-text-muted)] font-mono">昨天 18:40</td>
                <td className="p-3 text-right">
                  <button onClick={() => success('权限详情', '已调出角色权限清单')} className="text-[var(--console-accent)] hover:underline cursor-pointer">
                    编辑权限
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/**
 * 8. 资质设置 (QualificationsView)
 */
export const QualificationsView: React.FC = () => {
  const { success } = useToast();
  return (
    <div className="space-y-6">
      <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
        <div className="border-b border-[var(--console-border)] pb-3">
          <h4 className="text-sm font-bold text-[var(--console-text)]">主打团企业运营资质与合规凭证</h4>
          <p className="text-xs text-[var(--console-text-muted)]">公示营业执照、电信增值业务、食品流通许可证与品牌商标权</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 border border-[var(--console-border-strong)] rounded-[2px] bg-[var(--console-canvas)]">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[var(--console-text)]">企业法人营业执照 (统一社会信用代码)</span>
              <StatusBadge variant="success" label="年审已通过" />
            </div>
            <p className="text-xs font-mono text-[var(--console-brand)] mt-2">91330108MA2K88219L</p>
            <p className="text-[11px] text-[var(--console-text-muted)] mt-1">主体：主打团网络科技运营有限公司 · 登记机关：杭州市市场监督管理局</p>
          </div>

          <div className="p-4 border border-[var(--console-border-strong)] rounded-[2px] bg-[var(--console-canvas)]">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[var(--console-text)]">食品经营许可证 (含冷链预包装)</span>
              <StatusBadge variant="success" label="有效期至 2029年" />
            </div>
            <p className="text-xs font-mono text-[var(--console-brand)] mt-2">JY13301080092182</p>
            <p className="text-[11px] text-[var(--console-text-muted)] mt-1">许可项目：预包装食品销售、散装食品销售、滋补茗茶经营</p>
          </div>

          <div className="p-4 border border-[var(--console-border-strong)] rounded-[2px] bg-[var(--console-canvas)]">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[var(--console-text)]">增值电信业务经营许可证 (ICP / EDI)</span>
              <StatusBadge variant="success" label="浙B2-20250918" />
            </div>
            <p className="text-[11px] text-[var(--console-text-muted)] mt-2">全国在线数据处理与交易处理业务 (仅限电商) 资质已备案</p>
          </div>

          <div className="p-4 border border-[var(--console-border-strong)] rounded-[2px] bg-[var(--console-canvas)]">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[var(--console-text)]">商标注册证 (主打团 第35类 / 第30类)</span>
              <StatusBadge variant="brand" label="核准注册" />
            </div>
            <p className="text-[11px] text-[var(--console-text-muted)] mt-2">国家知识产权局商标局 注册号: 68921092 · 专有权期限：2023-2033</p>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * 9. 客服管理 (CustomerServiceView)
 */
export const CustomerServiceView: React.FC = () => {
  const { success } = useToast();
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard label="今日进线咨询量" value="284" suffix="人次" footnote="平均响应时长 28秒" />
        <MetricCard label="在线客服满意度" value="99.2%" footnote="五星好评占比" />
        <MetricCard label="待解决工单" value="2" suffix="件" status="warning" footnote="买家物流破损追偿" />
      </div>

      <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
        <div className="border-b border-[var(--console-border)] pb-3">
          <h4 className="text-sm font-bold text-[var(--console-text)]">客服在线服务工单流</h4>
        </div>
        <div className="border border-[var(--console-border-strong)] rounded-[2px] overflow-hidden text-xs">
          <table className="w-full text-left font-mono">
            <thead className="bg-[var(--console-canvas)] border-b border-[var(--console-border-strong)] text-[var(--console-text-secondary)]">
              <tr>
                <th className="p-3">工单编号</th>
                <th className="p-3 font-sans">咨询客户</th>
                <th className="p-3 font-sans">问题类型</th>
                <th className="p-3 font-sans">关联订单</th>
                <th className="p-3 font-sans">状态</th>
                <th className="p-3 text-right font-sans">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--console-border)] bg-[var(--console-surface)]">
              <tr>
                <td className="p-3 text-[var(--console-brand)] font-bold">TICKET-2026-092</td>
                <td className="p-3 font-sans">赵子豪 (185****4432)</td>
                <td className="p-3 font-sans">包装规格选错，申请原路退款冲正</td>
                <td className="p-3">LK-ORD-20260402-6102</td>
                <td className="p-3 font-sans"><StatusBadge variant="warning" label="已转售后" /></td>
                <td className="p-3 text-right font-sans">
                  <button onClick={() => success('工单接入', '已调出会话记录')} className="text-[var(--console-accent)] hover:underline cursor-pointer">
                    会话记录
                  </button>
                </td>
              </tr>
              <tr>
                <td className="p-3 text-[var(--console-brand)] font-bold">TICKET-2026-091</td>
                <td className="p-3 font-sans">王雪玲 (150****6789)</td>
                <td className="p-3 font-sans">团长佣金提现到账周期咨询</td>
                <td className="p-3">钱包提现单 W-88210</td>
                <td className="p-3 font-sans"><StatusBadge variant="success" label="已解答关闭" /></td>
                <td className="p-3 text-right font-sans">
                  <button onClick={() => success('查看回访', '已获取好评记录')} className="text-[var(--console-accent)] hover:underline cursor-pointer">
                    评价回访
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/**
 * 10. 工程与架构 (EngineeringView)
 */
export const EngineeringView: React.FC<{ instance: InstanceConfig }> = ({ instance }) => {
  const { success } = useToast();
  return (
    <div className="space-y-6">
      <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
        <div className="border-b border-[var(--console-border)] pb-3">
          <h4 className="text-sm font-bold text-[var(--console-text)]">LK 核心架构基础设施与多实例配置</h4>
          <p className="text-xs text-[var(--console-text-muted)]">
            集中托管实例标识、路由网关、Webhook 订阅及审计链路，普通业务页面不暴露底层代码
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
          <div className="p-4 border border-[var(--console-border-strong)] rounded-[2px] bg-[var(--console-canvas)] space-y-2">
            <span className="font-sans font-bold text-[var(--console-brand)]">实例元数据拓扑 (Instance Metadata)</span>
            <div className="flex justify-between border-b border-[var(--console-border)] py-1">
              <span className="text-[var(--console-text-muted)]">实例识别码:</span>
              <span className="text-[var(--console-text)] font-bold">{instance.instanceId}</span>
            </div>
            <div className="flex justify-between border-b border-[var(--console-border)] py-1">
              <span className="text-[var(--console-text-muted)]">层级类型:</span>
              <span className="text-[var(--console-accent)] font-bold">{instance.tier} 核心旗舰</span>
            </div>
            <div className="flex justify-between border-b border-[var(--console-border)] py-1">
              <span className="text-[var(--console-text-muted)]">控制台主域名:</span>
              <span>{instance.domains.console}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[var(--console-text-muted)]">业务核心版本:</span>
              <span>{instance.version}</span>
            </div>
          </div>

          <div className="p-4 border border-[var(--console-border-strong)] rounded-[2px] bg-[var(--console-canvas)] space-y-2">
            <span className="font-sans font-bold text-[var(--console-brand)]">安全网关与 Webhook 事件通道</span>
            <div className="flex justify-between border-b border-[var(--console-border)] py-1">
              <span className="text-[var(--console-text-muted)]">微信支付回调:</span>
              <span className="text-[var(--console-success-text)]">HTTPS 200 (活跃)</span>
            </div>
            <div className="flex justify-between border-b border-[var(--console-border)] py-1">
              <span className="text-[var(--console-text-muted)]">抖音电商推单:</span>
              <span className="text-[var(--console-success-text)]">HTTPS 200 (活跃)</span>
            </div>
            <div className="flex justify-between border-b border-[var(--console-border)] py-1">
              <span className="text-[var(--console-text-muted)]">顺丰打单组件:</span>
              <span className="text-[var(--console-success-text)]">WebSocket 就绪</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[var(--console-text-muted)]">审计防重放:</span>
              <span className="text-[var(--console-brand)]">HMAC-SHA256 签名启用</span>
            </div>
          </div>
        </div>

        <div className="p-3 bg-[var(--console-selected)] border border-[var(--console-selected-border)] rounded-[2px] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[var(--console-brand)]" />
            <span className="font-sans text-[var(--console-brand)] font-semibold">
              LK 共用业务核心标准向后兼容性检测：100% 通过
            </span>
          </div>
          <Button size="sm" variant="secondary" onClick={() => success('检查完毕', '网关及审计探针全绿')}>
            运行健康体检
          </Button>
        </div>
      </div>
    </div>
  );
};
