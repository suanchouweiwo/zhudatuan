import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  acceptInvitation,
  buildCredentialLoginAction,
  getLockoutState,
  loginWithPassword,
  MAX_LOGIN_FAILURES,
  reportLoginFailure,
  requiresAuthoritativeMembershipSelection,
  resolveAdminLoginOrigin,
  resolveStorefrontLoginOrigin,
  TEST_ACCOUNT_MEMBERSHIPS,
  verifyStepUp,
} from './auth';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('public test authentication fixtures', () => {
  it('proxies local auth requests to the compatibility BFF rather than canonical API', () => {
    const viteConfig = readFileSync(new URL('../../vite.config.ts', import.meta.url), 'utf8');

    expect(viteConfig).toContain("environment.AUTH_COMPAT_API_ORIGIN ?? 'http://127.0.0.1:3000'");
    expect(viteConfig).not.toContain("target: 'http://127.0.0.1:3001'");
  });

  it('only permits the canonical admin origin plus explicit local development', () => {
    expect(resolveAdminLoginOrigin()).toBe('http://127.0.0.1:4173');
    expect(resolveAdminLoginOrigin('http://127.0.0.1:4173', true)).toBe('http://127.0.0.1:4173');
    expect(() => resolveAdminLoginOrigin('https://example.com')).toThrow('不在允许清单');
    expect(() => resolveAdminLoginOrigin('http://127.0.0.1:3001')).toThrow('不在允许清单');
  });

  it('only permits the canonical storefront origin plus explicit local development', () => {
    expect(resolveStorefrontLoginOrigin()).toBe('http://127.0.0.1:3000');
    expect(resolveStorefrontLoginOrigin('https://www.zhudatuan.com')).toBe('https://www.zhudatuan.com');
    expect(resolveStorefrontLoginOrigin('http://127.0.0.1:3000', true)).toBe('http://127.0.0.1:3000');
    expect(() => resolveStorefrontLoginOrigin('https://example.com')).toThrow('不在允许清单');
    expect(() => resolveStorefrontLoginOrigin('http://127.0.0.1:3001')).toThrow('不在允许清单');
  });

  it('builds a credential-free login URL for top-level POST', () => {
    const action = buildCredentialLoginAction(resolveStorefrontLoginOrigin('https://www.zhudatuan.com'));

    expect(action).toBe('https://www.zhudatuan.com/api/v1/auth/login?redirect=%2F');
    expect(action).not.toContain('username');
    expect(action).not.toContain('password');
  });

  it('fails closed when more than one usable membership needs server-side selection', () => {
    expect(
      requiresAuthoritativeMembershipSelection([
        { id: 'one', target: 'storefront', status: 'active', enterpriseName: 'A', storeName: 'A', roleName: 'A', dataScope: 'A' },
        { id: 'two', target: 'admin', status: 'invited', enterpriseName: 'B', storeName: 'B', roleName: 'B', dataScope: 'B' },
      ])
    ).toBe(true);
    expect(requiresAuthoritativeMembershipSelection([{ id: 'one', target: 'storefront', status: 'active', enterpriseName: 'A', storeName: 'A', roleName: 'A', dataScope: 'A' }])).toBe(false);
  });

  it('builds one relocatable artifact with accounts-domain metadata', () => {
    const viteConfig = readFileSync(new URL('../../vite.config.ts', import.meta.url), 'utf8');
    const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    const manifest = readFileSync(new URL('../../public/brand/site.webmanifest', import.meta.url), 'utf8');

    expect(viteConfig).toContain("base: command === 'build' ? './' : '/'");
    expect(html).toContain('https://accounts.zhudatuan.com/');
    // The manifest lives in brand/, so ../ resolves to either the accounts
    // root or the optional /login/ mount without hard-coding either path.
    expect(JSON.parse(manifest)).toMatchObject({ start_url: '../', scope: '../' });
  });

  it('contains all 25 requested accounts with one active membership each', () => {
    const usernames = ['buyer', 'seller', 'ops', 'cs', 'admin'].flatMap((prefix) => Array.from({ length: 5 }, (_, index) => `${prefix}${String(index + 1).padStart(3, '0')}`));

    for (const username of usernames) {
      expect(TEST_ACCOUNT_MEMBERSHIPS[username]).toHaveLength(1);
      expect(TEST_ACCOUNT_MEMBERSHIPS[username][0].status).toBe('active');
    }
  });

  it('accepts a roster account and rejects former universal passwords', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ authorization: { membershipId: 'membership-test-buyer-001', target: 'storefront' } }), { status: 200, headers: { 'content-type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: '账号或密码不正确' } }), { status: 401, headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const accepted = await loginWithPassword('buyer001', '123456');
    expect(accepted).toMatchObject({ identifier: 'buyer001', memberships: [{ id: 'membership-test-buyer-001', target: 'storefront' }] });
    expect(accepted).not.toHaveProperty('preAuthToken');

    const rejected = loginWithPassword('not-an-account', 'password123');
    await expect(rejected).rejects.toThrow('账号或密码不正确');
  });

  it('fails closed for unfinished invitation and step-up services', async () => {
    await expect(acceptInvitation()).rejects.toThrow('不会模拟授权成功');
    await expect(verifyStepUp()).rejects.toThrow('不会接受固定口令');
  });

  it('matches the server policy of ten failures in fifteen minutes', async () => {
    const identifier = `lockout-${Date.now()}`;
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    for (let attempt = 0; attempt < MAX_LOGIN_FAILURES - 1; attempt += 1) {
      await reportLoginFailure(identifier, 'test failure');
      expect(getLockoutState(identifier).isLocked).toBe(false);
    }

    await reportLoginFailure(identifier, 'test failure');
    expect(getLockoutState(identifier)).toMatchObject({ isLocked: true, failedAttempts: MAX_LOGIN_FAILURES });
  });
});
