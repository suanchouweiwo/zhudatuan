import type { VersionedRef } from './SflNodeKernel';

export const SFL_HOSTED_NODE_SHADOW_RUNTIME_SCHEMA_VERSION =
  'sfl.hosted-node-shadow-runtime.v1' as const;

export interface HostedShadowArtifactContract {
  readonly identity_source: 'sealed_l1_storefront_release';
  readonly source_manifest_ref: VersionedRef;
  readonly build_count: 1;
  readonly source_tree_copy_count: 0;
  readonly node_specific_build_count: 0;
  readonly require_same_source_sha: true;
  readonly require_same_artifact_digest: true;
  readonly require_same_release_bytes: true;
}

export interface HostedShadowReleasePointers {
  readonly source_current_ref: VersionedRef;
  readonly target_current_ref: VersionedRef;
  readonly target_previous_ref: VersionedRef;
}

export interface HostedShadowActivationConstraints {
  readonly no_public_dns_change: true;
  readonly no_caddy_change: true;
  readonly no_production_pointer_change: true;
  readonly require_exact_shadow_host: true;
  readonly require_server_authoritative_context: true;
  readonly forbid_client_authority: true;
}

export interface SflHostedNodeShadowRuntimePlan {
  readonly schema_version: typeof SFL_HOSTED_NODE_SHADOW_RUNTIME_SCHEMA_VERSION;
  readonly plan_id: string;
  readonly plan_version: string;
  readonly candidate_ref: string;
  readonly lifecycle_status: 'runtime_candidate';
  readonly traffic_status: 'shadow';
  readonly production_apply_allowed: false;
  readonly source_node_id: string;
  readonly target_node_id: string;
  readonly realm_ref: VersionedRef;
  readonly mall_id: string;
  readonly data_scope_ref: VersionedRef;
  readonly public_host: string;
  readonly shadow_host: string;
  readonly public_owner_node_id: string;
  readonly shadow_owner_node_id: string;
  readonly runtime_instance_id: string;
  readonly runtime_config_ref: VersionedRef;
  readonly artifact_contract: HostedShadowArtifactContract;
  readonly release_pointers: HostedShadowReleasePointers;
  readonly activation_constraints: HostedShadowActivationConstraints;
}

export interface HostedShadowContext {
  readonly host: string;
  readonly traffic_status: 'shadow';
  readonly node_id: string;
  readonly realm_ref: VersionedRef;
  readonly mall_id: string;
  readonly data_scope_ref: VersionedRef;
  readonly runtime_instance_id: string;
  readonly runtime_config_ref: VersionedRef;
}

const PLAN_KEYS = [
  'schema_version', 'plan_id', 'plan_version', 'candidate_ref', 'lifecycle_status', 'traffic_status',
  'production_apply_allowed', 'source_node_id', 'target_node_id', 'realm_ref', 'mall_id',
  'data_scope_ref', 'public_host', 'shadow_host', 'public_owner_node_id', 'shadow_owner_node_id',
  'runtime_instance_id', 'runtime_config_ref', 'artifact_contract', 'release_pointers',
  'activation_constraints',
] as const;
const ARTIFACT_KEYS = [
  'identity_source', 'source_manifest_ref', 'build_count', 'source_tree_copy_count',
  'node_specific_build_count', 'require_same_source_sha', 'require_same_artifact_digest',
  'require_same_release_bytes',
] as const;
const POINTER_KEYS = ['source_current_ref', 'target_current_ref', 'target_previous_ref'] as const;
const CONSTRAINT_KEYS = [
  'no_public_dns_change', 'no_caddy_change', 'no_production_pointer_change',
  'require_exact_shadow_host', 'require_server_authoritative_context', 'forbid_client_authority',
] as const;
const REF_KEYS = ['ref', 'version'] as const;

export function parseSflHostedNodeShadowRuntimePlan(value: unknown): SflHostedNodeShadowRuntimePlan {
  const source = exactRecord(value, PLAN_KEYS, 'SFL_HOSTED_SHADOW_RUNTIME_PLAN_INVALID');
  if (source.schema_version !== SFL_HOSTED_NODE_SHADOW_RUNTIME_SCHEMA_VERSION) {
    throw new Error('SFL_HOSTED_SHADOW_RUNTIME_SCHEMA_INVALID');
  }
  if (source.lifecycle_status !== 'runtime_candidate' || source.traffic_status !== 'shadow'
    || source.production_apply_allowed !== false) {
    throw new Error('SFL_HOSTED_SHADOW_RUNTIME_LIFECYCLE_INVALID');
  }

  const sourceNodeId = text(source.source_node_id, 'source_node_id');
  const targetNodeId = text(source.target_node_id, 'target_node_id');
  const publicOwner = text(source.public_owner_node_id, 'public_owner_node_id');
  const shadowOwner = text(source.shadow_owner_node_id, 'shadow_owner_node_id');
  if (sourceNodeId === targetNodeId || publicOwner !== sourceNodeId || shadowOwner !== targetNodeId) {
    throw new Error('SFL_HOSTED_SHADOW_RUNTIME_OWNER_INVALID');
  }

  const publicHost = host(source.public_host, 'public_host');
  const shadowHost = host(source.shadow_host, 'shadow_host');
  if (publicHost === shadowHost || !shadowHost.endsWith('.invalid')) {
    throw new Error('SFL_HOSTED_SHADOW_RUNTIME_HOST_BOUNDARY_INVALID');
  }

  return Object.freeze({
    schema_version: SFL_HOSTED_NODE_SHADOW_RUNTIME_SCHEMA_VERSION,
    plan_id: text(source.plan_id, 'plan_id'),
    plan_version: semanticVersion(source.plan_version),
    candidate_ref: text(source.candidate_ref, 'candidate_ref'),
    lifecycle_status: 'runtime_candidate',
    traffic_status: 'shadow',
    production_apply_allowed: false,
    source_node_id: sourceNodeId,
    target_node_id: targetNodeId,
    realm_ref: ref(source.realm_ref, 'realm_ref'),
    mall_id: text(source.mall_id, 'mall_id'),
    data_scope_ref: ref(source.data_scope_ref, 'data_scope_ref'),
    public_host: publicHost,
    shadow_host: shadowHost,
    public_owner_node_id: publicOwner,
    shadow_owner_node_id: shadowOwner,
    runtime_instance_id: text(source.runtime_instance_id, 'runtime_instance_id'),
    runtime_config_ref: ref(source.runtime_config_ref, 'runtime_config_ref'),
    artifact_contract: artifactContract(source.artifact_contract),
    release_pointers: releasePointers(source.release_pointers),
    activation_constraints: activationConstraints(source.activation_constraints),
  });
}

