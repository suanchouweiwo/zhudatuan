import type { Metadata, Viewport } from 'next';
import './globals.css';

const firstPaintGuardCss = `
  html {
    min-width: 320px;
    background: #f5f7fa;
  }

  body {
    margin: 0;
    background: #f5f7fa;
    color: #172033;
    font-family: Arial, "PingFang SC", "Microsoft YaHei", sans-serif;
  }

  body > * {
    visibility: hidden;
  }

  #sw-first-paint {
    position: fixed;
    inset: 0;
    z-index: 2147483647;
    display: flex;
    visibility: visible;
    align-items: center;
    justify-content: center;
    background: #f5f7fa;
  }

  #sw-first-paint-card {
    display: flex;
    width: min(70vw, 220px);
    min-height: 68px;
    align-items: center;
    justify-content: center;
    border: 1px solid #dbe7ff;
    border-radius: 18px;
    background: #ffffff;
    padding: 0 18px;
    box-shadow: 0 8px 28px rgba(20, 58, 143, 0.10);
  }

  #sw-first-paint-wave {
    display: flex;
    width: 160px;
    height: 40px;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  #sw-first-paint-wave-core {
    display: flex;
    width: 80px;
    height: 36px;
    flex: 0 0 80px;
    align-items: center;
    justify-content: center;
    gap: 3px;
    border: 1px solid #dbeafe;
    border-radius: 999px;
    background: linear-gradient(#ffffff, #eff6ff);
    box-shadow: 0 6px 18px rgba(37, 99, 235, 0.08);
  }

  .sw-first-paint-wave-bar {
    display: block;
    width: 2px;
    border-radius: 999px;
    background: #1f5eff;
    opacity: 0.28;
    transform: scaleY(0.36);
    transform-origin: center;
  }

  .sw-first-paint-wave-bar:nth-child(1),
  .sw-first-paint-wave-bar:nth-child(7) {
    height: 8px;
  }

  .sw-first-paint-wave-bar:nth-child(2),
  .sw-first-paint-wave-bar:nth-child(6) {
    height: 12px;
  }

  .sw-first-paint-wave-bar:nth-child(3),
  .sw-first-paint-wave-bar:nth-child(5) {
    height: 16px;
  }

  .sw-first-paint-wave-bar:nth-child(4) {
    height: 20px;
  }

  .sw-first-paint-wave-wing {
    display: block;
    width: 32px;
    height: 1px;
    flex: 0 0 32px;
    opacity: 0.12;
    transform: scaleX(0.42);
  }

  .sw-first-paint-wave-wing-left {
    background: linear-gradient(90deg, transparent, rgba(31, 94, 255, 0.42));
    transform-origin: right center;
  }

  .sw-first-paint-wave-wing-right {
    background: linear-gradient(90deg, rgba(31, 94, 255, 0.42), transparent);
    transform-origin: left center;
  }

  @media (prefers-reduced-motion: no-preference) {
    .sw-first-paint-wave-bar {
      animation: sw-first-paint-wave-breathe 1.48s cubic-bezier(0.45, 0, 0.55, 1) infinite;
      will-change: opacity, transform;
    }

    .sw-first-paint-wave-bar:nth-child(4) { animation-delay: -740ms; }
    .sw-first-paint-wave-bar:nth-child(3),
    .sw-first-paint-wave-bar:nth-child(5) { animation-delay: -620ms; }
    .sw-first-paint-wave-bar:nth-child(2),
    .sw-first-paint-wave-bar:nth-child(6) { animation-delay: -500ms; }
    .sw-first-paint-wave-bar:nth-child(1),
    .sw-first-paint-wave-bar:nth-child(7) { animation-delay: -380ms; }

    .sw-first-paint-wave-wing {
      animation: sw-first-paint-wave-expand 1.48s cubic-bezier(0.45, 0, 0.55, 1) -740ms infinite;
      will-change: opacity, transform;
    }
  }

  @keyframes sw-first-paint-wave-breathe {
    0%, 100% { opacity: 0.28; transform: scaleY(0.36); }
    50% { opacity: 1; transform: scaleY(1); }
  }

  @keyframes sw-first-paint-wave-expand {
    0%, 100% { opacity: 0.12; transform: scaleX(0.42); }
    50% { opacity: 0.62; transform: scaleX(1); }
  }
`;

