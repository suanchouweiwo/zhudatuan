import React, { useState } from 'react';
import {
  Palette,
  Layers,
  Code2,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  Info,
  Shield,
  FileSpreadsheet,
  Maximize2,
  Check,
  Eye,
  Moon,
  Sun,
} from 'lucide-react';
import { defaultTokens, BLUE_SEMANTIC_GUIDE } from '../design-system/tokens';
import { BrandLogo } from '../design-system/components/BrandLogo';
import { Button } from '../design-system/components/Button';
import { Input } from '../design-system/components/Input';
import { Select } from '../design-system/components/Select';
import { Checkbox } from '../design-system/components/Checkbox';
import { RadioGroup } from '../design-system/components/Radio';
import { StatusBadge } from '../design-system/components/StatusBadge';
import { Tabs } from '../design-system/components/Tabs';
import { MetricCard } from '../design-system/components/MetricCard';
import { Modal } from '../design-system/components/Modal';
import { Drawer } from '../design-system/components/Drawer';
import { useToast } from '../design-system/components/Toast';
import { InstanceConfig } from '../types/instance';

export const DesignManualPage: React.FC<{
  instance: InstanceConfig;
  density: 'comfortable' | 'compact';
  theme?: 'light' | 'dark';
  onDensityChange: (d: 'comfortable' | 'compact') => void;
}> = ({ instance, density, theme = 'light', onDensityChange }) => {
  const { success, warning, error, info } = useToast();
  const [activeTab, setActiveTab] = useState<'tokens' | 'components' | 'states' | 'migration' | 'boundary'>('tokens');

  // 组件交互测试状态
  const [btnLoading, setBtnLoading] = useState(false);
  const [inputValue, setInputValue] = useState('主打团高品质运营');
  const [inputError, setInputError] = useState('');
  const [selectVal, setSelectVal] = useState('opt1');
  const [chkVal, setChkVal] = useState(true);
  const [radioVal, setRadioVal] = useState('r1');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  return (
    <div className="space-y-6">
      {/* 顶部主横幅：设计系统核心宣言 */}
      <div className="enterprise-card p-6 bg-[var(--console-surface)] border-l-4 border-l-[var(--console-brand)] flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-mono font-bold bg-[var(--console-selected)] text-[var(--console-brand)] px-2 py-0.5 rounded-[var(--console-radius)] border border-[var(--console-accent-border)]">
              主打团 DESIGN SYSTEM v2.0
            </span>
            <span className="text-xs text-[var(--console-text-muted)]">· 继承自 LK 业务核心 L0 实例</span>
          </div>
          <h2 className="text-lg font-bold text-[var(--console-text)] tracking-tight">
            主打团运营管理后台 · VI/UI 统一设计系统与组件展厅
          </h2>
          <p className="text-xs text-[var(--console-text-muted)] mt-1 max-w-3xl leading-relaxed">
            融合 Medusa UI 的克制色彩与直角美学、Vendure 的清晰工作区架构及 ERPNext 任务驱动信息流。
            全面规范字体、直角几何、双色蓝色语义、4/8px 间距体系与双密度标准，杜绝业务模块样式分叉。
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right text-xs">
            <span className="text-[var(--console-text-muted)] block">当前视图密度</span>
            <span className="font-bold text-[var(--console-brand)] font-mono">
              {density === 'comfortable' ? '舒适密度' : '紧凑密度'}
            </span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onDensityChange(density === 'comfortable' ? 'compact' : 'comfortable')}
          >
            切换密度为{density === 'comfortable' ? '紧凑' : '舒适'}
          </Button>
        </div>
      </div>

      {/* 规范主页签切换 */}
      <Tabs
        items={[
          { id: 'tokens', label: '1. VI规范与参数系统 (Tokens & Colors)' },
          { id: 'components', label: '2. 组件库全集 (Components Showcase)' },
          { id: 'states', label: '3. 8大交互状态规范 (Component States)' },
          { id: 'migration', label: '4. 旧界面向新体系迁移对照表 (Migration)' },
          { id: 'boundary', label: '5. 数据与接口交付边界说明 (Handoff)' },
        ]}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as any)}
      />

      {/* TAB 1: VI规范与参数系统 */}
      {activeTab === 'tokens' && (
        <div className="space-y-6">
          {/* 1. 品牌资产与 M 图形规范 */}
          <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
            <div className="border-b border-[var(--console-border)] pb-3">
              <h3 className="text-sm font-bold text-[var(--console-text)] flex items-center gap-2">
                <Palette className="w-4 h-4 text-[var(--console-brand)]" />
                <span>品牌识别资产与 M 几何标志规范</span>
              </h3>
              <p className="text-xs text-[var(--console-text-muted)] mt-0.5">
                使用 LK 现有 M 图形资产，保留几何比例；主题切换使用正式彩色与反白版本。
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div className="p-4 bg-[var(--console-canvas)] border border-[var(--console-border-strong)] rounded-[var(--console-radius)] space-y-3">
                <span className="text-xs font-semibold text-[var(--console-text-secondary)] block">
                  官方 M 图形资产与界面色样
                </span>
                <div className="flex items-center gap-6 p-4 bg-[var(--console-surface)] border border-[var(--console-border)] rounded-[var(--console-radius)]">
                  <BrandLogo size="lg" showAssetLabel inverse={theme === 'dark'} />
                  <div className="space-y-1 text-xs">
                    <p className="font-bold text-[var(--console-text)]">{instance.brandName}</p>
                    <p className="text-[var(--console-text-muted)] text-[11px]">域名: {instance.domains.console}</p>
                    <p className="text-[var(--console-text-muted)] text-[11px]">认证: {instance.domains.accounts}</p>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center text-xs font-mono">
                  <div className="p-2 rounded-[var(--console-radius)] bg-[#143A8F] text-white">
                    <span className="block font-bold">#143A8F</span>
                    <span className="text-[10px] opacity-80">品牌蓝色样</span>
                  </div>
                  <div className="p-2 rounded-[var(--console-radius)] bg-[#1F5EFF] text-white">
                    <span className="block font-bold">#1F5EFF</span>
                    <span className="text-[10px] opacity-80">交互蓝色样</span>
                  </div>
                  <div className="p-2 rounded-[var(--console-radius)] bg-[#06B6D4] text-white">
                    <span className="block font-bold">#06B6D4</span>
                    <span className="text-[10px] opacity-80">青色样板</span>
                  </div>
                  <div className="p-2 rounded-[var(--console-radius)] bg-[#F59E0B] text-white">
                    <span className="block font-bold">#F59E0B</span>
                    <span className="text-[10px] opacity-80">琥珀色样</span>
                  </div>
                </div>
              </div>

              <div className="space-y-3 text-xs text-[var(--console-text-secondary)]">
                <div className="p-3 border-l-3 border-l-[var(--console-brand)] bg-[var(--console-selected)]/50">
                  <span className="font-bold text-[var(--console-brand)]">品牌名称绝对统一：</span>
                  <p className="mt-0.5 text-[var(--console-text-secondary)]">
                    所有面向管理用户与业务人员的界面统一显示为<strong>「主打团」</strong>，
                    根网站为 www.zhudatuan.com，后台为 console.zhudatuan.com，登录统一为 accounts.zhudatuan.com。
                  </p>
                </div>
                <div className="p-3 border-l-3 border-l-[var(--console-success)] bg-[var(--console-success-bg)]/50">
                  <span className="font-bold text-[var(--console-success-text)]">几何直角传承：</span>
                  <p className="mt-0.5 text-[var(--console-text-secondary)]">
                    系统容器、卡片、表格、表单输入框、按钮一律以<strong>直角/微圆角 (2px)</strong> 为基准。
                    圆形仅用于头像、单选框及状态原点，杜绝大圆角胶囊药丸 (Zero-Pill)。
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 2. 蓝色双色语义判定表 */}
          <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
            <div className="border-b border-[var(--console-border)] pb-3">
              <h3 className="text-sm font-bold text-[var(--console-text)] flex items-center gap-2">
                <Shield className="w-4 h-4 text-[var(--console-accent)]" />
                <span>主打团「双蓝」色彩语义判定矩阵 (杜绝页面混用)</span>
              </h3>
              <p className="text-xs text-[var(--console-text-muted)] mt-0.5">
                彻底厘清品牌深蓝 (#143A8F) 与交互强调蓝 (#1F5EFF) 的职责边界
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {BLUE_SEMANTIC_GUIDE.map((guide) => (
                <div
                  key={guide.role}
                  className="p-4 border border-[var(--console-border-strong)] rounded-[var(--console-radius)] bg-[var(--console-canvas)] flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span
                        className="w-4 h-4 rounded-[var(--console-radius)]"
                        style={{
                          backgroundColor:
                            guide.role === '品牌蓝' ? defaultTokens.brand.colors.deepBlue : defaultTokens.brand.colors.accentBlue,
                        }}
                      />
                      <h4 className="text-xs font-bold text-[var(--console-text)]">{guide.role}</h4>
                      <span className="text-[10px] text-[var(--console-text-muted)] font-mono">{guide.category}</span>
                    </div>

                    <div className="space-y-1.5 text-xs text-[var(--console-text-secondary)] mt-3">
                      <span className="font-semibold text-[var(--console-brand)] block">允许的标准场景：</span>
                      <ul className="list-disc pl-4 space-y-1 text-[var(--console-text-secondary)]">
                        {guide.scenarios.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[var(--console-border)] text-xs text-[var(--console-danger)] font-medium">
                    {guide.description}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. 字体与排版 / 间距与网格 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-3">
              <h4 className="text-sm font-bold text-[var(--console-text)]">字体与数字排版规范</h4>
              <p className="text-xs text-[var(--console-text-muted)]">
                中文优先 Noto Sans SC，西文及数字优先 Inter，数据与金额强制 JetBrains Mono 等宽对齐。
              </p>
              <div className="space-y-2 text-xs font-mono">
                <div className="p-2.5 bg-[var(--console-canvas)] border border-[var(--console-border-strong)] rounded-[var(--console-radius)] flex justify-between">
                  <span className="font-sans">大标题 (Page Title)</span>
                  <span className="font-bold">22px / 28px</span>
                </div>
                <div className="p-2.5 bg-[var(--console-canvas)] border border-[var(--console-border-strong)] rounded-[var(--console-radius)] flex justify-between">
                  <span className="font-sans">卡片标题 (Subhead)</span>
                  <span className="font-bold">14px~16px / 20px</span>
                </div>
                <div className="p-2.5 bg-[var(--console-canvas)] border border-[var(--console-border-strong)] rounded-[var(--console-radius)] flex justify-between">
                  <span className="font-sans">表格正文 (Body)</span>
                  <span className="font-bold">13px~14px / 18px</span>
                </div>
                <div className="p-2.5 bg-[var(--console-canvas)] border border-[var(--console-border-strong)] rounded-[var(--console-radius)] flex justify-between">
                  <span className="font-sans">辅助注释 (Caption)</span>
                  <span className="font-bold">12px (中文不得低于12px)</span>
                </div>
                <div className="p-2.5 bg-[var(--console-selected)] border border-[var(--console-accent-border)] rounded-[var(--console-radius)] flex justify-between text-[var(--console-brand)]">
                  <span className="font-sans font-bold">金额排版 (Tabular Nums)</span>
                  <span className="tabular-nums font-bold">￥128,450.00 (无抖动)</span>
                </div>
              </div>
            </div>

            <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-3">
              <h4 className="text-sm font-bold text-[var(--console-text)]">4px / 8px 间距与直角几何</h4>
              <p className="text-xs text-[var(--console-text-muted)]">
                严格按 4px 模数递增。边框统一 1px 细线，不使用大面积弥散阴影。
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="p-2 bg-[var(--console-canvas)] border border-[var(--console-border-strong)] rounded-[var(--console-radius)]">
                  <span>4px (xs): 图标内衬微距</span>
                </div>
                <div className="p-2 bg-[var(--console-canvas)] border border-[var(--console-border-strong)] rounded-[var(--console-radius)]">
                  <span>8px (sm): 控件元素间隙</span>
                </div>
                <div className="p-2 bg-[var(--console-canvas)] border border-[var(--console-border-strong)] rounded-[var(--console-radius)]">
                  <span>12px (md): 表格单元格内边距</span>
                </div>
                <div className="p-2 bg-[var(--console-canvas)] border border-[var(--console-border-strong)] rounded-[var(--console-radius)]">
                  <span>16px (lg): 卡片默认外边距</span>
                </div>
                <div className="p-2 bg-[var(--console-canvas)] border border-[var(--console-border-strong)] rounded-[var(--console-radius)]">
                  <span>24px (xl): 模块大区块分区</span>
                </div>
                <div className="p-2 bg-[var(--console-canvas)] border border-[var(--console-border-strong)] rounded-[var(--console-radius)]">
                  <span>直角: rounded-[var(--console-radius)] 细直角</span>
                </div>
              </div>
            </div>

            {/* 4. 工业级深色模式 (Enterprise Dark Mode) 标定体系 */}
            <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4 col-span-full">
              <div className="border-b border-[var(--console-border)] pb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-[var(--console-text)] flex items-center gap-2">
                    <Moon className="w-4 h-4 text-[var(--console-accent)]" />
                    <span>浅色与深色主题 · 共用语义参数</span>
                  </h4>
                  <p className="text-xs text-[var(--console-text-muted)] mt-0.5">
                    拒绝均质死黑粗暴反色，采用四级深空冷蓝层级表面 (Elevation Hierarchy)，保障金融与长时间运营下的视觉舒适度。
                  </p>
                </div>
                <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[var(--console-selected)]  border border-[var(--console-accent-border)]  rounded-[var(--console-radius)] text-xs font-semibold text-[var(--console-brand)] ">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--console-warning)]" />
                  <span>LK 统一视觉标准</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="p-3.5 bg-[#0A0E17] text-white border border-[#19243A] rounded-[var(--console-radius)]">
                  <span className="font-mono text-[10px] text-[#64748B] block">Level 0: 视口最深底色 (Canvas)</span>
                  <strong className="text-sm font-mono text-[#F1F5F9] block mt-1">#0A0E17</strong>
                  <span className="text-[11px] text-[#94A3B8] mt-1 block">深空冷黑底色，作为全站最深背景沉底</span>
                </div>
                <div className="p-3.5 bg-[#111827] text-white border border-[#22304D] rounded-[var(--console-radius)]">
                  <span className="font-mono text-[10px] text-[#64748B] block">Level 1: 业务卡片表面 (Surface)</span>
                  <strong className="text-sm font-mono text-[#F1F5F9] block mt-1">#111827</strong>
                  <span className="text-[11px] text-[#94A3B8] mt-1 block">enterprise-card 主表面，微亮于视口底色</span>
                </div>
                <div className="p-3.5 bg-[#162035] text-white border border-[#263554] rounded-[var(--console-radius)]">
                  <span className="font-mono text-[10px] text-[#64748B] block">Level 2: 表头与浮层 (Elevated)</span>
                  <strong className="text-sm font-mono text-[#F1F5F9] block mt-1">#162035</strong>
                  <span className="text-[11px] text-[#94A3B8] mt-1 block">表格首行、弹窗抽屉与浮层操作栏</span>
                </div>
                <div className="p-3.5 bg-[#1E2D4A] text-white border border-[#3B82F6]/40 rounded-[var(--console-radius)]">
                  <span className="font-mono text-[10px] text-[#64748B] block">Level 3: 选中态与高亮 (Accent Subtle)</span>
                  <strong className="text-sm font-mono text-[#60A5FA] block mt-1">#1E2D4A</strong>
                  <span className="text-[11px] text-[#94A3B8] mt-1 block">侧栏选中行、高频操作微透发光背景</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 组件库全集展示 */}
      {activeTab === 'components' && (
        <div className="space-y-6">
          {/* 按钮体系 */}
          <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
            <h4 className="text-sm font-bold text-[var(--console-text)] border-b border-[var(--console-border)] pb-2">
              1. 按钮组件 (Button System)
            </h4>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary">主按钮 (Primary CTA)</Button>
              <Button variant="secondary">次级按钮 (Secondary)</Button>
              <Button variant="outline">描边按钮 (Outline)</Button>
              <Button variant="ghost">幽灵按钮 (Ghost)</Button>
              <Button variant="danger">危险按钮 (Danger)</Button>
              <Button
                variant="primary"
                isLoading={btnLoading}
                onClick={() => {
                  setBtnLoading(true);
                  setTimeout(() => setBtnLoading(false), 1200);
                }}
              >
                {btnLoading ? '加载中...' : '点击触发加载态'}
              </Button>
              <Button variant="primary" disabled>
                禁用态 (Disabled)
              </Button>
            </div>
          </div>

          {/* 表单输入与选择 */}
          <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
            <h4 className="text-sm font-bold text-[var(--console-text)] border-b border-[var(--console-border)] pb-2">
              2. 表单与录入控件 (Form & Inputs)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Input
                label="标准输入框"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                helperText="支持错误、前缀图标及清除"
              />
              <Input
                label="校验报错输入框"
                value="不合规的手机号格式"
                error="请输入11位中国大陆有效手机号码"
              />
              <Select
                label="标准选择器 (Select)"
                value={selectVal}
                onChange={setSelectVal}
                options={[
                  { value: 'opt1', label: '华东主商城 (默认推荐)' },
                  { value: 'opt2', label: '大湾区供应链节点' },
                  { value: 'opt3', label: '全国社区团购分销群' },
                ]}
              />
            </div>

            <div className="flex flex-wrap items-center gap-8 pt-3 border-t border-[var(--console-border)]">
              <div className="flex items-center gap-4">
                <span className="text-xs font-medium text-[var(--console-text-secondary)]">复选框 (微直角):</span>
                <Checkbox
                  checked={chkVal}
                  onChange={setChkVal}
                  label="我已仔细阅读并同意《主打团分销服务协议》"
                />
              </div>

              <div className="flex items-center gap-4">
                <span className="text-xs font-medium text-[var(--console-text-secondary)]">单选框 (保留圆形语义):</span>
                <RadioGroup
                  value={radioVal}
                  onChange={setRadioVal}
                  options={[
                    { value: 'r1', label: '现货即发' },
                    { value: 'r2', label: '预售排单' },
                  ]}
                />
              </div>
            </div>
          </div>

          {/* 状态徽标与标签 (Zero-Pill) */}
          <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
            <h4 className="text-sm font-bold text-[var(--console-text)] border-b border-[var(--console-border)] pb-2">
              3. 状态标签 (StatusBadges - Zero-Pill Strict)
            </h4>
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge variant="success" label="已支付 / 履约正常" />
              <StatusBadge variant="warning" label="待发货 / 缺货警戒" />
              <StatusBadge variant="error" label="售后处理中 / 存在差异" />
              <StatusBadge variant="info" label="正在分拣 / 资质复核" />
              <StatusBadge variant="brand" label="L0 核心旗舰实例" />
              <StatusBadge variant="neutral" label="已关闭 / 已归档" />
            </div>
          </div>

          {/* 模态弹窗与侧滑抽屉 */}
          <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
            <h4 className="text-sm font-bold text-[var(--console-text)] border-b border-[var(--console-border)] pb-2">
              4. 浮层交互 (Modal & Drawer)
            </h4>
            <div className="flex items-center gap-3">
              <Button size="sm" variant="secondary" onClick={() => setIsModalOpen(true)}>
                测试直角模态弹窗 (Modal)
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setIsDrawerOpen(true)}>
                测试侧滑详情抽屉 (Drawer)
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => success('通知示例', '通知组件已展示')}
              >
                测试顶部通知 (Toast)
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: 8大交互状态规范 */}
      {activeTab === 'states' && (
        <div className="space-y-6">
          <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
            <div className="border-b border-[var(--console-border)] pb-3">
              <h4 className="text-sm font-bold text-[var(--console-text)]">控件全生命周期 8 大状态覆盖规范</h4>
              <p className="text-xs text-[var(--console-text-muted)]">
                默认 (Default)、悬停 (Hover)、按下 (Active)、焦点 (Focus)、选中 (Selected)、加载 (Loading)、禁用 (Disabled)、错误 (Error)
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="p-3 border border-[var(--console-border-strong)] rounded-[var(--console-radius)] bg-[var(--console-surface)]">
                <span className="text-[var(--console-text-muted)] block mb-2 font-mono">1. 默认 (Default)</span>
                <Button variant="secondary" size="sm" className="w-full">
                  默认状态
                </Button>
              </div>

              <div className="p-3 border border-[var(--console-border-strong)] rounded-[var(--console-radius)] bg-[var(--console-surface)]">
                <span className="text-[var(--console-text-muted)] block mb-2 font-mono">2. 悬停 (Hover)</span>
                <Button variant="secondary" size="sm" className="w-full bg-[var(--console-canvas)] border-[var(--console-text-muted)]">
                  模拟悬停
                </Button>
              </div>

              <div className="p-3 border border-[var(--console-border-strong)] rounded-[var(--console-radius)] bg-[var(--console-surface)]">
                <span className="text-[var(--console-text-muted)] block mb-2 font-mono">3. 按下 (Active)</span>
                <Button variant="primary" size="sm" className="w-full bg-[var(--console-accent-pressed)]">
                  按下反馈
                </Button>
              </div>

              <div className="p-3 border border-[var(--console-border-strong)] rounded-[var(--console-radius)] bg-[var(--console-surface)]">
                <span className="text-[var(--console-text-muted)] block mb-2 font-mono">4. 焦点 (Focus)</span>
                <input
                  type="text"
                  readOnly
                  value="获得焦点"
                  className="w-full h-7 px-2 text-xs border border-[var(--console-accent)] ring-1 ring-[var(--console-accent)] rounded-[var(--console-radius)] outline-none"
                />
              </div>

              <div className="p-3 border border-[var(--console-border-strong)] rounded-[var(--console-radius)] bg-[var(--console-surface)]">
                <span className="text-[var(--console-text-muted)] block mb-2 font-mono">5. 选中 (Selected)</span>
                <div className="p-1.5 bg-[var(--console-selected)] border border-[var(--console-accent-border)] text-[var(--console-brand)] font-semibold text-center rounded-[var(--console-radius)]">
                  选中行高亮
                </div>
              </div>

              <div className="p-3 border border-[var(--console-border-strong)] rounded-[var(--console-radius)] bg-[var(--console-surface)]">
                <span className="text-[var(--console-text-muted)] block mb-2 font-mono">6. 加载 (Loading)</span>
                <Button variant="secondary" size="sm" isLoading className="w-full">
                  载入中
                </Button>
              </div>

              <div className="p-3 border border-[var(--console-border-strong)] rounded-[var(--console-radius)] bg-[var(--console-surface)]">
                <span className="text-[var(--console-text-muted)] block mb-2 font-mono">7. 禁用 (Disabled)</span>
                <Button variant="secondary" size="sm" disabled className="w-full">
                  不可操作
                </Button>
              </div>

              <div className="p-3 border border-[var(--console-border-strong)] rounded-[var(--console-radius)] bg-[var(--console-surface)]">
                <span className="text-[var(--console-text-muted)] block mb-2 font-mono">8. 错误 (Error)</span>
                <div className="p-1.5 bg-[var(--console-danger-bg)] border border-[var(--console-danger-border)] text-[var(--console-danger)] font-semibold text-center rounded-[var(--console-radius)]">
                  字段校验未通过
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: 迁移对应表 */}
      {activeTab === 'migration' && (
        <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
          <div className="border-b border-[var(--console-border)] pb-3">
            <h4 className="text-sm font-bold text-[var(--console-text)]">旧界面向新体系迁移对照表</h4>
            <p className="text-xs text-[var(--console-text-muted)]">
              针对历史残留样式、分叉组件和旧品牌词汇的标准化替换清单
            </p>
          </div>

          <div className="border border-[var(--console-border-strong)] rounded-[var(--console-radius)] overflow-hidden text-xs">
            <table className="w-full text-left">
              <thead className="bg-[var(--console-canvas)] border-b border-[var(--console-border-strong)] text-[var(--console-text-secondary)]">
                <tr>
                  <th className="p-3">维度类别</th>
                  <th className="p-3 text-[var(--console-danger)]">旧版问题与分叉样式 (Old Divergence)</th>
                  <th className="p-3 text-[var(--console-success-text)]">主打团统一新标准 (Unified Standard)</th>
                  <th className="p-3">迁回代码包对应关系</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--console-border)] bg-[var(--console-surface)]">
                <tr>
                  <td className="p-3 font-semibold text-[var(--console-text)]">品牌与域名</td>
                  <td className="p-3 text-[var(--console-danger)]">出现 MORVIA、智慧翼、Smart Wing 等混杂名称</td>
                  <td className="p-3 text-[var(--console-success-text)] font-bold">全网唯一品牌名称「主打团」，域名 console.zhudatuan.com</td>
                  <td className="p-3 font-mono text-[11px]">@/config/instances.ts</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-[var(--console-text)]">色彩语义</td>
                  <td className="p-3 text-[var(--console-danger)]">随意使用深蓝作为按钮背景，或电光蓝作为主标题底色</td>
                  <td className="p-3 text-[var(--console-success-text)] font-bold">深蓝 #143A8F 专属品牌锚点；强调蓝 #1F5EFF 专属交互 CTA 与焦点</td>
                  <td className="p-3 font-mono text-[11px]">@/design-system/tokens.ts</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-[var(--console-text)]">几何圆角</td>
                  <td className="p-3 text-[var(--console-danger)]">不同页面圆角不一 (rounded-md, rounded-2xl, pill badges)</td>
                  <td className="p-3 text-[var(--console-success-text)] font-bold">全面采用企业级直角/微圆角 (rounded-[var(--console-radius)])，头像单选框保留圆形</td>
                  <td className="p-3 font-mono text-[11px]">@/design-system/components/</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-[var(--console-text)]">金额排版</td>
                  <td className="p-3 text-[var(--console-danger)]">普通比例字体，上下行金额小数点参差不齐</td>
                  <td className="p-3 text-[var(--console-success-text)] font-bold">强制 tabular-nums 等宽数字，右对齐，统一保留两位小数</td>
                  <td className="p-3 font-mono text-[11px]">.tabular-nums in index.css</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-[var(--console-text)]">信息密度</td>
                  <td className="p-3 text-[var(--console-danger)]">仅有一种松散布局，处理成千上万订单时翻页频繁</td>
                  <td className="p-3 text-[var(--console-success-text)] font-bold">舒适与紧凑密度共用 LK 参数，表格行高与控件间距一起切换</td>
                  <td className="p-3 font-mono text-[11px]">data-density 属性与 DataTable</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-[var(--console-text)]">多实例复用</td>
                  <td className="p-3 text-[var(--console-danger)]">品牌文字硬编码在组件内，无法给下级节点复用</td>
                  <td className="p-3 text-[var(--console-success-text)] font-bold">通过 InstanceConfig 注入品牌、业务范围与模块清单</td>
                  <td className="p-3 font-mono text-[11px]">@/types/instance.ts</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: 数据与接口交付边界说明 */}
      {activeTab === 'boundary' && (
        <div className="enterprise-card p-5 bg-[var(--console-surface)] space-y-4">
          <div className="border-b border-[var(--console-border)] pb-3">
            <h4 className="text-sm font-bold text-[var(--console-text)]">真实系统交付边界与接口对接说明</h4>
            <p className="text-xs text-[var(--console-text-muted)]">
              本套原型交付结构清晰、组件完备、交互具有真实响应状态，以下为前后端分工声明
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 border border-[var(--console-success-border)] bg-[var(--console-success-bg)] rounded-[var(--console-radius)] space-y-2">
              <span className="font-bold text-[var(--console-success-text)] flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" />
                <span>已完全实现的交互能力</span>
              </span>
              <ul className="list-disc pl-4 space-y-1 text-[var(--console-text-secondary)]">
                <li>全后台 16 大模块与工作台自由路由导航</li>
                <li>全局多实例 (L0/L1) 与业务管辖范围实时切换</li>
                <li>舒适 / 紧凑双密度实时切换</li>
                <li>会员冻结/解冻/审批，商品上下架与SKU编辑</li>
                <li>订单发货出库、运单录入、售后退款冲正处理</li>
                <li>财务结算终审签批、差异分析抽屉检视</li>
              </ul>
            </div>

            <div className="p-4 border border-[var(--console-warning-border)] bg-[var(--console-warning-bg)] rounded-[var(--console-radius)] space-y-2">
              <span className="font-bold text-[var(--console-warning-text)] flex items-center gap-1">
                <AlertTriangle className="w-4 h-4" />
                <span>明确标注的演示数据边界</span>
              </span>
              <ul className="list-disc pl-4 space-y-1 text-[var(--console-text-secondary)]">
                <li>当前所有会员、商品、订单与财务数据为标准结构 Mock</li>
                <li>绝不假借真实生产环境之名，不引入三方外挂后端</li>
                <li>支持清空与零数据空状态 (Empty State) 检验</li>
                <li>未修改既有业务模型（保留原有业务字段定义）</li>
              </ul>
            </div>

            <div className="p-4 border border-[var(--console-info-border)] bg-[var(--console-info-bg)] rounded-[var(--console-radius)] space-y-2">
              <span className="font-bold text-[var(--console-info-text)] flex items-center gap-1">
                <Info className="w-4 h-4" />
                <span>迁回已有生产工程的步骤</span>
              </span>
              <ul className="list-disc pl-4 space-y-1 text-[var(--console-text-secondary)]">
                <li>将 <code>src/design-system/</code> 整体合并入既有 @shop/design</li>
                <li>将 <code>src/layouts/AdminLayout.tsx</code> 替换现有后台外框</li>
                <li>将 TanStack Query 的 <code>useQuery</code> 接入各页面的 <code>dataSource</code></li>
                <li>绑定 accounts.zhudatuan.com 的真实 SSO JWT Token</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 弹窗测试 */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="标准直角模态窗口测试"
        subtitle="带有品牌深蓝 #143A8F 锚点条与双按钮操作区"
        onConfirm={() => {
          setIsModalOpen(false);
          success('模态窗操作已确认提交');
        }}
      >
        <p>
          这是主打团统一模态弹窗。四周遵循微直角 2px、1px 细边框，没有多余的弥散阴影和花哨渐变，
          适合高效录入与高风险操作二次确认。
        </p>
      </Modal>

      {/* 抽屉测试 */}
      <Drawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title="标准侧滑抽屉面板测试"
        subtitle="用于详情深度下钻与复杂表单分步编辑"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button size="sm" variant="secondary" onClick={() => setIsDrawerOpen(false)}>
              关闭
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setIsDrawerOpen(false);
                success('抽屉内容已保存');
              }}
            >
              保存抽屉信息
            </Button>
          </div>
        }
      >
        <p className="text-xs text-[var(--console-text-secondary)]">
          抽屉模式常用于商品多规格SKU编辑、订单全链路履约跟踪、会员推荐拓扑查看等场景，
          避免整页跳转丢失上下文，保证操作连贯性。
        </p>
      </Drawer>
    </div>
  );
};
