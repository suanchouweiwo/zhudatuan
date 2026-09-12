import type { MembershipAccess, Scope } from '@shop/authz';
import { describe, expect, it, vi } from 'vitest';
import type { Actor } from './AccessContext';
import { AccessPipeline } from './AccessPipeline';

const actor: Actor = Object.freeze({
  id: 'actor:one', account: 'account:one', realm: 'realm:one', membershipClient: 'operator' as const,
  governanceOrganization: 'organization:one', session: 'session:one', membership: 'membership:one',
  credentialVersion: 1, accessVersion: 9, target: 'console' as const, assurance: { level: 1 },
});
const scope: Scope = Object.freeze({ kind: 'tenant', id: 'tenant:one', tenant: 'tenant:one', path: [] });
const membership: MembershipAccess = Object.freeze({
  id: actor.membership, active: true, accessVersion: 3, grants: [{ scope }],
});

function fixture(options: Readonly<{
  actor?: Actor;
  membership?: MembershipAccess;
  scope?: Scope;
}> = {}) {
  const pipeline = new AccessPipeline(
    { resolve: vi.fn().mockResolvedValue(options.actor ?? actor) },
    { resolve: vi.fn().mockResolvedValue(options.membership ?? membership) },
    { resolve: vi.fn().mockResolvedValue(options.scope ?? scope) },
  );
  return { pipeline };
}

describe('AccessPipeline authenticated scope', () => {
  it('keeps an authorized tenant scope without restoring permission gates', async () => {
    const current = fixture();
    const access = await current.pipeline.authorize({}, 'finance.withdrawals.create');
    expect(access).toMatchObject({ actor, membership, scope, accessVersion: membership.accessVersion });
  });

  it('allows a descendant of an authorized tenant scope', async () => {
    const mall: Scope = Object.freeze({
      kind: 'mall', id: 'mall:one', tenant: scope.id, path: [{ kind: 'tenant', id: scope.id }],
    });
    await expect(fixture({ scope: mall }).pipeline.authorize({}, 'access.center.read')).resolves.toMatchObject({ scope: mall });
  });

  it('rejects a resolved scope from another tenant', async () => {
    const foreign: Scope = Object.freeze({ kind: 'tenant', id: 'tenant:other', tenant: 'tenant:other', path: [] });
    await expect(fixture({ scope: foreign }).pipeline.authorize({}, 'finance.withdrawals.create'))
      .rejects.toMatchObject({ code: 'SCOPE_DENIED' });
  });

  it('rejects a resolved scope when the membership has no grants', async () => {
    await expect(fixture({ membership: { ...membership, grants: [] } }).pipeline.authorize({}, 'finance.withdrawals.create'))
      .rejects.toMatchObject({ code: 'SCOPE_DENIED' });
  });

  it('allows a platform grant to contain another tenant', async () => {
    const platform: Scope = Object.freeze({ kind: 'platform', id: 'organization-platform-root', path: [] });
    const foreign: Scope = Object.freeze({ kind: 'tenant', id: 'tenant:other', tenant: 'tenant:other', path: [] });
    const platformMembership: MembershipAccess = Object.freeze({ ...membership, grants: [{ scope: platform }] });
    await expect(fixture({ membership: platformMembership, scope: foreign }).pipeline.authorize({}, 'access.center.read'))
      .resolves.toMatchObject({ scope: foreign });
  });

  it('still rejects an inactive membership', async () => {
    const current = fixture({ membership: { ...membership, active: false } });
    await expect(current.pipeline.authorize({}, 'member.profile.read')).rejects.toMatchObject({ code: 'MEMBERSHIP_INACTIVE' });
  });

  it('still rejects a membership that does not match the authenticated session', async () => {
    const current = fixture({ membership: { ...membership, id: 'membership:other' } });
    await expect(current.pipeline.authorize({}, 'member.profile.read')).rejects.toMatchObject({ code: 'MEMBERSHIP_INACTIVE' });
  });

  it.each(['storefront', 'store', 'supplier'] as const)('rejects an operator operation for a %s session', async (target) => {
    const mismatchedActor: Actor = Object.freeze({ ...actor, target, membershipClient: target });
    await expect(fixture({ actor: mismatchedActor }).pipeline.authorize({}, 'access.center.read'))
      .rejects.toMatchObject({
        code: 'PERMISSION_DENIED',
        details: { reason: 'AUDIENCE_TARGET_MISMATCH', audience: 'operator', target },
      });
  });
});
