import type { MembershipAccess, Scope } from '@shop/authz';
import { describe, expect, it, vi } from 'vitest';
import { AccessPipeline } from './AccessPipeline';

const actor = Object.freeze({
  id: 'actor:one', account: 'account:one', realm: 'realm:one', membershipClient: 'operator' as const,
  governanceOrganization: 'organization:one', session: 'session:one', membership: 'membership:one',
  credentialVersion: 1, accessVersion: 9, target: 'console' as const, assurance: { level: 1 },
});
const scope: Scope = Object.freeze({ kind: 'tenant', id: 'tenant:one', tenant: 'tenant:one', path: [] });
const membership: MembershipAccess = Object.freeze({ id: actor.membership, active: true, accessVersion: 3, denies: [], grants: [] });

function fixture(resolvedMembership: MembershipAccess = membership) {
  const pipeline = new AccessPipeline(
    { resolve: vi.fn().mockResolvedValue(actor) },
    { resolve: vi.fn().mockResolvedValue(resolvedMembership) },
    { resolve: vi.fn().mockResolvedValue(scope) },
    { resolve: vi.fn().mockResolvedValue([]) },
  );
  return { pipeline };
}

describe('AccessPipeline authenticated scope', () => {
  it('keeps session membership and tenant scope without permission gates', async () => {
    const current = fixture();
    const access = await current.pipeline.authorize({}, 'finance.withdrawals.create', 'finance.withdrawal.create');
    expect(access).toMatchObject({ actor, membership, scope, accessVersion: membership.accessVersion, capabilities: [] });
  });

  it('still rejects an inactive membership', async () => {
    const current = fixture({ ...membership, active: false });
    await expect(current.pipeline.authorize({}, 'member.profile.read', 'member.profile.read')).rejects.toMatchObject({ code: 'MEMBERSHIP_INACTIVE' });
  });

  it('still rejects a membership that does not match the authenticated session', async () => {
    const current = fixture({ ...membership, id: 'membership:other' });
    await expect(current.pipeline.authorize({}, 'member.profile.read', 'member.profile.read')).rejects.toMatchObject({ code: 'MEMBERSHIP_INACTIVE' });
  });
});
