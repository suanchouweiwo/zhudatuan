/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { ToastProvider, useToast } from './design-system/components/Toast';
import { AdminLayout } from './layouts/AdminLayout';
import { ZHUTATUAN_L0_CONFIG } from './config/instances';
import { InstanceConfig } from './types/instance';

// 页面组件导入
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { MembersPage } from './pages/MembersPage';
import { ProductsPage } from './pages/ProductsPage';
import { OrdersPage } from './pages/OrdersPage';
import { FinancePage } from './pages/FinancePage';
import { DistributionPage } from './pages/DistributionPage';
import {
  AnalyticsView,
  MerchantServicesView,
  MallAppsView,
  SupplyChainView,
  ChannelsView,
  CouponsView,
  OrgPermissionsView,
  QualificationsView,
  CustomerServiceView,
  EngineeringView,
} from './pages/OtherModules';
import { DesignManualPage } from './pages/DesignManualPage';

function AppContent() {
  const { info, success } = useToast();
  // 实例配置：默认加载主打团 L0 旗舰实例
  const [instance, setInstance] = useState<InstanceConfig>(ZHUTATUAN_L0_CONFIG);
  // 当前管辖业务范围
  const [currentScopeId, setCurrentScopeId] = useState<string>(
    ZHUTATUAN_L0_CONFIG.scopes[0].id
  );
  // 界面密度控制：舒适 vs 紧凑
  const [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable');
  // 主题模式控制：日间 (light) vs 工业深色 (dark)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('zhudatuan_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
  });
  // 当前活动工作区模块
  const [currentModule, setCurrentModule] = useState<string>('dashboard');
  // 管理员认证态 (默认已登入，便于直接查验后台原型与设计系统)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);

  // 同步暗黑主题至 HTML 根节点与 LocalStorage
  useEffect(() => {
    localStorage.setItem('zhudatuan_theme', theme);
    document.documentElement.dataset.consoleTheme = theme;
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.setAttribute('data-theme', 'light');
    }
  }, [theme]);

  const handleThemeToggle = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    info(
      nextTheme === 'dark' ? '已切换为深色模式' : '已切换为浅色模式',
      '页面、表格与浮层使用统一主题参数'
    );
  };

  const handleInstanceChange = (nextInst: InstanceConfig) => {
    setInstance(nextInst);
    info(
      `已动态切换至实例 [${nextInst.brandName}]`,
      `层级: ${nextInst.tier} · 域名: ${nextInst.domains.console}`
    );
  };

  const handleScopeChange = (nextScopeId: string) => {
    setCurrentScopeId(nextScopeId);
    const scope = instance.scopes.find((s) => s.id === nextScopeId);
    if (scope) {
      success(`业务范围已切换`, `当前管辖: ${scope.name} (${scope.code})`);
    }
  };

  const handleLoginSuccess = (user: { name: string; role: string }) => {
    setIsAuthenticated(true);
    setCurrentModule('dashboard');
    success(`欢迎回来，${user.name}`, `以【${user.role}】身份进入主打团运营后台`);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    info('已安全退出管理后台', '返回 accounts.zhudatuan.com 认证中心');
  };

  if (!isAuthenticated) {
    return <AuthPage instance={instance} onLoginSuccess={handleLoginSuccess} />;
  }

  // 渲染对应的业务视图模块
  const renderCurrentModule = () => {
    switch (currentModule) {
      case 'dashboard':
        return (
          <DashboardPage
            instance={instance}
            onNavigate={setCurrentModule}
            onDensityToggle={() =>
              setDensity(density === 'comfortable' ? 'compact' : 'comfortable')
            }
            theme={theme}
            onThemeToggle={handleThemeToggle}
          />
        );
      case 'analytics':
        return <AnalyticsView />;
      case 'merchant-services':
        return <MerchantServicesView />;
      case 'mall-apps':
        return <MallAppsView />;
      case 'products':
        return <ProductsPage density={density} />;
      case 'supply-chain':
        return <SupplyChainView />;
      case 'orders':
        return <OrdersPage density={density} />;
      case 'distribution':
        return <DistributionPage instance={instance} />;
      case 'channels':
        return <ChannelsView />;
      case 'coupons':
        return <CouponsView />;
      case 'finance':
        return <FinancePage density={density} />;
      case 'members':
        return <MembersPage density={density} />;
      case 'org-permissions':
        return <OrgPermissionsView />;
      case 'qualifications':
        return <QualificationsView />;
      case 'customer-service':
        return <CustomerServiceView />;
      case 'engineering':
        return <EngineeringView instance={instance} />;
      case 'design-manual':
        return (
          <DesignManualPage
            instance={instance}
            density={density}
            onDensityChange={setDensity}
            theme={theme}
          />
        );
      default:
        return (
          <DashboardPage
            instance={instance}
            onNavigate={setCurrentModule}
            theme={theme}
            onThemeToggle={handleThemeToggle}
          />
        );
    }
  };

  return (
    <AdminLayout
      currentModule={currentModule}
      onNavigate={setCurrentModule}
      instance={instance}
      onInstanceChange={handleInstanceChange}
      currentScopeId={currentScopeId}
      onScopeChange={handleScopeChange}
      density={density}
      onDensityChange={setDensity}
      theme={theme}
      onThemeToggle={handleThemeToggle}
      onLogout={handleLogout}
    >
      {renderCurrentModule()}
    </AdminLayout>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  );
}
