import { describe, expect, it } from 'vitest';
import { decide } from './index';
import type { Membership, ResourceScope } from '@smart-wing/api-contract';

const employee: Membership = {
  id: 'membership-employee',
  memberId: 'member-1',
  target: 'storefront',
  status: 'active',
  roleIds: ['employee'],
  context: { tenantId: 'tenant-a', enterpriseId: 'enterprise-a', mallId: 'mall-a', userId: 'user-a' },
  scopeBindings: [{ kind: 'self', resourceId: 'user-a' }],
  expiresAt: null,
  authzVersion: 1,
};

const ownOrder: ResourceScope = { tenantId: 'tenant-a', enterpriseId: 'enterprise-a', mallId: 'mall-a', ownerUserId: 'user-a' };

describe('authorization decisions', () => {
  it('allows an employee to read only their own order', () => {
    expect(decide(employee, ownOrder)).toMatchObject({ allowed: true, reason: 'ALLOWED' });
  });

  it('does not let enterprise context widen an employee self grant', () => {
    expect(decide(employee, { ...ownOrder, ownerUserId: 'user-b' })).toMatchObject({ allowed: false, reason: 'SCOPE_MISMATCH' });
  });

  it('supports reserved store and department scopes without widening them', () => {
    const storeOperator: Membership = {
      ...employee,
      target: 'admin',
      scopeBindings: [
        { kind: 'store', resourceId: 'store-a' },
        { kind: 'department', resourceId: 'department-a' },
      ],
    };
    expect(decide(storeOperator, { ...ownOrder, storeId: 'store-a' })).toMatchObject({ allowed: true });
    expect(decide(storeOperator, { ...ownOrder, storeId: 'store-b', departmentId: 'department-b' })).toMatchObject({ allowed: false, reason: 'SCOPE_MISMATCH' });
  });

  it('rejects a resource from another tenant before scope evaluation', () => {
    expect(decide(employee, { ...ownOrder, tenantId: 'tenant-b' })).toMatchObject({ allowed: false, reason: 'TENANT_MISMATCH' });
  });

  it('uses a server-derived organization path for ancestor scope inheritance', () => {
    const enterpriseOperator: Membership = {
      ...employee,
      target: 'admin',
      scopeBindings: [{ kind: 'enterprise', resourceId: 'enterprise-a' }],
    };
    const descendant: ResourceScope = {
      tenantId: 'tenant-a',
      mallId: 'mall-a',
      orgUnitPath: [
        { kind: 'platform', resourceId: 'org-platform-smart-wing' },
        { kind: 'tenant', resourceId: 'tenant-a' },
        { kind: 'distributor', resourceId: 'org-distributor-a' },
        { kind: 'enterprise', resourceId: 'enterprise-a' },
        { kind: 'mall', resourceId: 'mall-a' },
      ],
    };
    expect(decide(enterpriseOperator, descendant)).toMatchObject({ allowed: true, reason: 'ALLOWED' });
  });

  it('allows an explicit global hierarchy scope across tenant boundaries', () => {
    const platformOperator: Membership = {
      ...employee,
      target: 'admin',
      scopeBindings: [{ kind: 'platform', resourceId: 'org-platform-smart-wing' }],
    };
    const otherTenantResource: ResourceScope = {
      tenantId: 'tenant-b',
      mallId: 'mall-b',
      orgUnitPath: [
        { kind: 'platform', resourceId: 'org-platform-smart-wing' },
        { kind: 'tenant', resourceId: 'tenant-b' },
        { kind: 'enterprise', resourceId: 'enterprise-b' },
        { kind: 'mall', resourceId: 'mall-b' },
      ],
    };
    expect(decide(platformOperator, otherTenantResource)).toMatchObject({ allowed: true, reason: 'ALLOWED' });
  });

  it('selects the global grant when a lower grant also matches a cross-tenant path', () => {
    const platformOperator: Membership = {
      ...employee,
      target: 'admin',
      scopeBindings: [
        { kind: 'enterprise', resourceId: 'enterprise-b' },
        { kind: 'platform', resourceId: 'org-platform-smart-wing' },
      ],
    };
    expect(
      decide(platformOperator, {
        tenantId: 'tenant-b',
        orgUnitPath: [
          { kind: 'platform', resourceId: 'org-platform-smart-wing' },
          { kind: 'tenant', resourceId: 'tenant-b' },
          { kind: 'enterprise', resourceId: 'enterprise-b' },
        ],
      })
    ).toMatchObject({ allowed: true, reason: 'ALLOWED', evidence: { scope: { kind: 'platform' } } });
  });

  it('does not let an enterprise ancestor bypass the tenant boundary', () => {
    const enterpriseOperator: Membership = {
      ...employee,
      target: 'admin',
      scopeBindings: [{ kind: 'enterprise', resourceId: 'enterprise-b' }],
    };
    expect(
      decide(enterpriseOperator, {
        tenantId: 'tenant-b',
        orgUnitPath: [{ kind: 'enterprise', resourceId: 'enterprise-b' }],
      })
    ).toMatchObject({ allowed: false, reason: 'TENANT_MISMATCH' });
  });

  it('does not treat non-hierarchical path entries as supplier or self grants', () => {
    const operator: Membership = {
      ...employee,
      target: 'admin',
      scopeBindings: [{ kind: 'supplier', resourceId: 'supplier-a' }],
    };
    expect(
      decide(operator, {
        tenantId: 'tenant-a',
        orgUnitPath: [{ kind: 'supplier', resourceId: 'supplier-a' }],
      })
    ).toMatchObject({ allowed: false, reason: 'SCOPE_MISMATCH' });
  });

  it('accepts an active admin membership inside its mall boundary', () => {
    const operator: Membership = { ...employee, id: 'membership-admin', target: 'admin', scopeBindings: [{ kind: 'mall', resourceId: 'mall-a' }] };
    expect(decide(operator, ownOrder)).toMatchObject({ allowed: true, reason: 'ALLOWED' });
  });
});
