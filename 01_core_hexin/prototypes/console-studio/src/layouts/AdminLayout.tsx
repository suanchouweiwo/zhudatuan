import React, { useState } from 'react';
import {
  LayoutDashboard,
  BarChart3,
  Store,
  AppWindow,
  Package,
  Truck,
  ShoppingCart,
  Network,
  Radio,
  Ticket,
  CircleDollarSign,
  Users,
  ShieldCheck,
  FileCheck2,
  Headphones,
  Cpu,
  Palette,
  ChevronDown,
  Search,
  Bell,
  Sliders,
  ExternalLink,
  LogOut,
  Building2,
  Check,
  Menu,
  X,
  Sun,
  Moon,
} from 'lucide-react';
import { BrandLogo } from '../design-system/components/BrandLogo';
import { InstanceConfig } from '../types/instance';
import { AVAILABLE_INSTANCES } from '../config/instances';
import { Button } from '../design-system/components/Button';
import { CommandPalette } from '../design-system/components/CommandPalette';

export interface NavItem {
  id: string;
  name: string;
  icon: React.ReactNode;
  category: 'core' | 'commerce' | 'network' | 'capital' | 'governance' | 'standards';
  badge?: string;
}

export const NAV_ITEMS: NavItem[] = [
  // 经营核心
  { id: 'dashboard', name: '生意看板', icon: <LayoutDashboard className="w-4 h-4" />, category: 'core' },
  { id: 'analytics', name: '数据报表', icon: <BarChart3 className="w-4 h-4" />, category: 'core' },
  { id: 'merchant-services', name: '商家服务中心', icon: <Store className="w-4 h-4" />, category: 'core' },

  // 商品与交易
  { id: 'mall-apps', name: '商城与应用', icon: <AppWindow className="w-4 h-4" />, category: 'commerce' },
  { id: 'products', name: '商品管理', icon: <Package className="w-4 h-4" />, category: 'commerce', badge: 'SKU' },
  { id: 'supply-chain', name: '供应链', icon: <Truck className="w-4 h-4" />, category: 'commerce' },
  { id: 'orders', name: '订单与售后', icon: <ShoppingCart className="w-4 h-4" />, category: 'commerce' },

  // 分销与生态
  { id: 'distribution', name: '分布式平台与分销', icon: <Network className="w-4 h-4" />, category: 'network' },
  { id: 'channels', name: '渠道接入', icon: <Radio className="w-4 h-4" />, category: 'network' },
  { id: 'coupons', name: '卡券', icon: <Ticket className="w-4 h-4" />, category: 'network' },

  // 资金与用户
  { id: 'finance', name: '财务与对账', icon: <CircleDollarSign className="w-4 h-4" />, category: 'capital' },
  { id: 'members', name: '会员管理', icon: <Users className="w-4 h-4" />, category: 'capital' },
  { id: 'org-permissions', name: '组织与权限', icon: <ShieldCheck className="w-4 h-4" />, category: 'capital' },
  { id: 'qualifications', name: '资质设置', icon: <FileCheck2 className="w-4 h-4" />, category: 'capital' },

  // 服务与治理
  { id: 'customer-service', name: '客服', icon: <Headphones className="w-4 h-4" />, category: 'governance' },
  { id: 'engineering', name: '工程与架构', icon: <Cpu className="w-4 h-4" />, category: 'governance', badge: 'LK' },

  // 设计系统标准与展厅
  { id: 'design-manual', name: 'VI/UI手册与组件展厅', icon: <Palette className="w-4 h-4" />, category: 'standards', badge: '规范' },
];

const CATEGORY_LABELS = {
  core: '经营核心',
  commerce: '商品与交易',
  network: '分销与生态',
  capital: '资金与用户',
  governance: '服务与治理',
  standards: '设计系统标准',
};

