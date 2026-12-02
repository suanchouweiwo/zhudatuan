import type { Scope } from '@shop/authz';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { Actor } from './AccessContext';
import { PgGovernanceResolver } from './GovernanceResolver';

const RESOLVED_AT = new Date('2026-09-02T05:30:00.000Z');
const ACTOR: Actor = Object.freeze({
  id: 'principal:successor-owner', session: 'session:owner', membership: 'membership:successor-owner',
  credentialVersion: 3, accessVersion: 7, target: 'console', assurance: { level: 2 },
});
const MEMBERSHIP = Object.freeze({ id: ACTOR.membership, active: true, accessVersion: 7, denies: [], grants: [] });

describe('PgGovernanceResolver canonical Owner identity', () => {
  it.each([
    ['platform', 'organization-platform-root', 'organization-platform-root'],
    ['tenant', 'tenant-zhudatuan', 'tenant-zhudatuan'],
    ['self', ACTOR.id, `self:${ACTOR.id}`],
    ['owner', 'member:successor-owner', 'member:successor-owner'],
  ] as const)('keeps the exact Owner identity under %s scope', async (kind, id, storageId) => {
    const query = vi.fn().mockResolvedValue({ rows: [row(kind, id, storageId, true)] });
    const resolver = new PgGovernanceResolver({ query } as never);

    await expect(resolver.resolve(ACTOR, MEMBERSHIP, scope(kind, id))).resolves.toMatchObject({
      governanceLevel: 'owner', isExactOwner: true,
      actorMembershipId: ACTOR.membership, actorPrincipalId: ACTOR.id,
      ownerMembershipId: ACTOR.membership,
      scope: { kind, semanticId: id, storageId },
    });
    expect(query).toHaveBeenCalledWith(expect.stringContaining('access.resolve_authoritative_governance($1,$2,$3,$4)'),
      [ACTOR.membership, ACTOR.id, kind, id]);
  });

  it('never promotes an ordinary operator from its scope encoding', async () => {
    const query = vi.fn().mockResolvedValue({ rows: [row('tenant', 'tenant-zhudatuan', 'tenant-zhudatuan', false)] });
    const resolver = new PgGovernanceResolver({ query } as never);

    await expect(resolver.resolve(ACTOR, MEMBERSHIP, scope('tenant', 'tenant-zhudatuan'))).resolves.toMatchObject({
      governanceLevel: 'administrator', isExactOwner: false,
    });
  });

  it('projects the database-backed senior administrator level without treating it as Owner', async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{
      ...row('tenant', 'tenant-zhudatuan', 'tenant-zhudatuan', false),
      governance_level: 'senior_administrator',
    }] });
    const resolver = new PgGovernanceResolver({ query } as never);

    await expect(resolver.resolve(ACTOR, MEMBERSHIP, scope('tenant', 'tenant-zhudatuan'))).resolves.toMatchObject({
      governanceLevel: 'senior_administrator', isExactOwner: false,
      ownerMembershipId: 'membership:real-owner',
    });
  });

  it('projects the authoritative Owner principal onto a node operator membership without making it exact', async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{
      ...row('mall', 'mall:one', 'mall:one', false),
      governance_level: 'owner',
    }] });
    const resolver = new PgGovernanceResolver({ query } as never);

    await expect(resolver.resolve(ACTOR, MEMBERSHIP, scope('mall', 'mall:one'))).resolves.toMatchObject({
      governanceLevel: 'owner', isExactOwner: false,
      ownerMembershipId: 'membership:real-owner',
    });
  });

  it('fails closed when the database identity does not match the authenticated actor', async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{ ...row('self', ACTOR.id, `self:${ACTOR.id}`, true), actor_principal_id: 'principal:other' }] });
    const resolver = new PgGovernanceResolver({ query } as never);

    await expect(resolver.resolve(ACTOR, MEMBERSHIP, scope('self', ACTOR.id))).rejects.toThrow('GOVERNANCE_CONTEXT_MISMATCH');
  });
});

