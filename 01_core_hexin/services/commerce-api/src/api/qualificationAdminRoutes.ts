import { PERMISSIONS } from '@smart-wing/api-contract';
import type { Permission } from '@smart-wing/api-contract';
import { authorize } from './auth';
import { sha256 } from './crypto';
import { apiError, json, methodNotAllowed } from './http';
import { authorizationEvidence, invalidBody, readJsonBody } from './routerSupport';
import { callRpc } from './supabase';
import type { AuthorizationContext, WorkerEnv } from './types';

export async function handleQualificationCenter(request: Request, env: WorkerEnv, authorization: AuthorizationContext, requestId: string): Promise<Response> {
  if (request.method !== 'GET') return methodNotAllowed(['GET'], requestId);
  const hasMallScope = authorization.membership.scopeBindings.some(
    (binding) =>
      (binding.kind === 'mall' && binding.resourceId === authorization.mallId) ||
      (binding.kind === 'enterprise' && binding.resourceId === authorization.enterpriseId) ||
      (binding.kind === 'tenant' && binding.resourceId === authorization.tenantId) ||
      binding.kind === 'platform' ||
      binding.kind === 'distributor'
  );
  if (!hasMallScope) return apiError(403, 'FORBIDDEN', '当前管理员的数据范围不包含该商城', requestId);

  const center = await callRpc<Record<string, unknown>>(env, 'api_qualification_center', {
    p_tenant_id: authorization.tenantId,
    p_mall_id: authorization.mallId,
  });
  return json({ ...center, requestId });
}

export const CONFIG_PERMISSIONS: Record<QualificationConfigKind, Permission> = {
  catalog_pool: PERMISSIONS.commercialResourceManage,
  supplier_agreement: PERMISSIONS.commercialResourceManage,
  brand: PERMISSIONS.commercialResourceManage,
  store: PERMISSIONS.commercialResourceManage,
  city_zone: PERMISSIONS.entitlementManage,
  entitlement_policy: PERMISSIONS.entitlementManage,
  purchase_limit: PERMISSIONS.purchaseLimitManage,
};
export type QualificationConfigKind = 'catalog_pool' | 'supplier_agreement' | 'brand' | 'store' | 'city_zone' | 'entitlement_policy' | 'purchase_limit';
export type ConfigInput = { kind: QualificationConfigKind; entityId: string | null; expectedVersion: number; payload: Record<string, unknown>; reason: string };

export async function handleQualificationConfig(request: Request, env: WorkerEnv, authorization: AuthorizationContext, requestId: string): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed(['POST'], requestId);
  const body = await readJsonBody(request);
  if (!body.ok) return invalidBody(body.tooLarge, requestId);
  const input = parseConfigInput(body.value);
  if (!input) return apiError(422, 'QUALIFICATION_CONFIG_INVALID', '配置内容、版本或变更原因无效', requestId);
  const decision = authorize(authorization, CONFIG_PERMISSIONS[input.kind]);
  const idempotencyKey = request.headers.get('idempotency-key');
  if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 120) {
    return apiError(400, 'IDEMPOTENCY_KEY_REQUIRED', '保存配置必须提供有效的 Idempotency-Key', requestId);
  }
  const result = await persistQualificationConfig(request, env, authorization, requestId, input, decision, idempotencyKey);
  const approvalRequired = result.approvalRequired === true;
  return json({ ...result, requestId }, { status: approvalRequired ? 202 : input.entityId ? 200 : 201 });
}

export async function persistQualificationConfig(
  request: Request,
  env: WorkerEnv,
  authorization: AuthorizationContext,
  requestId: string,
  input: ConfigInput,
  decision = authorize(authorization, CONFIG_PERMISSIONS[input.kind]),
  idempotencyKey = request.headers.get('idempotency-key') ?? ''
): Promise<Record<string, unknown>> {
  const shared = {
    p_tenant_id: authorization.tenantId,
    p_enterprise_id: authorization.enterpriseId,
    p_mall_id: authorization.mallId,
    p_actor_user_id: authorization.userId,
    p_actor_membership_id: authorization.membership.id,
    p_kind: input.kind,
    p_entity_id: input.entityId ?? '',
    p_expected_version: input.expectedVersion,
    p_payload: input.payload,
    p_reason: input.reason,
  };
  const requestHash = await sha256(JSON.stringify(input));
  if (input.payload.status !== 'draft') {
    const preview = await callRpc<Record<string, unknown>>(env, 'api_qualification_change_preview', {
      p_tenant_id: authorization.tenantId,
      p_enterprise_id: authorization.enterpriseId,
      p_mall_id: authorization.mallId,
      p_kind: input.kind,
      p_entity_id: input.entityId ?? '',
      p_payload: input.payload,
    });
    if (preview.requiresApproval === true) {
      return callRpc<Record<string, unknown>>(env, 'api_request_qualification_change', {
        ...shared,
        p_idempotency_key: idempotencyKey,
        p_request_hash: requestHash,
        p_request_id: requestId,
        p_user_agent: (request.headers.get('user-agent') ?? '').slice(0, 300),
        p_granted_via: authorizationEvidence(authorization, decision),
      });
    }
  }
  return callRpc<Record<string, unknown>>(env, 'api_apply_qualification_config', {
    ...shared,
    p_idempotency_key: idempotencyKey,
    p_request_hash: requestHash,
    p_request_id: requestId,
    p_user_agent: (request.headers.get('user-agent') ?? '').slice(0, 300),
    p_granted_via: authorizationEvidence(authorization, decision),
  });
}

export function parseConfigInput(value: unknown): ConfigInput | null {
  if (!isRecord(value) || typeof value.kind !== 'string' || !(value.kind in CONFIG_PERMISSIONS) || !isRecord(value.payload)) return null;
  const expectedVersion = value.expectedVersion;
  const entityId = value.entityId == null ? null : typeof value.entityId === 'string' ? value.entityId.trim() : '';
  const reason = typeof value.reason === 'string' ? value.reason.trim() : '';
  const status = value.payload.status;
  if (!Number.isSafeInteger(expectedVersion) || (expectedVersion as number) < 0 || (entityId !== null && (!entityId || entityId.length > 180))) return null;
  if (reason.length < 4 || reason.length > 500 || !['draft', 'active', 'disabled'].includes(String(status))) return null;
  return { kind: value.kind as QualificationConfigKind, entityId, expectedVersion: expectedVersion as number, payload: value.payload, reason };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
