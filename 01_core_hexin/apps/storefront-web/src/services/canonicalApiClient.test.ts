import { describe, expect, it } from 'vitest';
import { resolveStorefrontApiOrigin } from './canonicalApiClient';

describe('storefront canonical API origin', () => {
  it('keeps the sovereign L1 API origin inside the zhudatuan browser', () => {
    expect(resolveStorefrontApiOrigin('https://api.zhudatuan.com', 'production', 'https://zhudatuan.com'))
      .toBe('https://api.zhudatuan.com');
  });

  it('keeps the canonical API origin outside the L1 storefront browser', () => {
    expect(resolveStorefrontApiOrigin('https://api.zhudatuan.com', 'production', undefined))
      .toBe('https://api.zhudatuan.com');
    expect(resolveStorefrontApiOrigin('https://api.zhudatuan.com', 'production', 'https://console.zhudatuan.com'))
      .toBe('https://api.zhudatuan.com');
  });
});
