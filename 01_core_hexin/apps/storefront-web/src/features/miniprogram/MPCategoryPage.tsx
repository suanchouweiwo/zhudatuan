import { inCollection, matchesQuery } from '../../domain/catalog/browse';
import React, { useState } from 'react';
import { Search } from 'lucide-react';
import type { FrontendProduct } from '../../adapters/frontendData';
import { InstantCartAddButton } from '../../components/mobile/InstantCartAddButton';
import { MobileInventoryBadge } from '../../components/mobile/MobileInventoryBadge';
import { WeChatCapsule } from '../../components/mobile/WeChatCapsule';
import { useMall } from '../../context/MallContext';
import { storefrontImageUrl } from '../../services/storefrontImageUrl';

export const MPCategoryPage: React.FC = () => {
  const { mpBrowse } = useMall();
  const zone = mpBrowse.zone;
  return <Browse key={mpBrowse.revision} zone={zone} initial={mpBrowse.keyword ?? ''} />;
};

function Browse({ zone, initial }: { zone?: string; initial: string }) {
  const { setMpPage, addToCart, presentationProducts: products, presentationCategories } = useMall();
  const [activeCategoryId, setActiveCategoryId] = useState('cat_all');
  const [keyword, setKeyword] = useState(initial);
  const setMpPageRef = React.useRef(setMpPage);
  setMpPageRef.current = setMpPage;
  const categories = [{ id:'cat_all', name:'全部商品', subCategories: [] }, ...presentationCategories.filter(c =>
    c.id !== 'cat_all' && products.some(p => p.categoryId === c.id))];
  const currentCategory = categories.find(c => c.id === activeCategoryId) ?? categories[0];
  const filteredProducts = React.useMemo(() => products.filter(p =>
    inCollection(p, zone ?? currentCategory.id) && matchesQuery(p, keyword)
  ), [products, zone, currentCategory.id, keyword]);
  const showCategoryRail = !zone && categories.length > 1;
  const stockedCategoryId = 'cat_all';
  const openProduct = React.useCallback((productId: string) => setMpPageRef.current('detail', productId), []);
  const addProduct = React.useCallback((product: FrontendProduct) => addToCart(product, 1), [addToCart]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#F4F6FA] font-sans text-gray-900">
      <WeChatCapsule title={zone ?? '商品分类'} showBack={!!zone} onBack={() => setMpPage('home')} />

      <div className="shrink-0 px-3 pb-2.5 pt-3">
        <label className="flex h-11 items-center gap-2 rounded-2xl border border-gray-100 bg-white px-3 shadow-[0_4px_16px_rgba(15,23,42,0.04)]">
          <Search className="h-4 w-4 flex-none text-gray-400" />
          <input
            type="search"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder="搜索福利商品"
            aria-label="搜索福利商品"
            className="min-w-0 flex-1 bg-transparent text-xs font-medium text-gray-900 outline-none placeholder:text-gray-400"
          />
          {keyword && (
            <button type="button" onClick={() => setKeyword('')} aria-label="清除搜索" className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-gray-100 text-[10px] font-bold text-gray-500 active:bg-gray-200">
              ✕
            </button>
          )}
        </label>
      </div>

      <div className={`flex min-h-0 flex-1 px-3 pb-3 ${showCategoryRail ? 'gap-2.5' : ''}`}>
        {showCategoryRail && (
          <nav aria-label="商品分类" className="w-[82px] flex-none overflow-y-auto overscroll-contain rounded-2xl bg-[#E9EDF5] p-1.5 no-scrollbar">
            <div className="space-y-1">
              {categories.map((category) => {
                const isActive = category.id === activeCategoryId;
                return (
                  <button
                    key={category.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => {
                      setActiveCategoryId(category.id);
                      setKeyword('');
                    }}
                    className={`relative flex min-h-12 w-full items-center justify-center rounded-xl px-2 text-center text-[11px] leading-4 ${
                      isActive
                        ? 'bg-white font-black text-[var(--sw-brand)] shadow-[0_3px_10px_rgba(15,23,42,0.07)]'
                        : 'font-medium text-gray-600 active:bg-white/60'
                    }`}
                  >
                    {isActive && <span className="absolute left-1.5 h-4 w-0.5 rounded-full bg-[var(--sw-brand)]" />}
                    <span className="line-clamp-2">{category.name}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        <main key={currentCategory.id + keyword} className="min-w-0 flex-1 overflow-y-auto overscroll-contain no-scrollbar">
          <section className="rounded-2xl bg-gradient-to-r from-[#123D91] to-[#2166E8] p-3.5 text-white shadow-[0_8px_22px_rgba(29,78,216,0.15)]">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[9px] font-medium text-blue-100">{zone ? '福利专区' : '当前分类'}</div>
                <h1 className="mt-0.5 truncate text-sm font-black tracking-tight">{zone ?? currentCategory.name}</h1>
                <p className="mt-1 text-[10px] text-blue-100">共 {filteredProducts.length} 件商品</p>
              </div>
              <span className="flex-none rounded-full bg-white/15 px-2.5 py-1 text-[9px] font-bold ring-1 ring-inset ring-white/15">{zone === '附近门店' ? '门店服务' : zone === '餐卡专区' ? '餐卡可用' : '福利卡可用'}</span>
            </div>
          </section>

          {currentCategory.subCategories && currentCategory.subCategories.length > 0 && (
            <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-xl bg-white p-2 shadow-[0_3px_14px_rgba(15,23,42,0.04)]">
              {currentCategory.subCategories.slice(0, 6).map((subcategory) => (
                <button
                  key={subcategory.id}
                  type="button"
                  onClick={() => setKeyword(subcategory.name)}
                  className="min-h-8 truncate rounded-lg bg-gray-50 px-1.5 text-[9px] font-medium text-gray-600 active:bg-blue-50 active:text-[var(--sw-brand)]"
                >
                  {subcategory.name}
                </button>
              ))}
            </div>
          )}

          {filteredProducts.length === 0 ? (
            <div className="mt-2.5 rounded-2xl border border-gray-100 bg-white px-4 py-10 text-center shadow-[0_4px_16px_rgba(15,23,42,0.04)]">
              <p className="text-xs font-bold text-gray-700">{keyword ? '没有找到相关商品' : `${zone ?? currentCategory.name}暂无商品`}</p>
              <p className="mt-1 text-[10px] leading-4 text-gray-400">{keyword ? '换个关键词，或者查看这个分类的全部商品' : zone === '附近门店' ? '暂无可核销门店，线下核销尚未开放' : '商品上架后会显示在这里'}</p>
              {keyword ? (
                <button type="button" onClick={() => setKeyword('')} className="mt-2 min-h-8 px-3 text-[10px] font-bold text-[var(--sw-brand)]">
                  清除搜索条件
                </button>
              ) : zone && zone !== '附近门店' ? (
                <button type="button" onClick={() => setMpPage('category')} className="mt-2 min-h-8 px-3 text-[10px] font-bold text-[var(--sw-brand)]">查看全部商品</button>
              ) : stockedCategoryId !== activeCategoryId ? (
                <button type="button" onClick={() => setActiveCategoryId(stockedCategoryId)} className="mt-2 min-h-8 px-3 text-[10px] font-bold text-[var(--sw-brand)]">
                  先看已上架商品
                </button>
              ) : null}
            </div>
          ) : (
            <div className="mt-2.5 space-y-2.5 pb-3">
              {filteredProducts.map((product) => <CategoryProductCard key={product.id} product={product} onAdd={addProduct} onOpen={openProduct} />)}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

const CategoryProductCard = React.memo(function CategoryProductCard({
  onAdd,
  onOpen,
  product,
}: Readonly<{
  onAdd: (product: FrontendProduct) => boolean;
  onOpen: (productId: string) => void;
  product: FrontendProduct;
}>) {
  const unavailable = product.purchasable === false || product.stockCount <= 0;
  return (
    <article onClick={() => onOpen(product.id)} className="flex gap-2.5 rounded-2xl border border-gray-100 bg-white p-2.5 shadow-[0_5px_18px_rgba(15,23,42,0.05)] active:bg-gray-50">
      <img
        src={storefrontImageUrl(product.imageUrl, 152)}
        srcSet={`${storefrontImageUrl(product.imageUrl, 152)} 2x, ${storefrontImageUrl(product.imageUrl, 228)} 3x`}
        alt={product.title}
        width={76}
        height={76}
        loading="lazy"
        decoding="async"
        className="h-[76px] w-[76px] flex-none rounded-xl border border-gray-100 bg-gray-50 object-cover"
      />

      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          <h2 className="line-clamp-2 text-[11px] font-bold leading-[16px] text-gray-900">{product.title}</h2>
          <div className="mt-1.5 flex min-w-0 items-center justify-between gap-1">
            <div className="flex min-w-0 gap-1">
              {product.enterpriseSubsidyAmount > 0 ? <span className="truncate rounded-md bg-red-50 px-1.5 py-0.5 text-[8px] font-bold text-[#E5484D]">协议省¥{product.enterpriseSubsidyAmount}</span> : null}
              <span className="flex-none rounded-md bg-blue-50 px-1.5 py-0.5 text-[8px] font-bold text-blue-700">{product.allowMealCard && product.categoryId === 'cat_food' ? '餐卡可用' : '福利卡可用'}</span>
            </div>
            <MobileInventoryBadge product={product} />
          </div>
        </div>

        <div className="flex items-end justify-between gap-1.5">
          <div className="min-w-0 whitespace-nowrap">
            <span className="font-mono text-sm font-black text-[#E5484D]"><span className="text-[9px]">¥</span>{product.price}</span>
            {product.originalPrice > product.price ? <span className="ml-1 font-mono text-[8px] text-gray-400 line-through">¥{product.originalPrice}</span> : null}
          </div>
          <InstantCartAddButton
            ariaLabel={`加入购物车：${product.title}`}
            className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-[var(--sw-brand)] text-white shadow-[0_4px_10px_rgba(37,99,235,0.22)] active:bg-[var(--sw-brand-dark)] disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none"
            disabled={unavailable}
            listingId={product.id}
            onAdd={() => onAdd(product)}
          />
        </div>
      </div>
    </article>
  );
});
