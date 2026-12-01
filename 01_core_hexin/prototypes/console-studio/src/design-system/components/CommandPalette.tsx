import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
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
  ArrowRight,
  Plus,
  Clock,
  AlertTriangle,
  Sliders,
  CornerDownLeft,
  Sparkles,
} from 'lucide-react';
import { NAV_ITEMS } from '../../layouts/AdminLayout';

export interface CommandItem {
  id: string;
  title: string;
  category: string;
  description?: string;
  icon: React.ReactNode;
  action: () => void;
  shortcut?: string;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (moduleId: string) => void;
  onDensityToggle?: () => void;
  theme?: 'light' | 'dark';
  onThemeToggle?: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onNavigate,
  onDensityToggle,
  theme,
  onThemeToggle,
}) => {
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // 基础命令池：包含全部 16 大模块跳转 + 高频常用业务操作
  const commands: CommandItem[] = [
    ...(onThemeToggle
      ? [
          {
            id: 'act-theme',
            title: '切换界面主题 (明亮 / 工业深色)',
            category: '系统与界面操作',
            description: '在日间明亮企业白与工业级深空冷蓝护眼暗色间切换',
            icon: <Sparkles className="w-4 h-4 text-[var(--console-warning)]" />,
            action: () => {
              onThemeToggle();
              onClose();
            },
            shortcut: 'T',
          },
        ]
      : []),
    // 高频快捷动作
    {
      id: 'act-new-product',
      title: '新建商品 (SPU) 与规格录入',
      category: '常用操作快捷指令',
      description: '直接进入商品中心开启新建抽屉',
      icon: <Plus className="w-4 h-4 text-[var(--console-accent)]" />,
      action: () => {
        onNavigate('products');
        onClose();
      },
      shortcut: 'P',
    },
    {
      id: 'act-pending-ship',
      title: '批量履约待发货订单 (12 笔待发)',
      category: '常用操作快捷指令',
      description: '过滤待发货订单并调出顺丰打印',
      icon: <Clock className="w-4 h-4 text-[var(--console-warning)]" />,
      action: () => {
        onNavigate('orders');
        onClose();
      },
      shortcut: 'O',
    },
    {
      id: 'act-finance-discrepancy',
      title: '核查并平账抖音渠道跨期差异 (-￥1,280)',
      category: '常用操作快捷指令',
      description: '快速跳转财务对账差异分析抽屉',
      icon: <AlertTriangle className="w-4 h-4 text-[var(--console-danger)]" />,
      action: () => {
        onNavigate('finance');
        onClose();
      },
      shortcut: 'F',
    },
    {
      id: 'act-member-approve',
      title: '审核社区团长入驻申请 (4 位待审)',
      category: '常用操作快捷指令',
      description: '审批会员升级分销团长权限',
      icon: <Users className="w-4 h-4 text-[var(--console-success)]" />,
      action: () => {
        onNavigate('members');
        onClose();
      },
      shortcut: 'M',
    },
    {
      id: 'act-density',
      title: '切换界面密度 (舒适 / 紧凑模式)',
      category: '界面与系统偏好',
      description: '在 40px 通览与 32px 高吞吐之间即时切换',
      icon: <Sliders className="w-4 h-4 text-[var(--console-text-secondary)]" />,
      action: () => {
        if (onDensityToggle) onDensityToggle();
        onClose();
      },
      shortcut: 'D',
    },
    // 导航板块对应
    ...NAV_ITEMS.map((item) => ({
      id: `nav-${item.id}`,
      title: `跳转至: ${item.name}`,
      category: '业务板块快速导航',
      description: `进入 ${item.name} 工作台主视图`,
      icon: item.icon,
      action: () => {
        onNavigate(item.id);
        onClose();
      },
    })),
  ];

  // 搜索过滤
  const filteredCommands = commands.filter((cmd) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      cmd.title.toLowerCase().includes(q) ||
      cmd.category.toLowerCase().includes(q) ||
      (cmd.description && cmd.description.toLowerCase().includes(q))
    );
  });

  // 打开时自动聚焦输入框
  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // 键盘快捷键监听：上下键、回车、Esc
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev < filteredCommands.length - 1 ? prev + 1 : 0
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev > 0 ? prev - 1 : filteredCommands.length - 1
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredCommands[selectedIndex]) {
          filteredCommands[selectedIndex].action();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedIndex, filteredCommands, onClose]);

  // 键盘移动时保持可视滚动
  useEffect(() => {
    if (listRef.current) {
      const activeEl = listRef.current.querySelector(
        `[data-cmd-index="${selectedIndex}"]`
      ) as HTMLElement | null;
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-14 sm:pt-20 p-3 sm:p-4">
      {/* 遮罩 */}
      <div
        className="fixed inset-0 bg-[var(--console-scrim)] backdrop-blur-xs transition-opacity duration-150"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* 指令面板主体：微直角 enterprise-card 标准 */}
      <div className="relative w-full max-w-2xl bg-[var(--console-surface)] border border-[var(--console-border-strong)] rounded-[var(--console-radius)] shadow-[var(--console-shadow-floating)] overflow-hidden z-10 flex flex-col max-h-[80vh]">
        {/* 顶部搜索框 */}
        <div className="flex items-center px-3 sm:px-4 py-3 sm:py-3.5 border-b border-[var(--console-border)] bg-[var(--console-surface)] gap-2.5 sm:gap-3">
          <Search className="w-5 h-5 text-[var(--console-brand)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="输入指令关键词、模块名或业务动作 (如: 发货、商品、财务、对账)..."
            className="w-full text-sm text-[var(--console-text)] placeholder:text-[var(--console-text-muted)] outline-none bg-transparent"
          />
          <div className="flex items-center gap-1.5 shrink-0 select-none">
            <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-[var(--console-hover)] text-[var(--console-text-muted)] border border-[var(--console-border-strong)] rounded-[var(--console-radius)]">
              ESC 关闭
            </kbd>
          </div>
        </div>

        {/* 候选命令列表 */}
        <div ref={listRef} className="overflow-y-auto p-2 flex-1 divide-y divide-[var(--console-subtle)]">
          {filteredCommands.length === 0 ? (
            <div className="py-12 text-center text-xs text-[var(--console-text-muted)]">
              未检索到匹配指令「{search}」，请尝试更简短的关键词
            </div>
          ) : (
            filteredCommands.map((cmd, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={cmd.id}
                  data-cmd-index={idx}
                  onClick={cmd.action}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-[var(--console-radius)] cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[var(--console-accent-subtle)] text-[var(--console-brand)]'
                      : 'hover:bg-[var(--console-subtle)] text-[var(--console-text-secondary)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`p-1.5 rounded-[var(--console-radius)] border ${
                        isSelected
                          ? 'bg-[var(--console-surface)] border-[var(--console-accent-border)] text-[var(--console-accent)]'
                          : 'bg-[var(--console-subtle)] border-[var(--console-border)] text-[var(--console-text-muted)]'
                      }`}
                    >
                      {cmd.icon}
                    </span>
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs truncate">
                          {cmd.title}
                        </span>
                        <span className="text-[10px] text-[var(--console-text-muted)] font-mono">
                          {cmd.category}
                        </span>
                      </div>
                      {cmd.description && (
                        <p className="text-[11px] text-[var(--console-text-muted)] truncate mt-0.5">
                          {cmd.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-3">
                    {cmd.shortcut && (
                      <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-[var(--console-surface)] border border-[var(--console-border-strong)] text-[var(--console-text-muted)] rounded-[var(--console-radius)]">
                        {cmd.shortcut}
                      </kbd>
                    )}
                    {isSelected && (
                      <CornerDownLeft className="w-3.5 h-3.5 text-[var(--console-accent)]" />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* 底部按键提示栏 */}
        <div className="px-4 py-2 border-t border-[var(--console-border)] bg-[var(--console-subtle)] flex items-center justify-between text-[11px] text-[var(--console-text-muted)] select-none">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1 py-0.5 bg-[var(--console-surface)] border border-[var(--console-border-strong)] rounded-[var(--console-radius)] font-mono text-[10px]">
                ↑
              </kbd>
              <kbd className="px-1 py-0.5 bg-[var(--console-surface)] border border-[var(--console-border-strong)] rounded-[var(--console-radius)] font-mono text-[10px]">
                ↓
              </kbd>
              <span>切换选中</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1 py-0.5 bg-[var(--console-surface)] border border-[var(--console-border-strong)] rounded-[var(--console-radius)] font-mono text-[10px]">
                ↵
              </kbd>
              <span>执行跳转</span>
            </span>
          </div>

          <div className="flex items-center gap-1 text-[var(--console-brand)] font-semibold">
            <span>主打团全局调度器</span>
            <span className="font-mono text-[10px] text-[var(--console-text-muted)]">v2.0</span>
          </div>
        </div>
      </div>
    </div>
  );
};