const publicCatalogBootstrapScript = `
  (function () {
    if (location.pathname !== '/' && location.pathname !== '/h5') return;
    try {
      var request = fetch('/api/v1/catalog/public/products?limit=100', {
        method: 'GET',
        headers: { accept: 'application/json' },
        credentials: 'omit',
        redirect: 'error'
      });
      self.__SW_PUBLIC_CATALOG_RESPONSE__ = request.catch(function () { return null; });
      request.then(function (response) {
        if (!response.ok) return;
        return response.clone().json().then(function (payload) {
          var item = payload && payload.items && payload.items[0];
          if (!item || !item.coverUrl) return;
          var imageUrl = new URL(item.coverUrl, location.href);
          if (imageUrl.hostname === 'images.unsplash.com') {
            imageUrl.searchParams.set('w', devicePixelRatio >= 2.5 ? '168' : '112');
            imageUrl.searchParams.set('q', '72');
            imageUrl.searchParams.set('auto', 'format');
            imageUrl.searchParams.set('fit', 'crop');
          }
          var preload = document.createElement('link');
          preload.rel = 'preload';
          preload.as = 'image';
          preload.href = imageUrl.href;
          preload.setAttribute('fetchpriority', 'high');
          document.head.appendChild(preload);
        });
      }).catch(function () {});
    } catch (_) {}
  }());
`;

export const metadata: Metadata = {
  metadataBase: new URL('https://zhudatuan.com'),
  title: '智慧翼企业福利商城｜企业员工福利平台',
  description: '面向企业员工的福利商品、卡券、生活服务和订单管理平台，由雍彻科技提供技术服务。',
  applicationName: '智慧翼企业福利商城',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
    apple: [{ url: '/apple-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    type: 'website',
    locale: 'zh_CN',
    url: '/',
    siteName: '智慧翼 Smart Wing',
    title: '智慧翼企业福利商城｜企业员工福利平台',
    description: '面向企业员工的福利商品、卡券、生活服务和订单管理平台。',
    images: [{ url: '/opengraph-image.png', width: 1200, height: 630, alt: '智慧翼企业福利商城' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '智慧翼企业福利商城｜企业员工福利平台',
    description: '面向企业员工的福利商品、卡券、生活服务和订单管理平台。',
    images: ['/opengraph-image.png'],
  },
  formatDetection: { email: false, address: false, telephone: false },
};

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#143A8F',
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <head>
        <link rel="preconnect" href="https://images.unsplash.com" crossOrigin="anonymous" />
        <style id="sw-first-paint-guard" dangerouslySetInnerHTML={{ __html: firstPaintGuardCss }} />
        <script id="sw-public-catalog-bootstrap" dangerouslySetInnerHTML={{ __html: publicCatalogBootstrapScript }} />
      </head>
      <body>
        <div id="sw-first-paint" role="status" aria-live="polite" aria-label="商城正在加载">
          <div id="sw-first-paint-card">
            <span id="sw-first-paint-wave" aria-hidden="true">
              <span className="sw-first-paint-wave-wing sw-first-paint-wave-wing-left" />
              <span id="sw-first-paint-wave-core">
                <span className="sw-first-paint-wave-bar" />
                <span className="sw-first-paint-wave-bar" />
                <span className="sw-first-paint-wave-bar" />
                <span className="sw-first-paint-wave-bar" />
                <span className="sw-first-paint-wave-bar" />
                <span className="sw-first-paint-wave-bar" />
                <span className="sw-first-paint-wave-bar" />
              </span>
              <span className="sw-first-paint-wave-wing sw-first-paint-wave-wing-right" />
            </span>
          </div>
        </div>
        {children}
      </body>
    </html>
  );
}
