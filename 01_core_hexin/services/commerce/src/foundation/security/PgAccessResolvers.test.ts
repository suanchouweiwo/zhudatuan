import { describe, expect, it, vi } from 'vitest';
import { PgMembershipResolver, PgSessionResolver } from './PgAccessResolvers';

describe('PgSessionResolver realm account projection', () => {
  it('projects the account and realm selected by the database session boundary', async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{
      actor_id: 'principal:shared', account_id: 'account:l11', realm_id: 'realm:l11',
      session_id: 'session:l11', membership_id: 'membership:l11', credential_version: 7,
      access_version: 3, target: 'console', assurance_level: 1, assurance_verified_at: null,
    }] });
    const resolver = new PgSessionResolver({ query } as never);

    await expect(resolver.resolve({ authorization: `Bearer ${'t'.repeat(32)}`, host: 'API.L11.Example.com:443' })).resolves.toMatchObject({
      id: 'principal:shared', account: 'account:l11', realm: 'realm:l11',
      session: 'session:l11', membership: 'membership:l11', credentialVersion: 7,
    });
    expect(query.mock.calls[0]?.[0]).toContain('actor_id,account_id,realm_id,session_id');
    expect(query.mock.calls[0]?.[0]).toContain('identity.resolve_session($1,$2)');
    expect(query.mock.calls[0]?.[1]?.[1]).toBe('api.l11.example.com');
  });
});

describe('PgMembershipResolver authorization time snapshot', () => {
  it('returns the database evaluation time with the resolved membership', async () => {
    const evaluatedAt = new Date('2026-08-30T00:00:00.501Z');
    const query = vi.fn().mockResolvedValue({
      rows: [{ id: 'membership:one', active: true, access_version: 7, denies: [], grants: [], evaluated_at: evaluatedAt }],
    });
    const resolver = new PgMembershipResolver({ query } as never);

    await expect(resolver.resolve('membership:one')).resolves.toMatchObject({
      access: { id: 'membership:one', accessVersion: 7 },
      evaluatedAt,
    });
    expect(query.mock.calls[0]?.[0]).toContain('clock_timestamp() evaluated_at');
  });

  it('fails closed when PostgreSQL does not return a valid decision time', async () => {
    const query = vi.fn().mockResolvedValue({
      rows: [{ id: 'membership:one', active: true, access_version: 1, denies: [], grants: [], evaluated_at: 'invalid' }],
    });
    const resolver = new PgMembershipResolver({ query } as never);

    await expect(resolver.resolve('membership:one')).rejects.toThrow('AUTHORIZATION_TIME_INVALID');
  });
});
