import React from 'react';
import type { LaptopPage } from '../../context/MallContext';

export const LaptopBreadcrumb: React.FC<{
  productTitle: string;
  categoryName?: string;
  onSelectTab: (tab: LaptopPage) => void;
  homePage?: LaptopPage;
}> = ({ productTitle, categoryName, onSelectTab, homePage = 'home-1366' }) => (
  <div className="flex items-center gap-1.5 text-xs text-gray-500">
    <button onClick={() => onSelectTab(homePage)} className="hover:text-[var(--sw-brand)]">
      首页
    </button>
    <span>&gt;</span>
    <button onClick={() => onSelectTab('category')} className="hover:text-[var(--sw-brand)]">
      {categoryName ?? '商品分类'}
    </button>
    <span>&gt;</span>
    <span className="font-bold text-gray-800 truncate">{productTitle}</span>
  </div>
);
