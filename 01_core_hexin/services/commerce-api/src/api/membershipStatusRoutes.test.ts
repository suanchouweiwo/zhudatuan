import { describe, expect, it, vi } from 'vitest';
import type { Membership } from '@smart-wing/api-contract';
import { handleMembershipStatus } from './membershipStatusRoutes';
import type { AuthorizationContext } from './types';

const membership: Membership = {
  id: 'membership-owner', memberId: 'member-owner', target: 'admin', status: 'active', roleIds: ['role-owner'], permissions: [],
  context: { tenantId: 'tenant-a', enterpriseId: 'enterprise-a', mallId: 'mall-a', userId: 'user-owner' },
  scopeBindings: [{ kind: 'tenant', resourceId: 'tenant-a' }], expiresAt: null, authzVersion: 3,
};
const authorization: AuthorizationContext = {
  tenantId: 'tenant-a', enterpriseId: 'enterprise-a', mallId: 'mall-a', mallCode: 'MALL_A', userId: 'user-owner',
  employeeNo: 'OWNER', roles: membership.roleIds, permissions: [], membership, stepUpAt: null,
};

describe('membership status routes', () => {
  it('does not let the current session disable itself', async () => {
    const fetchRpc = vi.spyOn(globalThis, 'fetch');
    const response = await handleMembershipStatus(
      new Request('https://smart.example/api/v1/admin/memberships/membership-owner/status', { method: 'PUT' }),
      {}, authorization, 'membership-owner', 'self-status',
    );
    expect(response.status).toBe(409);
    expect(fetchRpc).not.toHaveBeenCalled();
    fetchRpc.mockRestore();
  });
});
