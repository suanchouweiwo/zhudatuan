import { describe, expect, it } from 'vitest';
import { trustedIdentityEntryHost, trustedPeerAddress } from './NodeServer';

describe('trusted peer address', () => {
  it('accepts Caddy client identity only from the local reverse proxy', () => {
    expect(trustedPeerAddress('203.0.113.8', '127.0.0.1')).toBe('203.0.113.8');
    expect(trustedPeerAddress('2001:db8::8', '::1')).toBe('2001:db8::8');
    expect(trustedPeerAddress('203.0.113.9', '::ffff:127.0.0.1')).toBe('203.0.113.9');
    expect(trustedPeerAddress('203.0.113.8', '198.51.100.2')).toBe('198.51.100.2');
  });

  it('rejects malformed and ambiguous forwarded values', () => {
    expect(trustedPeerAddress('not-an-ip', '127.0.0.1')).toBe('127.0.0.1');
    expect(trustedPeerAddress('203.0.113.8, 198.51.100.2', '127.0.0.1')).toBe('127.0.0.1');
    expect(trustedPeerAddress(['203.0.113.8', '203.0.113.9'], '127.0.0.1')).toBe('127.0.0.1');
    expect(trustedPeerAddress(undefined, undefined)).toBe('unknown');
  });
});

describe('trusted identity entry host', () => {
  it('preserves an L1 host only on a Cloudflare cross-zone Worker subrequest', () => {
    const trusted = {
      'cf-worker': 'hbbtzn.com',
      'cf-connecting-ip': '2a06:98c0:3600::103',
      'x-real-ip': '2a06:98c0:3600::103',
      'x-zdt-identity-entry-host': 'api.hbbtzn.com',
    };
    expect(trustedIdentityEntryHost(trusted, 'api.zhudatuan.com')).toBe('api.hbbtzn.com');
    expect(trustedIdentityEntryHost({ ...trusted, 'cf-worker': undefined }, 'api.zhudatuan.com'))
      .toBe('api.zhudatuan.com');
    expect(trustedIdentityEntryHost({ ...trusted, 'x-real-ip': '203.0.113.8' }, 'api.zhudatuan.com'))
      .toBe('api.zhudatuan.com');
    expect(trustedIdentityEntryHost({ ...trusted, 'cf-connecting-ip': '203.0.113.8' }, 'api.zhudatuan.com'))
      .toBe('api.hbbtzn.com');
    expect(trustedIdentityEntryHost({ ...trusted, 'x-real-ip': '203.0.113.8', 'cf-connecting-ip': '2a06:98c0:3600::103' }, 'api.zhudatuan.com'))
      .toBe('api.zhudatuan.com');
    expect(trustedIdentityEntryHost({ ...trusted, 'x-zdt-identity-entry-host': 'api.zhudatuan.com' }, 'api.zhudatuan.com'))
      .toBe('api.zhudatuan.com');
    expect(trustedIdentityEntryHost({ ...trusted, 'x-zdt-identity-entry-host': 'unknown.hbbtzn.com' }, 'api.zhudatuan.com'))
      .toBe('api.zhudatuan.com');
  });
});
