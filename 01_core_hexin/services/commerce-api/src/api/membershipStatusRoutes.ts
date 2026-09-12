import { apiError, json, methodNotAllowed } from './http';
import { invalidBody, readJsonBody } from './routerSupport';
import { callRpc } from './supabase';
import type { AuthorizationContext, WorkerEnv } from './types';

export async function handleMembershipStatus(request: Request, env: WorkerEnv, authorization: AuthorizationContext, membershipId: string, requestId: string): Promise<Response> {
  if (request.method !== 'PUT') return methodNotAllowed(['PUT'], requestId);
  if (membershipId === authorization.membership.id) return apiError(409, 'SELF_ACCESS_MUTATION_FORBIDDEN', '不能停用或移除自己的会员身份', requestId);
  const body = await readJsonBody(request);
  if (!body.ok) return invalidBody(body.tooLarge, requestId);
  const input = parseStatusInput(body.value);
  if (!input) return apiError(422, 'INVALID_MEMBERSHIP_STATUS_INPUT', '会员状态或变更原因无效', requestId);
  const result = await callRpc<Record<string, unknown>>(env, 'api_update_membership_status', {
    p_actor_membership_id: authorization.membership.id,
    p_actor_user_id: authorization.userId,
    p_tenant_id: authorization.tenantId,
    p_enterprise_id: authorization.enterpriseId,
    p_mall_id: authorization.mallId,
    p_target_membership_id: membershipId,
    p_status: input.status,
    p_reason: input.reason,
    p_request_id: requestId,
    p_user_agent: (request.headers.get('user-agent') ?? '').slice(0, 300),
    p_granted_via: { membershipId: authorization.membership.id },
  });
  return json({ ...result, requestId });
}

function parseStatusInput(value: unknown): { status: 'active' | 'suspended' | 'offboarded'; reason: string } | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (!['active', 'suspended', 'offboarded'].includes(String(row.status))) return null;
  const reason = typeof row.reason === 'string' ? row.reason.trim() : '';
  return reason.length >= 4 && reason.length <= 500
    ? { status: row.status as 'active' | 'suspended' | 'offboarded', reason }
    : null;
}
