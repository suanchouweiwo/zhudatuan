import { decide } from '@smart-wing/authz';
import type { AuthorizationDecision, ResourceScope } from '@smart-wing/api-contract';
import { resolveMembershipRuntime } from './membershipContext';
import type { AuthorizationContext, WorkerEnv } from './types';

/**
 * Resolves exactly one membership bound into the host-only signed session.
 * The previous api_resolve_actor / header-based development path is retired:
 * authorization always starts with resolveMembershipContext on every request.
 */
export async function resolveAuthorizationContext(request: Request, env: WorkerEnv): Promise<AuthorizationContext | null> {
  const runtime = await resolveMembershipRuntime(request, env);
  return runtime?.authorization ?? null;
}

/**
 * Confirms that a server-resolved resource belongs to the active membership's
 * data boundary. Resource-specific routes load their target row first.
 */
export function authorize(context: AuthorizationContext, resourceScope: ResourceScope = contextResourceScope(context)): AuthorizationDecision {
  return decide(context.membership, resourceScope);
}

export function contextResourceScope(context: AuthorizationContext): ResourceScope {
  return {
    tenantId: context.tenantId,
    enterpriseId: context.enterpriseId,
    mallId: context.mallId,
    ownerUserId: context.userId,
  };
}