describe('governance identity inference audit', () => {
  it('keeps node Owner projection principal-based while preserving exact ownership', async () => {
    const source = await readFile(join(process.cwd(),
      '../../../02_platform_pingtai/database/supabase/migrations/20260911170000_project_authoritative_owner_to_node_console.sql'), 'utf8');

    expect(source).toContain("actor_membership.client='operator'");
    expect(source).toContain('authoritative_owner.principal_id=resolved.actor_principal_id');
    expect(source).toContain('resolved.is_exact_owner');
    expect(source).toContain("governance.governance_level in('owner','senior_administrator')");
    expect(source).not.toContain('principal:zhudatuan:owner:ethan:v1');
    expect(source).not.toContain('node:zhudatuan:l0');
  });

  it('allows operator invitations to target the active mall beneath the tenant', async () => {
    const source = await readFile(join(process.cwd(),
      '../../../02_platform_pingtai/database/supabase/migrations/20260911180000_allow_node_mall_operator_invitations.sql'), 'utf8');

    expect(source).toContain('storefront_organization_id is not null');
    expect(source).toContain('closure.ancestor_id=member.invite.organization_id');
    expect(source).not.toMatch(/storefront_organization_id='mall-zhudatuan'/);
  });

  it('keeps identity and member business code free of duplicate Owner inference', async () => {
    const files = [
      'src/modules/identity/05_interface_jieru/http/IdentityOperations.ts',
      'src/modules/member/03_application_yingyong/MemberReadOperations.ts',
    ];
    for (const file of files) {
      const source = await readFile(join(process.cwd(), file), 'utf8');
      expect(source).not.toMatch(/role-platform-owner-v2|access\.platformowner|zhudatuan_owner_context|\/owner\/i/);
    }
  });

  it('keeps the senior role projection separate from Owner-only governance permissions', async () => {
    const source = await readFile(join(process.cwd(), '../../../02_platform_pingtai/database/supabase/migrations/20260902134000_senior_administrator_role.sql'), 'utf8');
    const publicationSource = await readFile(join(process.cwd(), '../../../02_platform_pingtai/database/contracts/publish.template.sql'), 'utf8');
    for (const permission of [
      'access.ownership.read', 'access.ownership.transfer', 'access.ownership.accept',
      'identity.registration.reset',
      'access.role.manage', 'access.scope.manage', 'capability.assignment.manage',
    ]) {
      expect(source).toContain(`'${permission}'`);
      expect(publicationSource).toContain(`'${permission}'`);
    }
    expect(source).toContain("assignment.role_id='role-senior-administrator-v1:'||actor_context.organization_id");
    expect(publicationSource).not.toContain('tenant-zhudatuan');
    expect(publicationSource).toContain("tenant.kind='tenant' and tenant.status='active'");
    expect(publicationSource).toContain("'role-senior-administrator-v1:'||tenant.id");
    expect(publicationSource).toContain("join capability.operation operation on operation.audience<>'public'");
    expect(publicationSource).toContain("join capability.capability capability on capability.id=operation.capability_id and capability.status='active'");
    expect(publicationSource).toContain("join access.permission permission on permission.code=operation.permission_code and permission.status='active'");
    expect(publicationSource).toContain("role.id='role-senior-administrator-v1:'||role.scope_id");
  });
});

function scope(kind: Scope['kind'], id: string): Scope {
  return { kind, id, ...(kind === 'tenant' ? { tenant: id } : {}), path: [] };
}

function row(kind: Scope['kind'], semanticId: string, storageId: string, exactOwner: boolean) {
  return {
    governance_level: exactOwner ? 'owner' : 'administrator', is_exact_owner: exactOwner,
    actor_membership_id: ACTOR.membership, actor_principal_id: ACTOR.id, organization_id: 'tenant-zhudatuan',
    owner_membership_id: exactOwner ? ACTOR.membership : 'membership:real-owner',
    scope_kind: kind, scope_semantic_id: semanticId, scope_storage_id: storageId,
    scope_organization_id: kind === 'self' || kind === 'owner' ? null : 'tenant-zhudatuan', resolved_at: RESOLVED_AT,
  } as const;
}
