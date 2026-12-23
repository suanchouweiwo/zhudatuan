import { ServiceNavigation, ShopService } from '../common/ShopService';
import { matchesQuery } from '../../domain/catalog/browse';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMall } from '../../context/MallContext';
import { toFrontendProducts, type FrontendProduct } from '../../adapters/frontendData';
import { mapApiProduct } from '../../context/mallMappers';
import { loadProgressiveCatalog } from '../../context/useProductionSync';
import { listPublicProducts } from '../../services/publicCatalogApi';
import type { ApiProduct } from '../../services/productionApi.types';
import { isPaymentRecoveryPending } from '../../services/paymentRecovery';
import type { LaptopPage } from '../../context/MallContext.types';
import { LaptopTopSwitcher } from './LaptopTopSwitcher';
import { LaptopHeader } from './LaptopHeader';
import { LaptopHomePage1366 } from './LaptopHomePage1366';
import { LaptopHomePage1440 } from './LaptopHomePage1440';
import { LaptopCategoryPage } from './LaptopCategoryPage';
import { LaptopDetailPage } from './LaptopDetailPage';
import { LaptopCartCheckoutPage } from './LaptopCartCheckoutPage';
import { LaptopOrdersPage } from './LaptopOrdersPage';
import { LaptopAccountSecurityPage, LaptopMemberPage } from './LaptopMemberPage';
import { QuickViewModal } from '../common/QuickViewModal';
import { ToastContainer } from '../common/ToastContainer';
import { Footer } from '../common/Footer';
import { defaultStorefrontWebPage, STOREFRONT_WEB_STANDARD_ID, type StorefrontWebNavigationBoundary, type StorefrontWebSurface } from './StorefrontWebStandard';

type StorefrontWebFrameProps = {
  surface?: StorefrontWebSurface;
  navigationBoundary?: StorefrontWebNavigationBoundary;
};

type CatalogSearch = {
  query: string;
  status: 'loading' | 'error' | 'ready';
  items: readonly ApiProduct[];
};

