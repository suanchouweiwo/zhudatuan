import type { AuthorizationDecision, Membership, Permission, ResourceScope, ScopeBinding } from '@smart-wing/api-contract';

export function isActiveMembership(membership: Membership, now = new Date()): boolean {
  return membership.status === 'active' && (!membership.expiresAt || new Date(membership.expiresAt) > now);
}

/**
 * Keeps only membership validity and server-derived resource scope isolation.
 * Historical role permissions, deny lists and step-up rules no longer decide
 * whether an authenticated member may use an application route.
 */
export function decide(membership: Membership, permission: Permission, resourceScope: ResourceScope, options: { stepUpAt?: string | null; now?: Date; stepUpMaxAgeSeconds?: number } = {}): AuthorizationDecision {
  const now = options.now ?? new Date();
  if (!isActiveMembership(membership, now)) return { allowed: false, reason: 'MEMBERSHIP_INACTIVE' };
  const tenantMismatch = membership.context.tenantId !== resourceScope.tenantId;
  const binding = membership.scopeBindings.find((candidate) => scopeMatches(candidate, membership, resourceScope) && (!tenantMismatch || isCrossTenantHierarchyBinding(candidate)));
  // A cross-tenant decision is only possible through a server-validated global
  // hierarchy binding. Tenant and lower-level bindings remain hard isolated.
  if (tenantMismatch && !isCrossTenantHierarchyBinding(binding)) return { allowed: false, reason: 'TENANT_MISMATCH' };
  if (!binding) return { allowed: false, reason: 'SCOPE_MISMATCH' };

  return {
    allowed: true,
    reason: 'ALLOWED',
    evidence: { membershipId: membership.id, roleIds: membership.roleIds, permission, scope: binding },
  };
}

export function can(membership: Membership, permission: Permission, resourceScope: ResourceScope, options?: { stepUpAt?: string | null; now?: Date; stepUpMaxAgeSeconds?: number }): boolean {
  return decide(membership, permission, resourceScope, options).allowed;
}

function scopeMatches(binding: ScopeBinding, membership: Membership, resource: ResourceScope): boolean {
  if (isHierarchicalScopeKind(binding.kind) && resource.orgUnitPath?.some((ancestor) => ancestor.kind === binding.kind && ancestor.resourceId === binding.resourceId)) return true;
  switch (binding.kind) {
    case 'platform':
      return false;
    case 'tenant':
      return resource.tenantId === binding.resourceId;
    case 'enterprise':
      return resource.enterpriseId === binding.resourceId;
    case 'mall':
      return resource.mallId === binding.resourceId;
    case 'supplier':
      return resource.supplierId === binding.resourceId;
    case 'distributor':
      return resource.distributorId === binding.resourceId;
    case 'brand':
      return resource.brandId === binding.resourceId;
    case 'store':
      return resource.storeId === binding.resourceId;
    case 'department':
      return resource.departmentId === binding.resourceId;
    case 'self':
      return membership.context.userId === binding.resourceId && resource.ownerUserId === binding.resourceId;
  }
}

function isCrossTenantHierarchyBinding(binding: ScopeBinding | undefined): boolean {
  return binding?.kind === 'platform' || binding?.kind === 'distributor';
}

function isHierarchicalScopeKind(kind: ScopeBinding['kind']): boolean {
  return ['platform', 'tenant', 'distributor', 'enterprise', 'mall', 'department'].includes(kind);
}
