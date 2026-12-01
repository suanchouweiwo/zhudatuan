import React, { useState, useEffect, useRef } from 'react';
import {
  TrendingUp,
  AlertTriangle,
  Clock,
  ArrowRight,
  Package,
  ShoppingCart,
  Users,
  CircleDollarSign,
  FileCheck2,
  Truck,
  Layers,
  ArrowUpRight,
  Search,
  Command,
  Plus,
  FileSpreadsheet,
  CheckCircle2,
  ChevronRight,
  Sparkles,
  LayoutDashboard,
  BarChart3,
  Store,
  AppWindow,
  Network,
  Radio,
  Ticket,
  ShieldCheck,
  Headphones,
  Cpu,
  Palette,
  Sliders,
  CornerDownLeft,
  X,
  Activity,
  Gauge,
  Zap,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { MetricCard } from '../design-system/components/MetricCard';
import { Button } from '../design-system/components/Button';
import { Drawer } from '../design-system/components/Drawer';
import { Input } from '../design-system/components/Input';
import { StatusBadge } from '../design-system/components/StatusBadge';
import { InstanceConfig } from '../types/instance';
import { useToast } from '../design-system/components/Toast';

interface DashboardPageProps {
  instance: InstanceConfig;
  onNavigate: (module: string) => void;
  onDensityToggle?: () => void;
  theme?: 'light' | 'dark';
  onThemeToggle?: () => void;
}

interface JumpCommand {
  id: string;
  name: string;
  category: '经营核心' | '商品与交易' | '分销与生态' | '资金与用户' | '服务与治理' | '高频业务任务';
  desc: string;
  moduleId?: string;
  action?: () => void;
  icon: React.ReactNode;
  shortcut?: string;
}

interface PerformanceThresholds {
  latency: number;
  // 与性能数据一致，0.05 表示 0.05%，不是小数比例。
  errorRate: number;
}

const DEFAULT_PERFORMANCE_THRESHOLDS: PerformanceThresholds = {
  latency: 50,
  errorRate: 0.05,
};

const performanceThresholdKey = (instanceId: string) =>
  `lk.performance-thresholds.${encodeURIComponent(instanceId)}`;

function readPerformanceThresholds(instanceId: string): PerformanceThresholds {
  try {
    const saved = JSON.parse(localStorage.getItem(performanceThresholdKey(instanceId)) || 'null');
    if (
      saved && typeof saved.latency === 'number' && Number.isFinite(saved.latency) && saved.latency >= 0 &&
      typeof saved.errorRate === 'number' && Number.isFinite(saved.errorRate) &&
      saved.errorRate >= 0 && saved.errorRate <= 100
    ) {
      return { latency: saved.latency, errorRate: saved.errorRate };
    }
  } catch {
    // 浏览器未保存配置时，仍可使用默认值并在当前页面修改。
  }
  return { ...DEFAULT_PERFORMANCE_THRESHOLDS };
}

const thresholdDraftFrom = (thresholds: PerformanceThresholds) => ({
  latency: String(thresholds.latency),
  errorRate: String(thresholds.errorRate),
});

// 性能遥测多时段数据集
const PERFORMANCE_DATA = {
  '1h': [
    { time: '01:00', latency: 24, responseTime: 16, errorRate: 0.012, qps: 1120 },
    { time: '01:05', latency: 26, responseTime: 17, errorRate: 0.015, qps: 1180 },
    { time: '01:10', latency: 32, responseTime: 21, errorRate: 0.024, qps: 1340 },
    { time: '01:15', latency: 28, responseTime: 18, errorRate: 0.018, qps: 1260 },
    { time: '01:20', latency: 25, responseTime: 15, errorRate: 0.014, qps: 1210 },
    { time: '01:25', latency: 23, responseTime: 14, errorRate: 0.011, qps: 1150 },
    { time: '01:30', latency: 27, responseTime: 17, errorRate: 0.016, qps: 1290 },
    { time: '01:35', latency: 35, responseTime: 22, errorRate: 0.031, qps: 1420 },
    { time: '01:40', latency: 29, responseTime: 19, errorRate: 0.020, qps: 1310 },
    { time: '01:45', latency: 24, responseTime: 16, errorRate: 0.015, qps: 1240 },
    { time: '01:50', latency: 22, responseTime: 14, errorRate: 0.012, qps: 1190 },
    { time: '01:55', latency: 25, responseTime: 16, errorRate: 0.018, qps: 1250 },
  ],
  '6h': [
    { time: '20:00', latency: 28, responseTime: 18, errorRate: 0.022, qps: 1240 },
    { time: '21:00', latency: 42, responseTime: 26, errorRate: 0.038, qps: 1680 },
    { time: '22:00', latency: 39, responseTime: 24, errorRate: 0.034, qps: 1590 },
    { time: '23:00', latency: 31, responseTime: 19, errorRate: 0.025, qps: 1380 },
    { time: '00:00', latency: 24, responseTime: 15, errorRate: 0.014, qps: 1050 },
    { time: '01:00', latency: 22, responseTime: 14, errorRate: 0.011, qps: 920 },
  ],
  '24h': [
    { time: '02:00', latency: 21, responseTime: 13, errorRate: 0.009, qps: 840 },
    { time: '06:00', latency: 23, responseTime: 15, errorRate: 0.012, qps: 960 },
    { time: '10:00', latency: 38, responseTime: 24, errorRate: 0.032, qps: 1520 },
    { time: '14:00', latency: 41, responseTime: 26, errorRate: 0.036, qps: 1610 },
    { time: '18:00', latency: 36, responseTime: 22, errorRate: 0.029, qps: 1490 },
    { time: '22:00', latency: 39, responseTime: 25, errorRate: 0.035, qps: 1580 },
    { time: '02:00', latency: 25, responseTime: 16, errorRate: 0.018, qps: 1180 },
  ],
};

export const DashboardPage: React.FC<DashboardPageProps> = ({
  instance,
  onNavigate,
  onDensityToggle,
  theme = 'light',
  onThemeToggle,
}) => {
  const { success, warning } = useToast();
  // 全局快捷指令模态弹窗状态
  const [isCommandModalOpen, setIsCommandModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // 性能遥测时段切换
  const [perfTimeframe, setPerfTimeframe] = useState<'1h' | '6h' | '24h'>('1h');
  const [performanceThresholds, setPerformanceThresholds] = useState<PerformanceThresholds>(
    () => readPerformanceThresholds(instance.instanceId)
  );
  const [isThresholdDrawerOpen, setIsThresholdDrawerOpen] = useState(false);
  const [thresholdDraft, setThresholdDraft] = useState(() => thresholdDraftFrom(performanceThresholds));
  const [thresholdErrors, setThresholdErrors] = useState<Partial<Record<keyof PerformanceThresholds, string>>>({});

  useEffect(() => {
    setPerformanceThresholds(readPerformanceThresholds(instance.instanceId));
    setIsThresholdDrawerOpen(false);
  }, [instance.instanceId]);

  const openThresholdDrawer = () => {
    setThresholdDraft(thresholdDraftFrom(performanceThresholds));
    setThresholdErrors({});
    setIsThresholdDrawerOpen(true);
  };

  const savePerformanceThresholds = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const latency = Number(thresholdDraft.latency);
    const errorRate = Number(thresholdDraft.errorRate);
    const errors: Partial<Record<keyof PerformanceThresholds, string>> = {};
    if (!thresholdDraft.latency.trim() || !Number.isFinite(latency) || latency < 0) {
      errors.latency = '请输入大于或等于 0 的延迟阈值。';
    }
    if (!thresholdDraft.errorRate.trim() || !Number.isFinite(errorRate) || errorRate < 0 || errorRate > 100) {
      errors.errorRate = '请输入 0 到 100 之间的错误率百分数。';
    }
    setThresholdErrors(errors);
    if (Object.keys(errors).length) return;

    const thresholds = { latency, errorRate };
    setPerformanceThresholds(thresholds);
    setIsThresholdDrawerOpen(false);
    try {
      localStorage.setItem(performanceThresholdKey(instance.instanceId), JSON.stringify(thresholds));
      success('性能阈值已保存', '当前实例的配置已保存在此浏览器，刷新后仍会生效。');
    } catch {
      warning('性能阈值已在当前页面生效', '浏览器未能保存配置，刷新后将恢复默认值。');
    }
  };

  // 快捷键 Cmd+K 全局呼出
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // 弹窗打开后自动聚焦
  useEffect(() => {
    if (isCommandModalOpen) {
      setSearchQuery('');
      setSelectedIdx(0);
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }, [isCommandModalOpen]);

  // 全部 16 大模块与高频常用操作快捷跳转指令池
  const allCommands: JumpCommand[] = [
    // 1. 高频常用业务操作 (Top Operational Tasks)
    {
      id: 'cmd-task-ship',
      name: '立即履约待发货订单 (12 笔待发)',
      category: '高频业务任务',
      desc: '进入订单中心并筛选「待履约发货」状态单据',
      moduleId: 'orders',
      icon: <Clock className="w-4 h-4 text-[var(--console-warning-text)]" />,
      shortcut: 'O',
    },
    {
      id: 'cmd-task-finance',
      name: '核查并平账抖音跨期差异 (-￥1,280)',
      category: '高频业务任务',
      desc: '直接打开财务与对账模块，调取差异分析与冲账抽屉',
      moduleId: 'finance',
      icon: <AlertTriangle className="w-4 h-4 text-[var(--console-danger-text)]" />,
      shortcut: 'F',
    },
    {
      id: 'cmd-task-member',
      name: '审核社区团长入驻申请 (4 位待初审)',
      category: '高频业务任务',
      desc: '审批新晋分销团长资格与 12% 基础佣金配额激活',
      moduleId: 'members',
      icon: <Users className="w-4 h-4 text-[var(--console-success-text)]" />,
      shortcut: 'M',
    },
    {
      id: 'cmd-task-product',
      name: '新建商品 (SPU) 及规格 SKU 录入',
      category: '高频业务任务',
      desc: '快速录入新上架农产品、供应链批次与渠道供货底价',
      moduleId: 'products',
      icon: <Plus className="w-4 h-4 text-[var(--console-accent)]" />,
      shortcut: 'P',
    },
    {
      id: 'cmd-task-density',
      name: '切换界面密度 (舒适 / 紧凑)',
      category: '高频业务任务',
      desc: '在 40px 标准行高与 32px 高吞吐表格间实时切换',
      action: () => {
        if (onDensityToggle) onDensityToggle();
      },
      icon: <Sliders className="w-4 h-4 text-[var(--console-text-secondary)] " />,
      shortcut: 'D',
    },
    {
      id: 'cmd-task-theme',
      name: '切换界面主题 (明亮日间 / 工业深色)',
      category: '高频业务任务',
      desc: '在日间明亮企业白与工业级深空冷蓝护眼暗色间实时切换',
      action: () => {
        if (onThemeToggle) onThemeToggle();
      },
      icon: <Sparkles className="w-4 h-4 text-[var(--console-warning-text)]" />,
      shortcut: 'T',
    },

    // 2. 经营核心板块
    {
      id: 'cmd-nav-dashboard',
      name: '生意看板 (Dashboard)',
      category: '经营核心',
      desc: '全平台 GMV、趋势走向、关键待办指标与快捷工作台',
      moduleId: 'dashboard',
      icon: <LayoutDashboard className="w-4 h-4 text-[var(--console-brand)] " />,
    },
    {
      id: 'cmd-nav-analytics',
      name: '数据报表 (Data Reports)',
      category: '经营核心',
      desc: '全渠道漏斗转化率、客单价走势与销售日报分析',
      moduleId: 'analytics',
      icon: <BarChart3 className="w-4 h-4 text-[var(--console-brand)] " />,
    },
    {
      id: 'cmd-nav-merchant',
      name: '商家服务中心 (Merchant Services)',
      category: '经营核心',
      desc: '入驻商家运营支持、店铺装修与经营质检评估',
      moduleId: 'merchant-services',
      icon: <Store className="w-4 h-4 text-[var(--console-brand)] " />,
    },

    // 3. 商品与交易板块
    {
      id: 'cmd-nav-mall',
      name: '商城与应用 (Mall & Apps)',
      category: '商品与交易',
      desc: '小程序前端发布、营销插件与专题活动页配置',
      moduleId: 'mall-apps',
      icon: <AppWindow className="w-4 h-4 text-[var(--console-accent)] " />,
    },
    {
      id: 'cmd-nav-products',
      name: '商品管理 (Products & SKUs)',
      category: '商品与交易',
      desc: '多级类目、实物库存分配、虚拟库存配额与批量改价',
      moduleId: 'products',
      icon: <Package className="w-4 h-4 text-[var(--console-accent)] " />,
    },
    {
      id: 'cmd-nav-supply',
      name: '供应链管理 (Supply Chain & Warehouses)',
      category: '商品与交易',
      desc: '大湾区/华东/华北中央仓拨付、采购补货单与供应商协同',
      moduleId: 'supply-chain',
      icon: <Truck className="w-4 h-4 text-[var(--console-accent)] " />,
    },
    {
      id: 'cmd-nav-orders',
      name: '订单与售后 (Orders & Fulfillment)',
      category: '商品与交易',
      desc: '订单全生命周期履约、顺丰打单推单与退换货仲裁',
      moduleId: 'orders',
      icon: <ShoppingCart className="w-4 h-4 text-[var(--console-accent)] " />,
    },

    // 4. 分销与生态板块
    {
      id: 'cmd-nav-distrib',
      name: '分布式平台与分销 (Distribution Network)',
      category: '分销与生态',
      desc: '分级裂变拓扑树、佣金结算规则与社群拼团治理',
      moduleId: 'distribution',
      icon: <Network className="w-4 h-4 text-[var(--console-info-text)]" />,
    },
    {
      id: 'cmd-nav-channels',
      name: '渠道接入 (Channels Integration)',
      category: '分销与生态',
      desc: '抖音电商、快手小店、私域小程序与线下大屏开放接口',
      moduleId: 'channels',
      icon: <Radio className="w-4 h-4 text-[var(--console-info-text)]" />,
    },
    {
      id: 'cmd-nav-coupons',
      name: '卡券与营销 (Coupons & Promotions)',
      category: '分销与生态',
      desc: '满减券、新人拼团裂变补贴与分销专属激活兑换码',
      moduleId: 'coupons',
      icon: <Ticket className="w-4 h-4 text-[var(--console-info-text)]" />,
    },

    // 5. 资金与用户板块
    {
      id: 'cmd-nav-finance',
      name: '财务与对账 (Finance & Reconciliation)',
      category: '资金与用户',
      desc: '多渠道分润清算、自动差异平账与月度财务结账流水',
      moduleId: 'finance',
      icon: <CircleDollarSign className="w-4 h-4 text-[var(--console-warning-text)]" />,
    },
    {
      id: 'cmd-nav-members',
      name: '会员管理 (Members & CRM)',
      category: '资金与用户',
      desc: '买家全景画像、团长贡献度排名与积分成长权益',
      moduleId: 'members',
      icon: <Users className="w-4 h-4 text-[var(--console-warning-text)]" />,
    },
    {
      id: 'cmd-nav-permissions',
      name: '组织与权限 (Org & Permissions)',
      category: '资金与用户',
      desc: 'RBAC 细粒度角色、L0 总管辖授权与审计追溯日志',
      moduleId: 'org-permissions',
      icon: <ShieldCheck className="w-4 h-4 text-[var(--console-warning-text)]" />,
    },
    {
      id: 'cmd-nav-qualifications',
      name: '资质设置 (Qualifications)',
      category: '资金与用户',
      desc: '食品经营许可、营业执照年检与渠道代理授权书存管',
      moduleId: 'qualifications',
      icon: <FileCheck2 className="w-4 h-4 text-[var(--console-warning-text)]" />,
    },

    // 6. 服务与治理板块
    {
      id: 'cmd-nav-cs',
      name: '客服与工单 (Customer Service)',
      category: '服务与治理',
      desc: '在线客服座席、客诉工单流转与满意度质检中心',
      moduleId: 'customer-service',
      icon: <Headphones className="w-4 h-4 text-[var(--console-text-muted)] " />,
    },
    {
      id: 'cmd-nav-engineering',
      name: '工程与架构 (Engineering & Architecture)',
      category: '服务与治理',
      desc: 'LK 核心实例拓扑、微服务 RPC 链路追踪与健康探针',
      moduleId: 'engineering',
      icon: <Cpu className="w-4 h-4 text-[var(--console-text-muted)] " />,
    },
    {
      id: 'cmd-nav-design',
      name: 'VI/UI手册与组件展厅 (Design Manual)',
      category: '服务与治理',
      desc: '主打团直角设计系统、色彩规范与 8 大交互状态展厅',
      moduleId: 'design-manual',
      icon: <Palette className="w-4 h-4 text-[var(--console-accent)] " />,
    },
  ];

  // 指令过滤匹配
  const filteredCommands = allCommands.filter((cmd) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      cmd.name.toLowerCase().includes(q) ||
      cmd.category.toLowerCase().includes(q) ||
      cmd.desc.toLowerCase().includes(q)
    );
  });

  const executeCommand = (cmd: JumpCommand) => {
    setIsCommandModalOpen(false);
    if (cmd.action) {
      cmd.action();
      success(`已执行快捷指令: ${cmd.name}`);
    } else if (cmd.moduleId) {
      onNavigate(cmd.moduleId);
      success(`已快速跳转至: ${cmd.name}`);
    }
  };

  const currentPerfData = PERFORMANCE_DATA[perfTimeframe];
  const currentPerfSample = currentPerfData[currentPerfData.length - 1];
  const latencyExceeded = currentPerfSample.latency > performanceThresholds.latency;
  const errorRateExceeded = currentPerfSample.errorRate > performanceThresholds.errorRate;
  const exceededMetricCount = Number(latencyExceeded) + Number(errorRateExceeded);

  return (
    <div className="space-y-6 relative">
      {/* 悬浮置顶：常用操作任务列表与全局快捷指令触发器 (严格 enterprise-card 规范) */}
      <div className="sticky top-0 z-20 -mt-2 -mx-2 px-2 pt-2 pb-1 backdrop-blur-md bg-[var(--console-canvas)]/80 ">
        <div className="enterprise-card p-2.5 sm:p-3 bg-[var(--console-surface)]  shadow-md border border-[var(--console-border-strong)]  flex flex-wrap items-center justify-between gap-2.5">
          {/* 左侧：任务队列摘要与高频常用入口 */}
          <div className="flex items-center gap-2 flex-1 min-w-0 max-w-full overflow-hidden">
            <div className="flex items-center gap-1.5 pr-2 border-r border-[var(--console-border)]  shrink-0">
              <span className="w-2 h-2 rounded-full bg-[var(--console-accent)]  animate-pulse" />
              <span className="text-xs font-bold text-[var(--console-text)]  whitespace-nowrap">
                高频任务
              </span>
            </div>

            {/* 常用操作任务快捷标签按钮 (支持移动端左右横滑) */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 no-scrollbar flex-1 min-w-0">
              <button
                onClick={() => onNavigate('orders')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[var(--console-text)]  bg-[var(--console-canvas)]  hover:bg-[var(--console-selected)]  hover:text-[var(--console-brand)]  border border-[var(--console-border-strong)]  hover:border-[var(--console-accent)] rounded-[2px] cursor-pointer transition-colors shrink-0"
                title="进入待发货订单处理流程"
              >
                <Clock className="w-3.5 h-3.5 text-[var(--console-warning-text)]" />
                <span>待履约发货</span>
                <span className="font-mono font-bold text-[var(--console-brand)]  bg-[var(--console-selected)]  px-1 py-0.2 rounded-[2px]">
                  12
                </span>
              </button>

              <button
                onClick={() => onNavigate('members')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[var(--console-text)]  bg-[var(--console-canvas)]  hover:bg-[var(--console-selected)]  hover:text-[var(--console-brand)]  border border-[var(--console-border-strong)]  hover:border-[var(--console-accent)] rounded-[2px] cursor-pointer transition-colors shrink-0"
                title="审批团长晋升与入驻资质"
              >
                <Users className="w-3.5 h-3.5 text-[var(--console-success-text)] " />
                <span>团长审核</span>
                <span className="font-mono font-bold text-[var(--console-success-text)]  bg-[var(--console-success-bg)]  px-1 py-0.2 rounded-[2px]">
                  4
                </span>
              </button>

              <button
                onClick={() => onNavigate('finance')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[var(--console-text)]  bg-[var(--console-canvas)]  hover:bg-[var(--console-danger-bg)]  hover:text-[var(--console-danger-text)]  border border-[var(--console-border-strong)]  hover:border-[var(--console-danger)] rounded-[2px] cursor-pointer transition-colors shrink-0"
                title="处理抖音跨期对账差异"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-[var(--console-danger-text)] " />
                <span>差异平账</span>
                <span className="font-mono font-bold text-[var(--console-danger-text)]  bg-[var(--console-danger-bg)]  px-1 py-0.2 rounded-[2px]">
                  -￥1,280
                </span>
              </button>

              <button
                onClick={() => onNavigate('products')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[var(--console-text)]  bg-[var(--console-canvas)]  hover:bg-[var(--console-selected)]  hover:text-[var(--console-brand)]  border border-[var(--console-border-strong)]  hover:border-[var(--console-accent)] rounded-[2px] cursor-pointer transition-colors shrink-0"
                title="录入新商品及规格SKU"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--console-accent)] " />
                <span>新建SPU</span>
              </button>

              <button
                onClick={() => onNavigate('supply-chain')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[var(--console-text)]  bg-[var(--console-canvas)]  hover:bg-[var(--console-selected)]  hover:text-[var(--console-brand)]  border border-[var(--console-border-strong)]  hover:border-[var(--console-accent)] rounded-[2px] cursor-pointer transition-colors shrink-0"
                title="向中心仓发起采购补货单"
              >
                <Truck className="w-3.5 h-3.5 text-[var(--console-text-secondary)] " />
                <span>仓储补货</span>
              </button>
            </div>
          </div>

          {/* 右侧：全局快捷指令触发按钮 */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setIsCommandModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[var(--console-brand)]  bg-[var(--console-selected)]  hover:bg-[var(--console-selected)]  border border-[var(--console-selected-border)]  rounded-[2px] cursor-pointer transition-colors"
              title="使用 ⌘K 快速检索或执行后台操作"
            >
              <Search className="w-3.5 h-3.5 text-[var(--console-accent)] " />
              <span className="hidden sm:inline">全局快捷指令</span>
              <kbd className="hidden sm:inline-block px-1 py-0.2 text-[10px] font-mono bg-[var(--console-surface)]  border border-[var(--console-border-strong)]  rounded-[2px] text-[var(--console-text-muted)] ">
                ⌘K
              </kbd>
            </button>
          </div>
        </div>
      </div>

      {/* 顶部实例状态条 */}
      <div className="enterprise-card p-4 bg-[var(--console-surface)]  flex flex-wrap items-center justify-between gap-4 border-l-3 border-l-[var(--console-brand)]  border-[var(--console-border-strong)] ">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-xs text-[var(--console-text)] ">
              {instance.brandName} 控制台已就绪
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-[2px] bg-[var(--console-selected)]  text-[var(--console-brand)]  font-bold border border-[var(--console-selected-border)] ">
              {instance.tier} 旗舰部署
            </span>
            <span className="flex items-center gap-1 text-[11px] text-[var(--console-success-text)] ">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--console-success)]  animate-ping" />
              实时监控链路正常
            </span>
          </div>
          <p className="text-xs text-[var(--console-text-muted)] ">
            当前处于「全平台总管辖」视图。系统已自动同步全渠道交易数据与仓配分发队列。
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onNavigate('orders')}
            leftIcon={<Clock className="w-3.5 h-3.5 text-[var(--console-warning-text)]" />}
          >
            待发货订单 (12)
          </Button>
          <Button
            size="sm"
            variant="primary"
            onClick={() => onNavigate('finance')}
            leftIcon={<CircleDollarSign className="w-3.5 h-3.5" />}
          >
            处理待对账批次
          </Button>
        </div>
      </div>

      {/* 管理员常用运营任务快捷入口容器 (Frequently Accessed Operational Tasks - enterprise-card) */}
      <div className="enterprise-card p-3.5 sm:p-5 bg-[var(--console-surface)]  border border-[var(--console-border-strong)]  shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--console-border)]  pb-3.5 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[var(--console-text)]  tracking-tight">
                常用运营操作任务 (Frequently Accessed Operational Tasks)
              </h3>
              <span className="text-[10px] font-mono text-[var(--console-brand)]  bg-[var(--console-selected)]  px-1.5 py-0.5 border border-[var(--console-selected-border)]  rounded-[2px] font-semibold">
                6 项高频流
              </span>
            </div>
            <p className="text-xs text-[var(--console-text-muted)]  mt-0.5">
              为管理员聚合日常核心业务快链：订单履约出库、商品SKU调价、三方对账签批与分销审核
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCommandModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[var(--console-brand)]  bg-[var(--console-canvas)]  hover:bg-[var(--console-selected)]  border border-[var(--console-border-strong)]  hover:border-[var(--console-accent)] rounded-[2px] cursor-pointer transition-colors"
            >
              <Search className="w-3.5 h-3.5 text-[var(--console-accent)] " />
              <span>按 ⌘K 唤起全部指令</span>
            </button>
          </div>
        </div>

        {/* 常用操作任务快捷网格 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {/* 1. 履约与发货 (Process Pending Orders) */}
          <div
            onClick={() => onNavigate('orders')}
            className="group p-3.5 bg-[var(--console-canvas)]  hover:bg-[var(--console-selected)]/50  border border-[var(--console-border)]  hover:border-[var(--console-accent)]  rounded-[2px] transition-all cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 bg-[var(--console-surface)]  border border-[var(--console-border-strong)]  rounded-[2px] text-[var(--console-warning-text)] group-hover:border-[var(--console-accent)] transition-colors">
                    <Clock className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-bold text-[var(--console-text)]  group-hover:text-[var(--console-brand)]  transition-colors">
                    履约出库发货 (Process Pending Orders)
                  </span>
                </div>
                <span className="text-[11px] font-mono font-bold text-[var(--console-warning-text)] bg-[var(--console-warning-bg)]  border border-[var(--console-warning-border)]  px-1.5 py-0.2 rounded-[2px] tabular-nums">
                  12 笔待发
                </span>
              </div>
              <p className="text-[11px] text-[var(--console-text-muted)]  leading-relaxed">
                顺丰速运批量推单打单，即时录入物流运单号并回传渠道同步
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-[var(--console-border)]  flex items-center justify-between text-[11px]">
              <span className="text-[var(--console-text-muted)] ">顺丰打单组件就绪</span>
              <span className="text-[var(--console-accent)]  font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                <span>立即发货</span>
                <ArrowRight className="w-3 h-3" />
              </span>
            </div>
          </div>

          {/* 2. 价格与SKU维护 (Update Pricing & SKUs) */}
          <div
            onClick={() => onNavigate('products')}
            className="group p-3.5 bg-[var(--console-canvas)]  hover:bg-[var(--console-selected)]/50  border border-[var(--console-border)]  hover:border-[var(--console-accent)]  rounded-[2px] transition-all cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 bg-[var(--console-surface)]  border border-[var(--console-border-strong)]  rounded-[2px] text-[var(--console-accent)]  group-hover:border-[var(--console-accent)] transition-colors">
                    <Package className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-bold text-[var(--console-text)]  group-hover:text-[var(--console-brand)]  transition-colors">
                    价格与SKU调价 (Update Pricing)
                  </span>
                </div>
                <span className="text-[11px] font-mono font-semibold text-[var(--console-brand)]  bg-[var(--console-selected)]  border border-[var(--console-selected-border)]  px-1.5 py-0.2 rounded-[2px]">
                  价格矩阵
                </span>
              </div>
              <p className="text-[11px] text-[var(--console-text-muted)]  leading-relaxed">
                批量调整各规格销售基准价、分销结算底价与虚拟库存配额
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-[var(--console-border)]  flex items-center justify-between text-[11px]">
              <span className="text-[var(--console-text-muted)] ">明前特贡春茶上市调价</span>
              <span className="text-[var(--console-accent)]  font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                <span>管理SKU</span>
                <ArrowRight className="w-3 h-3" />
              </span>
            </div>
          </div>

          {/* 3. 资金与周期对账 (Review Financials) */}
          <div
            onClick={() => onNavigate('finance')}
            className="group p-3.5 bg-[var(--console-canvas)]  hover:bg-[var(--console-selected)]/50  border border-[var(--console-border)]  hover:border-[var(--console-accent)]  rounded-[2px] transition-all cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 bg-[var(--console-surface)]  border border-[var(--console-border-strong)]  rounded-[2px] text-[var(--console-brand)]  group-hover:border-[var(--console-accent)] transition-colors">
                    <CircleDollarSign className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-bold text-[var(--console-text)]  group-hover:text-[var(--console-brand)]  transition-colors">
                    周期对账与终审 (Review Financials)
                  </span>
                </div>
                <span className="text-[11px] font-mono font-bold text-[var(--console-brand)]  bg-[var(--console-selected)]  border border-[var(--console-selected-border)]  px-1.5 py-0.2 rounded-[2px] tabular-nums">
                  待审 ￥20.7w
                </span>
              </div>
              <p className="text-[11px] text-[var(--console-text-muted)]  leading-relaxed">
                审核大湾区与华东仓周结算批次，排查抖音渠道跨期退款差异
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-[var(--console-border)]  flex items-center justify-between text-[11px]">
              <span className="text-[var(--console-danger-text)]  font-mono tabular-nums font-semibold">差异 -￥1,280</span>
              <span className="text-[var(--console-accent)]  font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                <span>终审放款</span>
                <ArrowRight className="w-3 h-3" />
              </span>
            </div>
          </div>

          {/* 4. 团长与分销资质复核 (Review Leader Applications) */}
          <div
            onClick={() => onNavigate('members')}
            className="group p-3.5 bg-[var(--console-canvas)]  hover:bg-[var(--console-selected)]/50  border border-[var(--console-border)]  hover:border-[var(--console-accent)]  rounded-[2px] transition-all cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 bg-[var(--console-surface)]  border border-[var(--console-border-strong)]  rounded-[2px] text-[var(--console-success-text)]  group-hover:border-[var(--console-accent)] transition-colors">
                    <Users className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-bold text-[var(--console-text)]  group-hover:text-[var(--console-brand)]  transition-colors">
                    分销团长资格审批 (Leader Approvals)
                  </span>
                </div>
                <span className="text-[11px] font-mono font-bold text-[var(--console-success-text)]  bg-[var(--console-success-bg)]  border border-[var(--console-success-border)]  px-1.5 py-0.2 rounded-[2px] tabular-nums">
                  4 位待审
                </span>
              </div>
              <p className="text-[11px] text-[var(--console-text-muted)]  leading-relaxed">
                复核新晋团长提报的社群与推荐背书，核准激活 12% 分润权限
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-[var(--console-border)]  flex items-center justify-between text-[11px]">
              <span className="text-[var(--console-text-muted)] ">王雪玲下属直推会员</span>
              <span className="text-[var(--console-accent)]  font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                <span>进入审批</span>
                <ArrowRight className="w-3 h-3" />
              </span>
            </div>
          </div>

          {/* 5. 中心仓采购入库补货 (Restock Central Inventory) */}
          <div
            onClick={() => onNavigate('supply-chain')}
            className="group p-3.5 bg-[var(--console-canvas)]  hover:bg-[var(--console-selected)]/50  border border-[var(--console-border)]  hover:border-[var(--console-accent)]  rounded-[2px] transition-all cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 bg-[var(--console-surface)]  border border-[var(--console-border-strong)]  rounded-[2px] text-[var(--console-text-secondary)]  group-hover:border-[var(--console-accent)] transition-colors">
                    <Truck className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-bold text-[var(--console-text)]  group-hover:text-[var(--console-brand)]  transition-colors">
                    仓储采购与入库补货 (Restock Inventory)
                  </span>
                </div>
                <span className="text-[11px] font-mono font-semibold text-[var(--console-danger-text)]  bg-[var(--console-danger-bg)]  border border-[var(--console-danger-border)]  px-1.5 py-0.2 rounded-[2px]">
                  2 款缺货预警
                </span>
              </div>
              <p className="text-[11px] text-[var(--console-text-muted)]  leading-relaxed">
                监控安吉白茶与长白山椴树蜜动销速率，向下游基地追加采购单
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-[var(--console-border)]  flex items-center justify-between text-[11px]">
              <span className="text-[var(--console-text-muted)] ">华东中央仓容量 64%</span>
              <span className="text-[var(--console-accent)]  font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                <span>发起采购</span>
                <ArrowRight className="w-3 h-3" />
              </span>
            </div>
          </div>

          {/* 6. 全渠道推单链路巡检 (Inspect Channel Health) */}
          <div
            onClick={() => onNavigate('channels')}
            className="group p-3.5 bg-[var(--console-canvas)]  hover:bg-[var(--console-selected)]/50  border border-[var(--console-border)]  hover:border-[var(--console-accent)]  rounded-[2px] transition-all cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 bg-[var(--console-surface)]  border border-[var(--console-border-strong)]  rounded-[2px] text-[var(--console-info-text)]  group-hover:border-[var(--console-accent)] transition-colors">
                    <Radio className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-bold text-[var(--console-text)]  group-hover:text-[var(--console-brand)]  transition-colors">
                    全渠道推单监控 (Channel Health)
                  </span>
                </div>
                <span className="text-[11px] font-mono font-semibold text-[var(--console-success-text)]  bg-[var(--console-success-bg)]  border border-[var(--console-success-border)]  px-1.5 py-0.2 rounded-[2px]">
                  4 渠道在线
                </span>
              </div>
              <p className="text-[11px] text-[var(--console-text-muted)]  leading-relaxed">
                微信小程序、巨量千川、快手小店与线下智慧大屏 API 状态与时延监控
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-[var(--console-border)]  flex items-center justify-between text-[11px]">
              <span className="text-[var(--console-text-muted)] ">平均延迟 24ms</span>
              <span className="text-[var(--console-accent)]  font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                <span>链路探针</span>
                <ArrowRight className="w-3 h-3" />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 核心经营概况指标卡阵列 (4-Col Grid) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="今日 GMV (成交总额)"
          prefix="￥"
          value="182,490.00"
          changeRate={14.8}
          periodLabel="较昨日此时"
          footnote="全平台全渠道累计"
          actionText="明细"
          onAction={() => onNavigate('analytics')}
        />
        <MetricCard
          label="有效支付订单量"
          value={1284}
          suffix="单"
          changeRate={8.2}
          periodLabel="较昨日"
          footnote="客单价 ￥142.12"
          actionText="订单"
          onAction={() => onNavigate('orders')}
        />
        <MetricCard
          label="活跃分销团长 / 节点"
          value={342}
          suffix="人"
          changeRate={5.1}
          periodLabel="近7日新增 28人"
          footnote="贡献佣金 ￥24,190"
          actionText="节点树"
          onAction={() => onNavigate('distribution')}
        />
        <MetricCard
          label="待处理对账差异"
          prefix="￥"
          value="-1,280.00"
          status="warning"
          footnote="抖音电商直营分店待核"
          actionText="立即对账"
          onAction={() => onNavigate('finance')}
        />
      </div>

      {/* ======================================================== */}
      {/* 核心新增：系统稳定性与性能遥测看板 (System Stability & Performance Telemetry) */}
      {/* ======================================================== */}
      <div className="enterprise-card p-4 sm:p-5 bg-[var(--console-surface)]  border border-[var(--console-border-strong)]  shadow-2xs space-y-4">
        {/* 卡片头部与时段筛选 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--console-border)]  pb-3.5">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-[2px] bg-[var(--console-selected)]  border border-[var(--console-selected-border)]  text-[var(--console-brand)] ">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[var(--console-text)]  tracking-tight">
                  系统性能与稳定性监控看板 (System Performance & Stability)
                </h3>
                <span aria-live="polite" className={`flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-[2px] border font-semibold ${exceededMetricCount
                  ? 'text-[var(--console-danger-text)] bg-[var(--console-danger-bg)] border-[var(--console-danger-border)]'
                  : 'text-[var(--console-success-text)]  bg-[var(--console-success-bg)]  border-[var(--console-success-border)] '}`}>
                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                  {exceededMetricCount ? `${exceededMetricCount} 项指标超限` : '当前指标未超限'}
                </span>
              </div>
              <p className="text-xs text-[var(--console-text-muted)]  mt-0.5">
                性能示例数据 · 指标取所选时段最新采样，阈值保存后立即生效
              </p>
            </div>
          </div>

          {/* 时段切换与工程探针直达 */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center border border-[var(--console-border-strong)]  rounded-[2px] p-0.5 bg-[var(--console-canvas)] ">
              {(['1h', '6h', '24h'] as const).map((tf) => (
                <button
                  key={tf}
                  onClick={() => setPerfTimeframe(tf)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-[2px] transition-colors cursor-pointer ${
                    perfTimeframe === tf
                      ? 'bg-[var(--console-surface)]  text-[var(--console-brand)]  shadow-xs font-semibold'
                      : 'text-[var(--console-text-muted)]  hover:text-[var(--console-text)] '
                  }`}
                >
                  {tf === '1h' ? '最近 1 小时' : tf === '6h' ? '最近 6 小时' : '24 小时趋势'}
                </button>
              ))}
            </div>

            <Button
              size="sm"
              variant="outline"
              onClick={openThresholdDrawer}
              leftIcon={<Sliders className="w-3.5 h-3.5" />}
            >
              阈值配置
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onNavigate('engineering')}
              leftIcon={<Cpu className="w-3.5 h-3.5" />}
            >
              微服务拓扑
            </Button>
          </div>
        </div>

        {/* 4 组实时微指标概览 (Key Performance Indicator Badges) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className={`p-3 border rounded-[2px] ${latencyExceeded
            ? 'bg-[var(--console-danger-bg)] border-[var(--console-danger-border)]'
            : 'bg-[var(--console-canvas)]  border-[var(--console-border)] '}`}>
            <div className="flex items-center justify-between text-xs text-[var(--console-text-muted)] ">
              <span>P95 请求延迟 (Latency)</span>
              <Gauge className={`w-3.5 h-3.5 ${latencyExceeded ? 'text-[var(--console-danger-text)]' : 'text-[var(--console-info-text)]'}`} />
            </div>
            <div className="flex items-baseline gap-1 mt-1.5">
              <span className={`text-xl font-bold font-mono tabular-nums ${latencyExceeded ? 'text-[var(--console-danger-text)]' : 'text-[var(--console-text)] '}`}>
                {currentPerfSample.latency.toFixed(1)}
              </span>
              <span className="text-xs text-[var(--console-text-muted)] ">ms</span>
            </div>
            <div className={`text-[10px] mt-1 font-mono flex items-center gap-1 ${latencyExceeded ? 'text-[var(--console-danger-text)]' : 'text-[var(--console-success-text)] '}`}>
              {latencyExceeded && <AlertTriangle className="w-3 h-3 shrink-0" />}
              <span>{latencyExceeded ? '超过阈值' : '未超过阈值'} · {performanceThresholds.latency} ms</span>
            </div>
          </div>

          <div className="p-3 bg-[var(--console-canvas)]  border border-[var(--console-border)]  rounded-[2px]">
            <div className="flex items-center justify-between text-xs text-[var(--console-text-muted)] ">
              <span>服务器平均响应 (Server Time)</span>
              <Zap className="w-3.5 h-3.5 text-[var(--console-accent)]" />
            </div>
            <div className="flex items-baseline gap-1 mt-1.5">
              <span className="text-xl font-bold font-mono text-[var(--console-text)]  tabular-nums">
                {currentPerfSample.responseTime.toFixed(1)}
              </span>
              <span className="text-xs text-[var(--console-text-muted)] ">ms</span>
            </div>
            <div className="text-[10px] text-[var(--console-text-muted)]  mt-1 font-mono">
              CDN 边缘直连缓存率 98.4%
            </div>
          </div>

          <div className={`p-3 border rounded-[2px] ${errorRateExceeded
            ? 'bg-[var(--console-danger-bg)] border-[var(--console-danger-border)]'
            : 'bg-[var(--console-canvas)]  border-[var(--console-border)] '}`}>
            <div className="flex items-center justify-between text-xs text-[var(--console-text-muted)] ">
              <span>接口异常率 (Error Rate)</span>
              <AlertTriangle className={`w-3.5 h-3.5 ${errorRateExceeded ? 'text-[var(--console-danger-text)]' : 'text-[var(--console-warning-text)]'}`} />
            </div>
            <div className="flex items-baseline gap-1 mt-1.5">
              <span className={`text-xl font-bold font-mono tabular-nums ${errorRateExceeded ? 'text-[var(--console-danger-text)]' : 'text-[var(--console-text)] '}`}>
                {currentPerfSample.errorRate.toFixed(3)}%
              </span>
            </div>
            <div className={`text-[10px] mt-1 font-mono ${errorRateExceeded ? 'text-[var(--console-danger-text)]' : 'text-[var(--console-success-text)] '}`}>
              {errorRateExceeded ? '超过阈值' : '未超过阈值'} · {performanceThresholds.errorRate}%
            </div>
          </div>

          <div className="p-3 bg-[var(--console-canvas)]  border border-[var(--console-border)]  rounded-[2px]">
            <div className="flex items-center justify-between text-xs text-[var(--console-text-muted)] ">
              <span>瞬时网关吞吐 (Throughput)</span>
              <Activity className="w-3.5 h-3.5 text-[var(--console-brand)] " />
            </div>
            <div className="flex items-baseline gap-1 mt-1.5">
              <span className="text-xl font-bold font-mono text-[var(--console-text)]  tabular-nums">
                {currentPerfSample.qps.toLocaleString('en-US')}
              </span>
              <span className="text-xs text-[var(--console-text-muted)] ">QPS</span>
            </div>
            <div className="text-[10px] text-[var(--console-text-muted)]  mt-1 font-mono">
              集群实例总负载: 32% (裕度充分)
            </div>
          </div>
        </div>

        {/* Recharts 折线与渐变面积图 */}
        <div className="h-64 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={currentPerfData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="latencyGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#06B6D4" stopOpacity={theme === 'dark' ? 0.45 : 0.25} />
                  <stop offset="95%" stopColor="#06B6D4" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="responseGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1F5EFF" stopOpacity={theme === 'dark' ? 0.45 : 0.25} />
                  <stop offset="95%" stopColor="#1F5EFF" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="errorGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F59E0B" stopOpacity={theme === 'dark' ? 0.45 : 0.25} />
                  <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.0} />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--console-border)"
                vertical={false}
              />

              <XAxis
                dataKey="time"
                stroke="var(--console-text-muted)"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: "var(--console-border-strong)" }}
              />

              <YAxis
                stroke="var(--console-text-muted)"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                unit="ms"
              />

              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const sample = payload[0].payload;
                    return (
                      <div className="bg-[var(--console-surface)]  border border-[var(--console-border-strong)]  shadow-lg rounded-[2px] p-2.5 text-xs text-[var(--console-text)]  font-mono leading-tight">
                        <p className="font-sans font-bold mb-1.5 text-[var(--console-brand)] ">
                          采样时间点: {label}
                        </p>
                        <div className="space-y-1">
                          <p className={`flex items-center justify-between gap-4 ${sample.latency > performanceThresholds.latency ? 'text-[var(--console-danger-text)]' : 'text-[var(--console-info-text)]'}`}>
                            <span>P95 请求延迟:</span>
                            <span className="font-bold">{sample.latency} ms{sample.latency > performanceThresholds.latency ? ' · 超限' : ''}</span>
                          </p>
                          <p className="flex items-center justify-between gap-4 text-[var(--console-accent)] ">
                            <span>服务器响应耗时:</span>
                            <span className="font-bold">{sample.responseTime} ms</span>
                          </p>
                          <p className={`flex items-center justify-between gap-4 ${sample.errorRate > performanceThresholds.errorRate ? 'text-[var(--console-danger-text)]' : 'text-[var(--console-warning-text)]'}`}>
                            <span>异常错误率:</span>
                            <span className="font-bold">{sample.errorRate}%{sample.errorRate > performanceThresholds.errorRate ? ' · 超限' : ''}</span>
                          </p>
                          <p className="flex items-center justify-between gap-4 text-[var(--console-text-muted)]  border-t border-[var(--console-border)]  pt-1">
                            <span>吞吐量 QPS:</span>
                            <span className="font-bold">{sample.qps}</span>
                          </p>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />

              <Legend
                verticalAlign="top"
                align="right"
                wrapperStyle={{ paddingBottom: '10px', fontSize: '11px' }}
                formatter={(value) => (
                  <span className="text-[var(--console-text-secondary)] ">{value}</span>
                )}
              />

              <Area
                type="monotone"
                dataKey="latency"
                name="P95 请求延迟 (Latency)"
                stroke={theme === 'dark' ? '#22D3EE' : '#06B6D4'}
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#latencyGradient)"
              />

              <Area
                type="monotone"
                dataKey="responseTime"
                name="服务器响应时间 (Response Time)"
                stroke={theme === 'dark' ? '#60A5FA' : '#1F5EFF'}
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#responseGradient)"
              />

              <Area
                type="monotone"
                dataKey="errorRate"
                name="接口错误率 (%)"
                stroke={theme === 'dark' ? '#FBBF24' : '#F59E0B'}
                strokeWidth={1.5}
                strokeDasharray="4 2"
                fillOpacity={1}
                fill="url(#errorGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* 底部保护状态标签 */}
        <div className="pt-2 border-t border-[var(--console-border)]  flex flex-wrap items-center justify-between text-[11px] text-[var(--console-text-muted)] ">
          <div className="flex items-center gap-4">
            <span>数据库只读连接池: 32 / 128 (健康)</span>
            <span>·</span>
            <span>自动弹性扩容阈值: CPU &gt; 70% (当前 28%)</span>
          </div>
          <div className="flex items-center gap-1 text-[var(--console-accent)]  hover:underline cursor-pointer" onClick={() => onNavigate('engineering')}>
            <span>查看完整 LK 架构拓扑与哨兵日志</span>
            <ChevronRight className="w-3 h-3" />
          </div>
        </div>
      </div>

      {/* 任务流驱动区 (ERPNext / Medusa 风格)：待处理工作 + 常用业务入口 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 左侧 2列：待处理高优先级工作列表 */}
        <div className="lg:col-span-2 enterprise-card p-5 bg-[var(--console-surface)]  border border-[var(--console-border-strong)]  flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 border-b border-[var(--console-border)]  pb-3">
              <div>
                <h3 className="text-sm font-bold text-[var(--console-text)] ">待处理任务队列 (Next Steps)</h3>
                <p className="text-xs text-[var(--console-text-muted)]  mt-0.5">
                  需要运营主管或财务处理的实时阻塞任务
                </p>
              </div>
              <span className="text-xs font-mono text-[var(--console-warning-text)] bg-[var(--console-warning-bg)]  px-2 py-0.5 border border-[var(--console-warning-border)]  rounded-[2px]">
                4 项待办
              </span>
            </div>

            <div className="divide-y divide-[var(--console-border)]  text-xs">
              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-[var(--console-warning)] mt-1.5 shrink-0" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[var(--console-text)] ">订单售后退款申诉</span>
                      <StatusBadge variant="warning" label="紧急退款" />
                    </div>
                    <p className="text-[var(--console-text-muted)]  mt-0.5">
                      订单 LK-ORD-20260402-6102 (买家: 赵子豪) 申请规格重拍，待冲正确认
                    </p>
                  </div>
                </div>
                <div className="self-end sm:self-auto shrink-0">
                  <Button size="sm" variant="secondary" onClick={() => onNavigate('orders')}>
                    审核售后
                  </Button>
                </div>
              </div>

              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-[var(--console-accent)] mt-1.5 shrink-0" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[var(--console-text)] ">会员升级入驻待初审</span>
                      <StatusBadge variant="info" label="资质复核" />
                    </div>
                    <p className="text-[var(--console-text-muted)]  mt-0.5">
                      用户「张建国」提交社区团长申请材料，关联上级「王雪玲」已背书
                    </p>
                  </div>
                </div>
                <div className="self-end sm:self-auto shrink-0">
                  <Button size="sm" variant="secondary" onClick={() => onNavigate('members')}>
                    审批会员
                  </Button>
                </div>
              </div>

              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-[var(--console-danger)] mt-1.5 shrink-0" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[var(--console-text)] ">商品库存警戒预警</span>
                      <StatusBadge variant="error" label="仅剩 68 件" />
                    </div>
                    <p className="text-[var(--console-text-muted)]  mt-0.5">
                      【主打农产生态】长白山头道椴树原蜜 达到最低安全阈值，需补充采购单
                    </p>
                  </div>
                </div>
                <div className="self-end sm:self-auto shrink-0">
                  <Button size="sm" variant="secondary" onClick={() => onNavigate('supply-chain')}>
                    发起采购
                  </Button>
                </div>
              </div>

              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-[var(--console-brand)]  mt-1.5 shrink-0" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[var(--console-text)] ">周对账批次待封存结算</span>
                      <StatusBadge variant="brand" label="周期账单" />
                    </div>
                    <p className="text-[var(--console-text-muted)]  mt-0.5">
                      批次 SETTLE-202604-W1 (大湾区供应链节点 ￥207,480.00) 待终审签批
                    </p>
                  </div>
                </div>
                <div className="self-end sm:self-auto shrink-0">
                  <Button size="sm" variant="secondary" onClick={() => onNavigate('finance')}>
                    终审对账
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 右侧 1列：常用入口与快速工作台 (ERPNext Workspace Shortcut Style) */}
        <div className="enterprise-card p-5 bg-[var(--console-surface)]  border border-[var(--console-border-strong)]  flex flex-col justify-between">
          <div>
            <div className="mb-4 border-b border-[var(--console-border)]  pb-3">
              <h3 className="text-sm font-bold text-[var(--console-text)] ">常用工作台入口</h3>
              <p className="text-xs text-[var(--console-text-muted)]  mt-0.5">日常高频业务操作快捷直达</p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {[
                { name: '商品新建与SKU', icon: <Package className="w-4 h-4 text-[var(--console-accent)] " />, target: 'products' },
                { name: '订单履约打单', icon: <ShoppingCart className="w-4 h-4 text-[var(--console-brand)] " />, target: 'orders' },
                { name: '会员关系链查询', icon: <Users className="w-4 h-4 text-[var(--console-success-text)] " />, target: 'members' },
                { name: '财务对账结算', icon: <CircleDollarSign className="w-4 h-4 text-[var(--console-warning-text)]" />, target: 'finance' },
                { name: '渠道分发管理', icon: <Layers className="w-4 h-4 text-[var(--console-info-text)] " />, target: 'channels' },
                { name: '合规资质核验', icon: <FileCheck2 className="w-4 h-4 text-[var(--console-text-secondary)] " />, target: 'qualifications' },
              ].map((shortcut) => (
                <button
                  key={shortcut.name}
                  onClick={() => onNavigate(shortcut.target)}
                  className="p-3 bg-[var(--console-canvas)]  hover:bg-[var(--console-selected)]  border border-[var(--console-border)]  hover:border-[var(--console-accent)] rounded-[2px] text-left cursor-pointer transition-all group flex flex-col justify-between h-20"
                >
                  <div className="flex items-center justify-between">
                    <span>{shortcut.icon}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[var(--console-text-muted)]  opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                  <span className="text-xs font-semibold text-[var(--console-text-secondary)]  group-hover:text-[var(--console-brand)]  truncate">
                    {shortcut.name}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[var(--console-border)]  flex items-center justify-between text-xs text-[var(--console-text-muted)] ">
            <span>系统状态</span>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[var(--console-success)] " />
              <span className="font-mono text-[var(--console-text)]  font-medium">99.98% 可用性</span>
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      <Drawer
        isOpen={isThresholdDrawerOpen}
        onClose={() => setIsThresholdDrawerOpen(false)}
        title="性能监控阈值配置"
        subtitle={`${instance.brandName} · ${instance.instanceId}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => {
              setThresholdDraft(thresholdDraftFrom(DEFAULT_PERFORMANCE_THRESHOLDS));
              setThresholdErrors({});
            }}>恢复默认</Button>
            <Button variant="outline" onClick={() => setIsThresholdDrawerOpen(false)}>取消</Button>
            <Button type="submit" form="performance-threshold-form">保存阈值</Button>
          </>
        }
      >
        <form id="performance-threshold-form" onSubmit={savePerformanceThresholds} noValidate className="space-y-6">
          <div className="p-3 border border-[var(--console-selected-border)]  bg-[var(--console-selected)]  text-[var(--console-text-secondary)] ">
            当指标<strong>大于</strong>阈值时，数值、边框和状态提示会显示为红色；等于阈值时保持正常。
          </div>
          <Input
            id="performance-latency-threshold"
            label="P95 延迟阈值（ms）"
            type="number"
            min="0"
            step="any"
            fullWidth
            value={thresholdDraft.latency}
            onChange={(event) => {
              setThresholdDraft((draft) => ({ ...draft, latency: event.target.value }));
              setThresholdErrors((errors) => ({ ...errors, latency: undefined }));
            }}
            error={thresholdErrors.latency}
            helperText={`当前最新采样：${currentPerfSample.latency.toFixed(1)} ms；默认阈值：50 ms。`}
          />
          <Input
            id="performance-error-rate-threshold"
            label="接口错误率阈值（%）"
            type="number"
            min="0"
            max="100"
            step="any"
            fullWidth
            value={thresholdDraft.errorRate}
            onChange={(event) => {
              setThresholdDraft((draft) => ({ ...draft, errorRate: event.target.value }));
              setThresholdErrors((errors) => ({ ...errors, errorRate: undefined }));
            }}
            error={thresholdErrors.errorRate}
            helperText={`输入 0.05 即表示 0.05%。当前最新采样：${currentPerfSample.errorRate.toFixed(3)}%。`}
          />
          <div className="space-y-2 border-t border-[var(--console-border)]  pt-4 text-[var(--console-text-muted)] ">
            <p>当前生效：延迟 {performanceThresholds.latency} ms，错误率 {performanceThresholds.errorRate}%。</p>
            <p>点击保存后生效。配置按实例保存在此浏览器，关闭侧栏不会应用未保存的修改。</p>
          </div>
        </form>
      </Drawer>

      {/* 全局快捷指令搜索模态弹窗 (⌘K Quick Command Palette) */}
      {/* ======================================================== */}
      {isCommandModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4">
          {/* 遮罩 */}
          <div
            className="fixed inset-0 bg-[var(--console-overlay)] backdrop-blur-xs transition-opacity"
            onClick={() => setIsCommandModalOpen(false)}
          />

          {/* 弹窗主体 */}
          <div className="relative w-full max-w-2xl bg-[var(--console-surface)]  border border-[var(--console-border-strong)]  rounded-[2px] shadow-2xl overflow-hidden z-10 flex flex-col max-h-[75vh]">
            {/* 搜索输入区 */}
            <div className="flex items-center px-4 py-3.5 border-b border-[var(--console-border)]  bg-[var(--console-surface)]  gap-3">
              <Search className="w-5 h-5 text-[var(--console-brand)]  shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSelectedIdx(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSelectedIdx((prev) =>
                      prev < filteredCommands.length - 1 ? prev + 1 : 0
                    );
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSelectedIdx((prev) =>
                      prev > 0 ? prev - 1 : filteredCommands.length - 1
                    );
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    if (filteredCommands[selectedIdx]) {
                      executeCommand(filteredCommands[selectedIdx]);
                    }
                  } else if (e.key === 'Escape') {
                    setIsCommandModalOpen(false);
                  }
                }}
                placeholder="搜索任意业务模块、操作任务或系统功能 (输入关键词如：发货、对账、团长...)"
                className="w-full text-sm bg-transparent text-[var(--console-text)]  placeholder:text-[var(--console-text-disabled)]  outline-none"
              />
              <button
                onClick={() => setIsCommandModalOpen(false)}
                className="p-1 text-[var(--console-text-muted)]  hover:text-[var(--console-text)]  rounded-[2px]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 指令列表 */}
            <div className="flex-1 overflow-y-auto p-2 divide-y divide-[var(--console-border)] ">
              {filteredCommands.length === 0 ? (
                <div className="p-8 text-center text-xs text-[var(--console-text-muted)] ">
                  未找到与「{searchQuery}」相关的快捷指令
                </div>
              ) : (
                filteredCommands.map((cmd, idx) => {
                  const isSelected = idx === selectedIdx;
                  return (
                    <div
                      key={cmd.id}
                      onClick={() => executeCommand(cmd)}
                      onMouseEnter={() => setSelectedIdx(idx)}
                      className={`flex items-center justify-between p-2.5 rounded-[2px] cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[var(--console-selected)]  border-l-2 border-l-[var(--console-brand)] '
                          : 'hover:bg-[var(--console-canvas)] '
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="p-1.5 bg-[var(--console-surface)]  border border-[var(--console-border-strong)]  rounded-[2px] shrink-0">
                          {cmd.icon}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-xs font-semibold ${
                                isSelected
                                  ? 'text-[var(--console-brand)] '
                                  : 'text-[var(--console-text)] '
                              }`}
                            >
                              {cmd.name}
                            </span>
                            <span className="text-[10px] font-mono px-1 py-0.2 bg-[var(--console-subtle)]  text-[var(--console-text-muted)]  rounded-[2px]">
                              {cmd.category}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--console-text-muted)]  mt-0.5">{cmd.desc}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {cmd.shortcut && (
                          <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-[var(--console-surface)]  border border-[var(--console-border-strong)]  text-[var(--console-text-muted)]  rounded-[2px]">
                            {cmd.shortcut}
                          </kbd>
                        )}
                        <CornerDownLeft
                          className={`w-3.5 h-3.5 ${
                            isSelected ? 'text-[var(--console-brand)] ' : 'text-transparent'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* 弹窗底部操作说明 */}
            <div className="px-4 py-2 border-t border-[var(--console-border)]  bg-[var(--console-canvas)]  flex items-center justify-between text-[11px] text-[var(--console-text-muted)] ">
              <div className="flex items-center gap-3">
                <span>上下方向键 ↑ ↓ 移动选择</span>
                <span>回车 ↵ 立即跳转或执行</span>
                <span>Esc 关闭弹窗</span>
              </div>
              <span className="font-mono">共 {filteredCommands.length} 条指令</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
