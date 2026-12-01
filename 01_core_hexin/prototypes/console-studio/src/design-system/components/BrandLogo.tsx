import React from 'react';

interface BrandLogoProps {
  brandName?: string;
  showAssetLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
  collapsed?: boolean;
  tier?: 'L0' | 'L1';
  inverse?: boolean;
}

const mark = new URL('../brand/brand-mark.svg', import.meta.url).href;
const inverseMark = new URL('../brand/brand-mark-white.svg', import.meta.url).href;

export const BrandLogo: React.FC<BrandLogoProps> = ({
  brandName = '主打团',
  showAssetLabel = false,
  size = 'md',
  collapsed = false,
  tier = 'L0',
  inverse,
}) => {
  const sizeMap = {
    sm: { icon: 24, font: 'text-sm', badge: 'text-[10px]' },
    md: { icon: 32, font: 'text-base font-semibold', badge: 'text-xs' },
    lg: { icon: 40, font: 'text-lg font-bold', badge: 'text-xs' },
  };
  const { icon, font, badge } = sizeMap[size];

  return (
    <div className="flex items-center gap-2.5 select-none" data-asset-slot="zhudatuan-m-logo">
      <div className="relative shrink-0" title="主打团正式 M 图形资产">
        {inverse === undefined ? <>
          <img src={mark} alt="主打团 M 标志" width={icon} height={icon} className="block dark:hidden object-contain" />
          <img src={inverseMark} alt="主打团 M 标志" width={icon} height={icon} className="hidden dark:block object-contain" />
        </> : <img src={inverse ? inverseMark : mark} alt="主打团 M 标志" width={icon} height={icon} className="block object-contain" />}
        {showAssetLabel && <span className="absolute inset-0 border border-dashed border-[var(--console-brand)] flex items-center justify-center text-[9px] text-[var(--console-brand)] font-mono">M-SLOT</span>}
      </div>
      {!collapsed && (
        <div className="flex flex-col leading-tight">
          <div className="flex items-center gap-1.5">
            <span className={'tracking-tight text-[var(--console-text)] font-bold ' + font}>{brandName}</span>
            <span className={'px-1 py-0.5 font-mono font-medium rounded-[var(--console-radius)] border ' + badge + ' ' + (tier === 'L0' ? 'bg-[var(--console-accent-subtle)] text-[var(--console-brand)] border-[var(--console-accent-border)]' : 'bg-[var(--console-subtle)] text-[var(--console-text-secondary)] border-[var(--console-border)]')}>{tier}</span>
          </div>
          <span className="text-[11px] text-[var(--console-text-muted)] font-mono tracking-tight hidden sm:block">console.zhudatuan.com</span>
        </div>
      )}
    </div>
  );
};