export const StorefrontWebFrame: React.FC<StorefrontWebFrameProps> = ({ surface = 'laptop', navigationBoundary = 'showcase' }) => {
  const { laptopPage, setLaptopPage, currentPage, routeParams, navigateTo, activePaymentSession, presentationProducts, sessionStatus } = useMall();
  const linkedOrderId = navigationBoundary === 'production' && currentPage === 'orders' ? routeParams.orderId : undefined;
  const [ordersOpenedFromCheckout, setOrdersOpenedFromCheckout] = useState(false);
  const paymentSessionSeen = useRef<string | null>(null);
  const [search, setSearch] = useState<CatalogSearch | null>(null);
  const [topic, setTopic] = useState('');
  const service = (name: string) => {
    setTopic(name);
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    const name = new URLSearchParams(window.location.search).get('service');
    if (name) service(name);
  }, []);
  const [category, setCategory] = useState('all');
  const [searchProduct, setSearchProduct] = useState<FrontendProduct>();
  useEffect(() => {
    if (!isPaymentRecoveryPending(activePaymentSession) || paymentSessionSeen.current === activePaymentSession.idempotencyKey) return;
    paymentSessionSeen.current = activePaymentSession.idempotencyKey;
    if (!linkedOrderId && laptopPage !== 'cart') setLaptopPage('cart');
  }, [activePaymentSession, laptopPage, linkedOrderId, setLaptopPage]);

  useEffect(() => {
    if (navigationBoundary !== 'production') return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('view') !== 'shipping-address') return;
    url.searchParams.delete('view');
    window.history.replaceState(window.history.state, '', url);
    setLaptopPage('cart');
  }, [navigationBoundary, setLaptopPage]);

  useEffect(() => {
    if (!search || search.status !== 'loading') return;
    const controller = new AbortController();
    const { query } = search;

    void loadProgressiveCatalog(
      (options) => listPublicProducts({ ...options, q: query, signal: controller.signal }),
      () => {},
      async () => {},
      Infinity,
    ).then((items) => {
      if (!controller.signal.aborted) setSearch({ query, status: 'ready', items });
    }, () => {
      if (!controller.signal.aborted) setSearch({ query, status: 'error', items: [] });
    });
    return () => controller.abort();
  }, [search]);

  const searchResults = useMemo(() => {
    if (!search) return undefined;
    const productsById = new Map(presentationProducts.map((product) => [product.id, product]));
    const results = new Map<string, FrontendProduct>();
    for (const p of toFrontendProducts(search.items.map(mapApiProduct))) results.set(p.id, productsById.get(p.id) ?? p);
    for (const p of presentationProducts) if (matchesQuery(p, search.query)) results.set(p.id, p);
    return [...results.values()];
  }, [search, presentationProducts]);

  const handleSelectTab = (tab: LaptopPage) => {
    setTopic('');
    setOrdersOpenedFromCheckout(false);
    setSearchProduct(undefined);
    if (linkedOrderId) {
      if (tab === 'member' || tab === 'account-security') navigateTo('user-center');
      else if (tab === 'home-1366' || tab === 'home-1440') navigateTo('home');
      else navigateTo(tab);
    }
    setLaptopPage(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleHeaderTab = (tab: LaptopPage) => {
    setCategory('all');
    setSearch(null);
    if (!linkedOrderId && ordersOpenedFromCheckout && tab === 'orders') navigateTo('orders');
    handleSelectTab(tab);
  };

  const viewCheckoutOrder = (orderId: string | null) => {
    handleSelectTab('orders');
    setOrdersOpenedFromCheckout(true);
    navigateTo('orders', orderId ? { orderId } : {});
  };

  const returnToCheckout = () => {
    handleSelectTab('cart');
    navigateTo('cart');
  };

  const handleSearch = (query: string) => {
    setCategory('all');
    const normalized = query.normalize('NFKC').trim();
    setSearch(normalized ? { query: normalized, status: 'loading', items: [] } : null);
    handleSelectTab('category');
  };

  const openCategory = (categoryId: string) => {
    setCategory(categoryId);
    setSearch(null);
    handleSelectTab('category');
  };

  const openShortcut = (label: string) => {
    const shortcuts: Record<string, string> = {
      园区咖啡: 'coffee', 企采数码: 'cat_digital', 电影通兑: 'cat_movie', 米面粮油: 'cat_food',
      虚拟卡券: 'cat_virtual', 劳保用品: 'cat_home', 劳保关怀: 'cat_home',
    };
    if (shortcuts[label]) openCategory(shortcuts[label]);
    else {
      const guides: Record<string,string> = { 生活缴费:'utilities', 秒杀特惠:'flash-sale', 补差差额:'difference', 积分兑换:'points' };
      if (label === '补差差额') handleHeaderTab('cart');
      else service(guides[label] ?? 'benefits');
    }
  };

  const openSearchProduct = (product: FrontendProduct) => {
    handleSelectTab('detail');
    setSearchProduct(product);
  };

  const renderLaptopContent = () => {
    if (linkedOrderId) return <LaptopOrdersPage selectedId={linkedOrderId} onReturnToCheckout={ordersOpenedFromCheckout ? returnToCheckout : undefined} surface={surface} />;
    const isMemberPage = laptopPage === 'member' || laptopPage === 'account-security';
    const visiblePage = isMemberPage && sessionStatus !== 'authenticated' ? defaultStorefrontWebPage(surface) : laptopPage;
    switch (visiblePage) {
      case 'home-1366':
        return <LaptopHomePage1366 onSelectTab={handleHeaderTab} onCategory={openCategory} onProduct={openSearchProduct} openShortcut={openShortcut} />;
      case 'home-1440':
        return <LaptopHomePage1440 onSelectTab={handleHeaderTab} onCategory={openCategory} onProduct={openSearchProduct} openShortcut={openShortcut} surface={surface} />;
      case 'category':
        return <LaptopCategoryPage
          onSelectTab={handleSelectTab}
          surface={surface}
          searchResults={searchResults}
          searchStatus={search?.status}
          key={JSON.stringify([category, search?.query])}
          initialCategory={category}
          onOpenSearchProduct={openSearchProduct}
        />;
      case 'detail':
        return <LaptopDetailPage onSelectTab={handleSelectTab} surface={surface} selectedProduct={searchProduct} />;
      case 'cart':
        return <LaptopCartCheckoutPage onSelectTab={handleSelectTab} onViewCheckoutOrder={viewCheckoutOrder} surface={surface} />;
      case 'orders':
        return <LaptopOrdersPage onReturnToCheckout={ordersOpenedFromCheckout ? returnToCheckout : undefined} surface={surface} />;
      case 'member':
        return <LaptopMemberPage onSelectTab={handleSelectTab} surface={surface} />;
      case 'account-security':
        return <LaptopAccountSecurityPage onSelectTab={handleSelectTab} />;
      default:
        return <LaptopHomePage1366 onSelectTab={handleHeaderTab} onCategory={openCategory} onProduct={openSearchProduct} openShortcut={openShortcut} />;
    }
  };

  return (
    <ServiceNavigation.Provider value={service}><div className="min-h-screen bg-[#F5F7FA] text-gray-800 flex flex-col justify-between font-sans overflow-x-hidden selection:bg-[var(--sw-brand)] selection:text-white"
      data-storefront-web-standard={STOREFRONT_WEB_STANDARD_ID}
      data-storefront-web-surface={surface}
    >
      {/* 2. 消费者 Web 标准页头；桌面仅改变密度，不改变组件与交互。 */}
      <LaptopHeader
        activeTab={linkedOrderId ? 'orders' : laptopPage}
        onSelectTab={handleHeaderTab}
        onCategory={openCategory}
        onSearch={navigationBoundary === 'production' ? handleSearch : undefined}
        surface={surface}
      />

      {/* 3. 笔记本端核心 6 页面视图渲染区 */}
      <main className="flex-1 w-full overflow-x-hidden">{topic ? <ShopService key={topic} topic={topic} select={handleHeaderTab} browse={openCategory} /> : renderLaptopContent()}</main>

      {/* 4. 快速预览 Modal 与 Toast 提示框 */}
      <QuickViewModal />
      <ToastContainer />

      {/* 5. 底部版权与服务商标识 (雍彻科技) */}
      <Footer onSelectTab={handleHeaderTab} switcher={<LaptopTopSwitcher surface={surface} navigationBoundary={navigationBoundary} />} />
    </div></ServiceNavigation.Provider>
  );
};

/** Backward-compatible entry used by the existing /laptop-web showcase. */
export const LaptopFrame: React.FC = () => <StorefrontWebFrame surface="laptop" />;