interface AdminLayoutProps {
  currentModule: string;
  onNavigate: (moduleId: string) => void;
  instance: InstanceConfig;
  onInstanceChange: (inst: InstanceConfig) => void;
  currentScopeId: string;
  onScopeChange: (scopeId: string) => void;
  density: 'comfortable' | 'compact';
  onDensityChange: (d: 'comfortable' | 'compact') => void;
  theme?: 'light' | 'dark';
  onThemeToggle?: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  currentModule,
  onNavigate,
  instance,
  onInstanceChange,
  currentScopeId,
  onScopeChange,
  density,
  onDensityChange,
  theme = 'light',
  onThemeToggle,
  onLogout,
  children,
}) => {
  const [showInstanceMenu, setShowInstanceMenu] = useState(false);
  const [showScopeMenu, setShowScopeMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  // 移动端侧栏抽屉开关
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const activeNavItem = NAV_ITEMS.find((item) => item.id === currentModule) || NAV_ITEMS[0];
  const activeScope = instance.scopes.find((s) => s.id === currentScopeId) || instance.scopes[0];

  const groupedNav = (['core', 'commerce', 'network', 'capital', 'governance', 'standards'] as const).map(
    (cat) => ({
      category: cat,
      title: CATEGORY_LABELS[cat],
      items: NAV_ITEMS.filter((item) => item.category === cat),
    })
  );

  const renderNavLinks = (onItemClick?: () => void) => (
    <div className="p-3 flex flex-col gap-4">
      {groupedNav.map((group) => (
        <div key={group.category} className="flex flex-col gap-0.5">
          <div className="px-2 py-1 text-[11px] font-semibold text-[var(--console-text-muted)] tracking-wider uppercase">
            {group.title}
          </div>
          {group.items.map((item) => {
            const isActive = currentModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  if (onItemClick) onItemClick();
                }}
                className={`flex items-center justify-between px-2.5 py-1.5 text-xs font-medium rounded-[var(--console-radius)] transition-colors cursor-pointer text-left ${
                  isActive
                    ? 'bg-[var(--console-selected)]  text-[var(--console-brand)]  font-semibold border-l-3 border-l-[var(--console-brand)] '
                    : 'text-[var(--console-text-secondary)]  hover:text-[var(--console-text)]  hover:bg-[var(--console-canvas)] '
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`shrink-0 ${
                      isActive ? 'text-[var(--console-accent)] ' : 'text-[var(--console-text-muted)] '
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span className="truncate">{item.name}</span>
                </div>

                {item.badge && (
                  <span
                    className={`text-[10px] font-mono px-1 py-0.2 rounded-[var(--console-radius)] ${
                      isActive
                        ? 'bg-[var(--console-brand-fill)]  text-[var(--console-inverse)]'
                        : 'bg-[var(--console-subtle)]  text-[var(--console-text-muted)] '
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );

  return (
    <div
      className={`min-h-screen flex flex-col bg-[var(--console-canvas)]  text-[var(--console-text)]  ${
        theme === 'dark' ? 'dark' : ''
      }`}
      data-density={density}
      data-console-theme={theme}
      data-theme={theme}
    >
      {/* 顶部导航栏 (Strict 3-Zone Top Bar Contract - 响应式重排) */}
      <header className="h-13 bg-[var(--console-surface)]  border-b border-[var(--console-border-strong)]  px-3 sm:px-4 flex items-center justify-between z-30 sticky top-0 shadow-2xs">
        {/* Zone 1: Mobile Hamburger + Brand & Scope Anchor */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* 移动端 (max-width: 768px) 汉堡包菜单抽屉切换按钮 */}
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="md:hidden p-1.5 -ml-1 text-[var(--console-text-secondary)] hover:text-[var(--console-text)] hover:bg-[var(--console-subtle)] rounded-[var(--console-radius)] cursor-pointer shrink-0"
            title="展开系统导航菜单"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* 品牌标识槽位 */}
          <div className="cursor-pointer shrink-0" onClick={() => onNavigate('dashboard')}>
            <BrandLogo brandName={instance.brandName} tier={instance.tier} size="sm" inverse={theme === 'dark'} />
          </div>

          <div className="h-4 w-px bg-[var(--console-border)] hidden sm:block shrink-0" />

          {/* 业务范围下拉切换 (Scope Switcher) */}
          <div className="relative shrink-0">
            <button
              onClick={() => {
                setShowScopeMenu(!showScopeMenu);
                setShowInstanceMenu(false);
              }}
              className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 text-xs font-medium text-[var(--console-text)] bg-[var(--console-subtle)] hover:bg-[var(--console-border)] border border-[var(--console-border-strong)] rounded-[var(--console-radius)] cursor-pointer transition-colors"
              title="当前管辖业务范围"
            >
              <Building2 className="w-3.5 h-3.5 text-[var(--console-brand)] shrink-0" />
              <span className="truncate max-w-[80px] sm:max-w-[130px]">{activeScope.name}</span>
              <ChevronDown className="w-3 h-3 text-[var(--console-text-muted)] shrink-0" />
            </button>

            {showScopeMenu && (
              <div className="absolute left-0 mt-1 w-64 bg-[var(--console-surface)] border border-[var(--console-border-strong)] shadow-lg rounded-[var(--console-radius)] py-1 z-50">
                <div className="px-3 py-1.5 text-[11px] font-semibold text-[var(--console-text-muted)] border-b border-[var(--console-border)]">
                  选择当前管辖业务范围
                </div>
                {instance.scopes.map((scope) => (
                  <button
                    key={scope.id}
                    onClick={() => {
                      onScopeChange(scope.id);
                      setShowScopeMenu(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-xs text-left cursor-pointer transition-colors ${
                      scope.id === currentScopeId
                        ? 'bg-[var(--console-selected)] text-[var(--console-brand)] font-semibold'
                        : 'text-[var(--console-text)] hover:bg-[var(--console-canvas)]'
                    }`}
                  >
                    <span>{scope.name}</span>
                    {scope.id === currentScopeId && (
                      <Check className="w-3.5 h-3.5 text-[var(--console-accent)]" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 多实例切换 (用于展示 L0 / L1 后台复用特性) */}
          <div className="relative hidden xl:block shrink-0">
            <button
              onClick={() => {
                setShowInstanceMenu(!showInstanceMenu);
                setShowScopeMenu(false);
              }}
              className="flex items-center gap-1 px-2 py-0.5 text-[11px] text-[var(--console-text-secondary)] hover:text-[var(--console-text)] border border-dashed border-[var(--console-border-strong)] rounded-[var(--console-radius)] cursor-pointer"
              title="切换 LK 演示实例"
            >
              <span>实例: {instance.tier}</span>
              <ChevronDown className="w-3 h-3" />
            </button>

            {showInstanceMenu && (
              <div className="absolute left-0 mt-1 w-72 bg-[var(--console-surface)] border border-[var(--console-border-strong)] shadow-lg rounded-[var(--console-radius)] py-1 z-50">
                <div className="px-3 py-1.5 text-[11px] font-semibold text-[var(--console-text-muted)] border-b border-[var(--console-border)]">
                  LK 多实例配置切换演示
                </div>
                {AVAILABLE_INSTANCES.map((inst) => (
                  <button
                    key={inst.instanceId}
                    onClick={() => {
                      onInstanceChange(inst);
                      onScopeChange(inst.scopes[0].id);
                      setShowInstanceMenu(false);
                    }}
                    className={`w-full flex items-start gap-2 px-3 py-2 text-xs text-left cursor-pointer transition-colors ${
                      inst.instanceId === instance.instanceId
                        ? 'bg-[var(--console-selected)] text-[var(--console-brand)] font-semibold'
                        : 'text-[var(--console-text)] hover:bg-[var(--console-canvas)]'
                    }`}
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-1.5">
                        <span>{inst.brandName}</span>
                        <span className="text-[10px] px-1 py-0.2 font-mono bg-[var(--console-subtle)] text-[var(--console-text-secondary)] rounded-[var(--console-radius)]">
                          {inst.tier}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--console-text-muted)] font-normal mt-0.5">
                        {inst.brandTagline}
                      </p>
                    </div>
                    {inst.instanceId === instance.instanceId && (
                      <Check className="w-3.5 h-3.5 text-[var(--console-accent)] mt-1 shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Zone 2: Navigation & Quick Search & Density */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* 桌面端全局检索快捷输入框 */}
          <div className="relative hidden md:flex items-center">
            <Search className="w-3.5 h-3.5 text-[var(--console-text-muted)] absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              readOnly
              onClick={() => setShowCommandPalette(true)}
              placeholder="搜索订单、商品SKU或会员 (⌘K)"
              className="w-48 lg:w-56 h-7 pl-8 pr-2.5 text-xs bg-[var(--console-canvas)]  border border-[var(--console-border-strong)]  rounded-[var(--console-radius)] text-[var(--console-text-secondary)]  placeholder:text-[var(--console-text-muted)]  cursor-pointer hover:border-[var(--console-accent)] "
            />
          </div>

          {/* 移动端快捷指令轻量触发按钮 */}
          <button
            onClick={() => setShowCommandPalette(true)}
            className="md:hidden p-1.5 text-[var(--console-brand)]  bg-[var(--console-selected)]  hover:bg-[var(--console-hover)]  border border-[var(--console-accent-border)]  rounded-[var(--console-radius)] cursor-pointer"
            title="打开全局指令搜索 (Cmd+K)"
          >
            <Search className="w-4 h-4 text-[var(--console-accent)] " />
          </button>

          {/* 密度快捷切换 (小屏隐藏，保留大屏高频切换) */}
          <div className="hidden sm:flex items-center border border-[var(--console-border-strong)]  rounded-[var(--console-radius)] p-0.5 bg-[var(--console-canvas)] ">
            <button
              onClick={() => onDensityChange('comfortable')}
              className={`px-2 py-0.5 text-xs font-medium rounded-[var(--console-radius)] transition-colors cursor-pointer ${
                density === 'comfortable'
                  ? 'bg-[var(--console-surface)]  text-[var(--console-brand)]  shadow-xs'
                  : 'text-[var(--console-text-muted)]  hover:text-[var(--console-text)] '
              }`}
            >
              舒适
            </button>
            <button
              onClick={() => onDensityChange('compact')}
              className={`px-2 py-0.5 text-xs font-medium rounded-[var(--console-radius)] transition-colors cursor-pointer ${
                density === 'compact'
                  ? 'bg-[var(--console-surface)]  text-[var(--console-brand)]  shadow-xs'
                  : 'text-[var(--console-text-muted)]  hover:text-[var(--console-text)] '
              }`}
            >
              紧凑
            </button>
          </div>
        </div>

        {/* Zone 3: Operations & Profile */}
        <div className="flex items-center gap-1.5 sm:gap-3">
          {/* 日间 / 工业深色模式一键切换 */}
          {onThemeToggle && (
            <button
              type="button"
              onClick={onThemeToggle}
              className="p-1.5 text-[var(--console-text-muted)] hover:text-[var(--console-text)]   hover:bg-[var(--console-subtle)]  rounded-[var(--console-radius)] cursor-pointer transition-colors"
              title={theme === 'dark' ? '当前深色模式，点击切换为浅色模式' : '当前浅色模式，点击切换为深色模式'}
            >
              {theme === 'dark' ? (
                <Moon className="w-4 h-4 text-[var(--console-brand)]" />
              ) : (
                <Sun className="w-4 h-4 text-[var(--console-warning)]" />
              )}
            </button>
          )}

          {/* 通知图标 */}
          <button
            onClick={() => onNavigate('dashboard')}
            className="p-1.5 text-[var(--console-text-muted)] hover:text-[var(--console-text)]   hover:bg-[var(--console-subtle)]  rounded-[var(--console-radius)] relative cursor-pointer"
            title="待处理待办通知"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[var(--console-danger)]" />
          </button>

          {/* 用户信息与身份切换 */}
          <div className="relative">
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-1.5 sm:gap-2 pl-1 pr-1.5 sm:pr-2 py-1 rounded-[var(--console-radius)] hover:bg-[var(--console-subtle)] cursor-pointer transition-colors"
            >
              {/* 头像保持圆形 */}
              <div className="w-7 h-7 rounded-full bg-[var(--console-brand-fill)] text-[var(--console-inverse)] flex items-center justify-center text-xs font-semibold shadow-xs shrink-0">
                HY
              </div>
              <div className="hidden sm:flex flex-col text-left leading-none">
                <span className="text-xs font-semibold text-[var(--console-text)]">李后翼</span>
                <span className="text-[10px] text-[var(--console-text-muted)] mt-0.5">运营总监</span>
              </div>
              <ChevronDown className="w-3 h-3 text-[var(--console-text-muted)]" />
            </button>

            {showUserMenu && (
              <div className="absolute right-0 mt-1 w-56 bg-[var(--console-surface)] border border-[var(--console-border-strong)] shadow-lg rounded-[var(--console-radius)] py-1 z-50">
                <div className="px-3 py-2 border-b border-[var(--console-border)]">
                  <p className="text-xs font-semibold text-[var(--console-text)]">李后翼 (lihouyi7586)</p>
                  <p className="text-[11px] text-[var(--console-text-muted)]">账号中心: accounts.zhudatuan.com</p>
                </div>

                <div className="py-1">
                  <button
                    onClick={() => {
                      onNavigate('org-permissions');
                      setShowUserMenu(false);
                    }}
                    className="w-full px-3 py-1.5 text-xs text-left text-[var(--console-text-secondary)] hover:bg-[var(--console-canvas)] flex items-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--console-text-muted)]" />
                    <span>查看身份与权限细则</span>
                  </button>
                  <button
                    onClick={() => {
                      onNavigate('design-manual');
                      setShowUserMenu(false);
                    }}
                    className="w-full px-3 py-1.5 text-xs text-left text-[var(--console-text-secondary)] hover:bg-[var(--console-canvas)] flex items-center gap-2 cursor-pointer"
                  >
                    <Palette className="w-3.5 h-3.5 text-[var(--console-accent)]" />
                    <span>VI/UI 设计手册与规范</span>
                  </button>
                </div>

                <div className="border-t border-[var(--console-border)] pt-1">
                  <button
                    onClick={() => {
                      setShowUserMenu(false);
                      onLogout();
                    }}
                    className="w-full px-3 py-1.5 text-xs text-left text-[var(--console-danger)] hover:bg-[var(--console-danger-bg)] flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>退出当前控制台</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* 主工作区结构 */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* 桌面端常驻左侧侧边栏 (min-width: 768px 显示，宽度 232px) */}
        <aside className="w-58 bg-[var(--console-surface)] border-r border-[var(--console-border-strong)] hidden md:flex flex-col shrink-0 overflow-y-auto select-none">
          {renderNavLinks()}

          {/* 侧栏底部实例拓扑指示 */}
          <div className="mt-auto p-3 border-t border-[var(--console-border)] bg-[var(--console-canvas)] text-[11px] text-[var(--console-text-muted)]">
            <div className="flex items-center justify-between mb-1">
              <span className="font-semibold text-[var(--console-text-secondary)]">{instance.brandName}</span>
              <span className="font-mono text-[10px] text-[var(--console-brand)] bg-[var(--console-selected)] px-1 rounded-[var(--console-radius)]">
                {instance.tier}
              </span>
            </div>
            <p className="truncate text-[var(--console-text-muted)] font-mono text-[10px]">{instance.version}</p>
          </div>
        </aside>

        {/* 移动端 (max-width: 768px) 侧滑抽屉导航 (Off-Canvas Drawer) */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            {/* 遮罩 */}
            <div
              className="fixed inset-0 bg-[var(--console-scrim)] backdrop-blur-xs transition-opacity duration-150"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
            {/* 抽屉主体 */}
            <div className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-[var(--console-surface)] shadow-2xl flex flex-col z-10 border-r border-[var(--console-border-strong)] overflow-y-auto">
              {/* 抽屉顶栏 */}
              <div className="p-3 border-b border-[var(--console-border)] flex items-center justify-between bg-[var(--console-canvas)]">
                <BrandLogo brandName={instance.brandName} tier={instance.tier} size="sm" inverse={theme === 'dark'} />
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="p-1 text-[var(--console-text-muted)] hover:text-[var(--console-text)] rounded-[var(--console-radius)] cursor-pointer"
                  title="关闭菜单"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* 导航列表 */}
              <div className="flex-1 overflow-y-auto">
                {renderNavLinks(() => setMobileNavOpen(false))}
              </div>

              {/* 抽屉底部实例信息 */}
              <div className="p-3 border-t border-[var(--console-border)] bg-[var(--console-canvas)] text-[11px] text-[var(--console-text-muted)]">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-[var(--console-text-secondary)]">{instance.brandName}</span>
                  <span className="font-mono text-[10px] text-[var(--console-brand)] bg-[var(--console-selected)] px-1 rounded-[var(--console-radius)]">
                    {instance.tier} 移动工作台
                  </span>
                </div>
                <p className="truncate text-[var(--console-text-muted)] font-mono text-[10px]">{instance.domains.console}</p>
              </div>
            </div>
          </div>
        )}

        {/* 右侧主视口内容区 (自适应充满，避免小屏被侧边栏挤压) */}
        <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
          {/* 面包屑与页面标题头 - 移动端自适应折行与省略保护 */}
          <div className="bg-[var(--console-surface)]  border-b border-[var(--console-border-strong)]  px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs text-[var(--console-text-muted)]  mb-0.5 truncate">
                <span className="shrink-0">{instance.brandName}</span>
                <span className="shrink-0">/</span>
                <span className="shrink-0">{CATEGORY_LABELS[activeNavItem.category]}</span>
                <span className="shrink-0">/</span>
                <span className="text-[var(--console-text)]  font-semibold truncate">{activeNavItem.name}</span>
              </div>
              <h1 className="text-base font-bold text-[var(--console-text)]  tracking-tight">
                {activeNavItem.name}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="text-right hidden sm:block">
                <span className="text-[11px] text-[var(--console-text-muted)]  block">当前管辖范围</span>
                <span className="text-xs font-semibold text-[var(--console-brand)]  font-mono">
                  {activeScope.name}
                </span>
              </div>
            </div>
          </div>

          {/* 页面主视图容器 - 移动端合理内边距 (p-3 sm:p-4 lg:p-6) */}
          <div className="p-3 sm:p-4 lg:p-6 flex-1 min-w-0">{children}</div>
        </main>
      </div>

      {/* 全局快捷指令组件 */}
      <CommandPalette
        isOpen={showCommandPalette}
        onClose={() => setShowCommandPalette(false)}
        onNavigate={onNavigate}
        onDensityToggle={() => onDensityChange(density === 'comfortable' ? 'compact' : 'comfortable')}
        theme={theme}
        onThemeToggle={onThemeToggle}
      />
    </div>
  );
};