export function resolveHostedShadowContext(
  plan: SflHostedNodeShadowRuntimePlan,
  requestHost: string,
): HostedShadowContext {
  const selectedHost = requestHostName(requestHost);
  if (selectedHost !== plan.shadow_host) throw new Error(`SFL_HOSTED_SHADOW_HOST_UNKNOWN:${selectedHost}`);
  return Object.freeze({
    host: selectedHost,
    traffic_status: 'shadow',
    node_id: plan.target_node_id,
    realm_ref: plan.realm_ref,
    mall_id: plan.mall_id,
    data_scope_ref: plan.data_scope_ref,
    runtime_instance_id: plan.runtime_instance_id,
    runtime_config_ref: plan.runtime_config_ref,
  });
}

function artifactContract(value: unknown): HostedShadowArtifactContract {
  const source = exactRecord(value, ARTIFACT_KEYS, 'SFL_HOSTED_SHADOW_ARTIFACT_CONTRACT_INVALID');
  if (source.identity_source !== 'sealed_l1_storefront_release' || source.build_count !== 1
    || source.source_tree_copy_count !== 0 || source.node_specific_build_count !== 0
    || source.require_same_source_sha !== true || source.require_same_artifact_digest !== true
    || source.require_same_release_bytes !== true) {
    throw new Error('SFL_HOSTED_SHADOW_ARTIFACT_INHERITANCE_INVALID');
  }
  return Object.freeze({
    identity_source: 'sealed_l1_storefront_release',
    source_manifest_ref: ref(source.source_manifest_ref, 'artifact_contract.source_manifest_ref'),
    build_count: 1,
    source_tree_copy_count: 0,
    node_specific_build_count: 0,
    require_same_source_sha: true,
    require_same_artifact_digest: true,
    require_same_release_bytes: true,
  });
}

function releasePointers(value: unknown): HostedShadowReleasePointers {
  const source = exactRecord(value, POINTER_KEYS, 'SFL_HOSTED_SHADOW_POINTERS_INVALID');
  const pointers = Object.freeze({
    source_current_ref: ref(source.source_current_ref, 'release_pointers.source_current_ref'),
    target_current_ref: ref(source.target_current_ref, 'release_pointers.target_current_ref'),
    target_previous_ref: ref(source.target_previous_ref, 'release_pointers.target_previous_ref'),
  });
  const uniquePointers = Object.values(pointers).map(({ ref: pointer }) => pointer);
  if (new Set(uniquePointers).size !== uniquePointers.length) {
    throw new Error('SFL_HOSTED_SHADOW_POINTER_AMBIGUOUS');
  }
  return pointers;
}

function activationConstraints(value: unknown): HostedShadowActivationConstraints {
  const source = exactRecord(value, CONSTRAINT_KEYS, 'SFL_HOSTED_SHADOW_CONSTRAINTS_INVALID');
  if (CONSTRAINT_KEYS.some((key) => source[key] !== true)) {
    throw new Error('SFL_HOSTED_SHADOW_CONSTRAINTS_UNSAFE');
  }
  return Object.freeze(Object.fromEntries(CONSTRAINT_KEYS.map((key) => [key, true]))) as unknown as HostedShadowActivationConstraints;
}

function requestHostName(value: string): string {
  const selected = text(value, 'request_host').toLowerCase();
  const parts = selected.split(':');
  if (parts.length > 2 || (parts.length === 2 && !/^[1-9][0-9]{0,4}$/.test(parts[1]))) {
    throw new Error('SFL_HOSTED_SHADOW_REQUEST_HOST_INVALID');
  }
  return host(parts[0], 'request_host');
}

function host(value: unknown, field: string): string {
  const selected = text(value, field).toLowerCase();
  if (selected !== value || !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(selected)) {
    throw new Error(`SFL_HOSTED_SHADOW_HOST_INVALID:${field}`);
  }
  return selected;
}

function ref(value: unknown, field: string): VersionedRef {
  const source = exactRecord(value, REF_KEYS, `SFL_HOSTED_SHADOW_REFERENCE_INVALID:${field}`);
  return Object.freeze({ ref: text(source.ref, `${field}.ref`), version: text(source.version, `${field}.version`) });
}

function semanticVersion(value: unknown): string {
  const selected = text(value, 'plan_version');
  if (!/^[1-9][0-9]*\.[0-9]+\.[0-9]+$/.test(selected)) throw new Error('SFL_HOSTED_SHADOW_PLAN_VERSION_INVALID');
  return selected;
}

function text(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`SFL_HOSTED_SHADOW_FIELD_INVALID:${field}`);
  return value.trim();
}

function exactRecord<const Keys extends readonly string[]>(
  value: unknown,
  keys: Keys,
  error: string,
): Record<Keys[number], unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error(error);
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) throw new Error(error);
  return value as Record<Keys[number], unknown>;
}
