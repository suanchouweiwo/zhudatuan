import type { VersionedRef } from './SflNodeKernel';

export const SFL_HOSTED_NODE_DOMAIN_ACTIVATION_SCHEMA_VERSION =
  'sfl.hosted-node-domain-activation.v1' as const;

export interface HostedDomainEndpoint {
  readonly owner_node_id: string;
  readonly binding_ref: VersionedRef;
  readonly application_ref: VersionedRef;
  readonly mall_id: string;
  readonly realm_ref: VersionedRef | null;
}

export interface HostedActivationArtifactGate {
  readonly identity_source: 'sealed_l1_storefront_release_at_apply';
  readonly source_current_ref: VersionedRef;
  readonly target_current_ref: VersionedRef;
  readonly target_previous_ref: VersionedRef;
  readonly require_same_release_target: true;
  readonly require_same_source_sha: true;
  readonly require_same_artifact_digest: true;
  readonly require_single_build: true;
}

export interface HostedActivationTransitionConstraints {
  readonly atomic_domain_and_application_binding: true;
  readonly no_dual_active_domain_owner: true;
  readonly no_unowned_domain_window: true;
  readonly preserve_application_id: true;
  readonly require_explicit_production_command: true;
}

export interface HostedActivationRollbackConstraints {
  readonly restore_source_owner_atomically: true;
  readonly preserve_h6_data: true;
  readonly preserve_h6_binding_history: true;
  readonly leave_l1_release_pointer_unchanged: true;
}

export interface HostedActivationNetworkConstraints {
  readonly preserve_public_host: true;
  readonly no_dns_change: true;
  readonly no_cdn_change: true;
  readonly no_caddy_change: true;
}

export interface SflHostedNodeDomainActivationPlan {
  readonly schema_version: typeof SFL_HOSTED_NODE_DOMAIN_ACTIVATION_SCHEMA_VERSION;
  readonly activation_id: string;
  readonly activation_version: string;
  readonly candidate_ref: string;
  readonly lifecycle_status: 'activation_prepared';
  readonly traffic_status: 'l1_active_h6_shadow';
  readonly execution_scope: 'local_atomic_proof';
  readonly production_apply_allowed: false;
  readonly domain: string;
  readonly source: HostedDomainEndpoint;
  readonly target: HostedDomainEndpoint;
  readonly artifact_gate: HostedActivationArtifactGate;
  readonly transition_constraints: HostedActivationTransitionConstraints;
  readonly rollback_constraints: HostedActivationRollbackConstraints;
  readonly network_constraints: HostedActivationNetworkConstraints;
}

export interface SealedHostedArtifactEvidence {
  readonly release_id: string;
  readonly source_sha: string;
  readonly immutable_artifact_digest: string;
  readonly source_release_target: string;
  readonly target_release_target: string;
  readonly build_count: 1;
  readonly source_tree_copy_count: 0;
  readonly node_specific_build_count: 0;
}

export interface HostedDomainActivationState {
  readonly generation: number;
  readonly domain: string;
  readonly status: 'L1_ACTIVE' | 'H6_ACTIVE';
  readonly active_owner_node_id: string;
  readonly active_binding_ref: VersionedRef;
  readonly application_ref: VersionedRef;
  readonly application_owner_node_id: string;
  readonly application_mall_id: string;
  readonly active_realm_ref: VersionedRef | null;
  readonly h6_traffic_status: 'shadow' | 'active';
  readonly h6_data_retained: true;
  readonly sealed_artifact: SealedHostedArtifactEvidence | null;
}

export interface HostedActiveDomainContext {
  readonly host: string;
  readonly node_id: string;
  readonly binding_ref: VersionedRef;
  readonly application_ref: VersionedRef;
  readonly mall_id: string;
  readonly realm_ref: VersionedRef | null;
}

const PLAN_KEYS = [
  'schema_version', 'activation_id', 'activation_version', 'candidate_ref', 'lifecycle_status',
  'traffic_status', 'execution_scope', 'production_apply_allowed', 'domain', 'source', 'target',
  'artifact_gate', 'transition_constraints', 'rollback_constraints', 'network_constraints',
] as const;
const ENDPOINT_KEYS = ['owner_node_id', 'binding_ref', 'application_ref', 'mall_id', 'realm_ref'] as const;
const ARTIFACT_GATE_KEYS = [
  'identity_source', 'source_current_ref', 'target_current_ref', 'target_previous_ref',
  'require_same_release_target', 'require_same_source_sha', 'require_same_artifact_digest',
  'require_single_build',
] as const;
const EVIDENCE_KEYS = [
  'release_id', 'source_sha', 'immutable_artifact_digest', 'source_release_target',
  'target_release_target', 'build_count', 'source_tree_copy_count', 'node_specific_build_count',
] as const;
const TRANSITION_KEYS = [
  'atomic_domain_and_application_binding', 'no_dual_active_domain_owner',
  'no_unowned_domain_window', 'preserve_application_id', 'require_explicit_production_command',
] as const;
const ROLLBACK_KEYS = [
  'restore_source_owner_atomically', 'preserve_h6_data', 'preserve_h6_binding_history',
  'leave_l1_release_pointer_unchanged',
] as const;
const NETWORK_KEYS = ['preserve_public_host', 'no_dns_change', 'no_cdn_change', 'no_caddy_change'] as const;
const REF_KEYS = ['ref', 'version'] as const;

export function parseSflHostedNodeDomainActivationPlan(value: unknown): SflHostedNodeDomainActivationPlan {
  const source = exactRecord(value, PLAN_KEYS, 'SFL_HOSTED_ACTIVATION_PLAN_INVALID');
  if (source.schema_version !== SFL_HOSTED_NODE_DOMAIN_ACTIVATION_SCHEMA_VERSION) {
    throw new Error('SFL_HOSTED_ACTIVATION_SCHEMA_INVALID');
  }
  if (source.lifecycle_status !== 'activation_prepared'
    || source.traffic_status !== 'l1_active_h6_shadow'
    || source.execution_scope !== 'local_atomic_proof'
    || source.production_apply_allowed !== false) {
    throw new Error('SFL_HOSTED_ACTIVATION_LIFECYCLE_INVALID');
  }

  const sourceEndpoint = endpoint(source.source, 'source', false);
  const targetEndpoint = endpoint(source.target, 'target', true);
  if (sourceEndpoint.owner_node_id === targetEndpoint.owner_node_id
    || sameRef(sourceEndpoint.binding_ref, targetEndpoint.binding_ref)
    || !sameRef(sourceEndpoint.application_ref, targetEndpoint.application_ref)
    || sourceEndpoint.mall_id === targetEndpoint.mall_id) {
    throw new Error('SFL_HOSTED_ACTIVATION_TRANSFER_INVALID');
  }

  return Object.freeze({
    schema_version: SFL_HOSTED_NODE_DOMAIN_ACTIVATION_SCHEMA_VERSION,
    activation_id: text(source.activation_id, 'activation_id'),
    activation_version: semanticVersion(source.activation_version),
    candidate_ref: text(source.candidate_ref, 'candidate_ref'),
    lifecycle_status: 'activation_prepared',
    traffic_status: 'l1_active_h6_shadow',
    execution_scope: 'local_atomic_proof',
    production_apply_allowed: false,
    domain: host(source.domain, 'domain'),
    source: sourceEndpoint,
    target: targetEndpoint,
    artifact_gate: artifactGate(source.artifact_gate),
    transition_constraints: trueRecord(
      source.transition_constraints,
      TRANSITION_KEYS,
      'SFL_HOSTED_ACTIVATION_TRANSITION_UNSAFE',
    ) as unknown as HostedActivationTransitionConstraints,
    rollback_constraints: trueRecord(
      source.rollback_constraints,
      ROLLBACK_KEYS,
      'SFL_HOSTED_ACTIVATION_ROLLBACK_UNSAFE',
    ) as unknown as HostedActivationRollbackConstraints,
    network_constraints: trueRecord(
      source.network_constraints,
      NETWORK_KEYS,
      'SFL_HOSTED_ACTIVATION_NETWORK_UNSAFE',
    ) as unknown as HostedActivationNetworkConstraints,
  });
}

export function parseSealedHostedArtifactEvidence(value: unknown): SealedHostedArtifactEvidence {
  const source = exactRecord(value, EVIDENCE_KEYS, 'SFL_HOSTED_ACTIVATION_ARTIFACT_EVIDENCE_INVALID');
  const sourceTarget = absolutePath(source.source_release_target, 'source_release_target');
  const targetTarget = absolutePath(source.target_release_target, 'target_release_target');
  if (sourceTarget !== targetTarget || source.build_count !== 1
    || source.source_tree_copy_count !== 0 || source.node_specific_build_count !== 0) {
    throw new Error('SFL_HOSTED_ACTIVATION_ARTIFACT_MISMATCH');
  }
  const sourceSha = text(source.source_sha, 'source_sha');
  const digest = text(source.immutable_artifact_digest, 'immutable_artifact_digest');
  if (!/^[0-9a-f]{40}$/.test(sourceSha) || !/^sha256:[0-9a-f]{64}$/.test(digest)) {
    throw new Error('SFL_HOSTED_ACTIVATION_ARTIFACT_IDENTITY_INVALID');
  }
  return Object.freeze({
    release_id: text(source.release_id, 'release_id'),
    source_sha: sourceSha,
    immutable_artifact_digest: digest,
    source_release_target: sourceTarget,
    target_release_target: targetTarget,
    build_count: 1,
    source_tree_copy_count: 0,
    node_specific_build_count: 0,
  });
}

export function createHostedDomainActivationState(
  plan: SflHostedNodeDomainActivationPlan,
): HostedDomainActivationState {
  return stateFromEndpoint(plan, plan.source, 1, 'L1_ACTIVE', 'shadow', null);
}

export function applyHostedDomainActivation(
  plan: SflHostedNodeDomainActivationPlan,
  current: HostedDomainActivationState,
  evidence: unknown,
): HostedDomainActivationState {
  assertState(plan, current, 'L1_ACTIVE');
  const sealed = parseSealedHostedArtifactEvidence(evidence);
  return stateFromEndpoint(plan, plan.target, current.generation + 1, 'H6_ACTIVE', 'active', sealed);
}

export function rollbackHostedDomainActivation(
  plan: SflHostedNodeDomainActivationPlan,
  current: HostedDomainActivationState,
): HostedDomainActivationState {
  assertState(plan, current, 'H6_ACTIVE');
  return stateFromEndpoint(plan, plan.source, current.generation + 1, 'L1_ACTIVE', 'shadow', current.sealed_artifact);
}

export function resolveHostedActiveDomainContext(
  plan: SflHostedNodeDomainActivationPlan,
  state: HostedDomainActivationState,
  requestHost: string,
): HostedActiveDomainContext {
  assertState(plan, state, state.status);
  const selectedHost = requestHostName(requestHost);
  if (selectedHost !== plan.domain) throw new Error(`SFL_HOSTED_ACTIVATION_HOST_UNKNOWN:${selectedHost}`);
  return Object.freeze({
    host: selectedHost,
    node_id: state.active_owner_node_id,
    binding_ref: state.active_binding_ref,
    application_ref: state.application_ref,
    mall_id: state.application_mall_id,
    realm_ref: state.active_realm_ref,
  });
}

function stateFromEndpoint(
  plan: SflHostedNodeDomainActivationPlan,
  selected: HostedDomainEndpoint,
  generation: number,
  status: HostedDomainActivationState['status'],
  h6Traffic: HostedDomainActivationState['h6_traffic_status'],
  sealed: SealedHostedArtifactEvidence | null,
): HostedDomainActivationState {
  return Object.freeze({
    generation,
    domain: plan.domain,
    status,
    active_owner_node_id: selected.owner_node_id,
    active_binding_ref: selected.binding_ref,
    application_ref: selected.application_ref,
    application_owner_node_id: selected.owner_node_id,
    application_mall_id: selected.mall_id,
    active_realm_ref: selected.realm_ref,
    h6_traffic_status: h6Traffic,
    h6_data_retained: true,
    sealed_artifact: sealed,
  });
}

function assertState(
  plan: SflHostedNodeDomainActivationPlan,
  state: HostedDomainActivationState,
  expected: HostedDomainActivationState['status'],
): void {
  const selected = expected === 'L1_ACTIVE' ? plan.source : plan.target;
  const traffic = expected === 'L1_ACTIVE' ? 'shadow' : 'active';
  if (!Number.isInteger(state.generation) || state.generation < 1 || state.domain !== plan.domain
    || state.status !== expected || state.active_owner_node_id !== selected.owner_node_id
    || !sameRef(state.active_binding_ref, selected.binding_ref)
    || !sameRef(state.application_ref, selected.application_ref)
    || state.application_owner_node_id !== selected.owner_node_id
    || state.application_mall_id !== selected.mall_id
    || !sameNullableRef(state.active_realm_ref, selected.realm_ref)
    || state.h6_traffic_status !== traffic || state.h6_data_retained !== true) {
    throw new Error('SFL_HOSTED_ACTIVATION_STATE_INVALID');
  }
}

function endpoint(value: unknown, field: string, requireRealm: boolean): HostedDomainEndpoint {
  const source = exactRecord(value, ENDPOINT_KEYS, `SFL_HOSTED_ACTIVATION_ENDPOINT_INVALID:${field}`);
  const realm = source.realm_ref === null ? null : ref(source.realm_ref, `${field}.realm_ref`);
  if (requireRealm && realm === null) throw new Error(`SFL_HOSTED_ACTIVATION_REALM_REQUIRED:${field}`);
  if (!requireRealm && realm !== null) throw new Error(`SFL_HOSTED_ACTIVATION_REALM_UNEXPECTED:${field}`);
  return Object.freeze({
    owner_node_id: text(source.owner_node_id, `${field}.owner_node_id`),
    binding_ref: ref(source.binding_ref, `${field}.binding_ref`),
    application_ref: ref(source.application_ref, `${field}.application_ref`),
    mall_id: text(source.mall_id, `${field}.mall_id`),
    realm_ref: realm,
  });
}

function artifactGate(value: unknown): HostedActivationArtifactGate {
  const source = exactRecord(value, ARTIFACT_GATE_KEYS, 'SFL_HOSTED_ACTIVATION_ARTIFACT_GATE_INVALID');
  if (source.identity_source !== 'sealed_l1_storefront_release_at_apply'
    || source.require_same_release_target !== true || source.require_same_source_sha !== true
    || source.require_same_artifact_digest !== true || source.require_single_build !== true) {
    throw new Error('SFL_HOSTED_ACTIVATION_ARTIFACT_GATE_UNSAFE');
  }
  const pointers = {
    source_current_ref: ref(source.source_current_ref, 'artifact_gate.source_current_ref'),
    target_current_ref: ref(source.target_current_ref, 'artifact_gate.target_current_ref'),
    target_previous_ref: ref(source.target_previous_ref, 'artifact_gate.target_previous_ref'),
  };
  if (new Set(Object.values(pointers).map((entry) => entry.ref)).size !== 3) {
    throw new Error('SFL_HOSTED_ACTIVATION_POINTER_AMBIGUOUS');
  }
  return Object.freeze({
    identity_source: 'sealed_l1_storefront_release_at_apply',
    ...pointers,
    require_same_release_target: true,
    require_same_source_sha: true,
    require_same_artifact_digest: true,
    require_single_build: true,
  });
}

function trueRecord<const Keys extends readonly string[]>(
  value: unknown,
  keys: Keys,
  error: string,
): Readonly<Record<Keys[number], true>> {
  const source = exactRecord(value, keys, error);
  if (keys.some((key: Keys[number]) => source[key] !== true)) throw new Error(error);
  return Object.freeze(Object.fromEntries(keys.map((key) => [key, true]))) as Record<Keys[number], true>;
}

function sameNullableRef(left: VersionedRef | null, right: VersionedRef | null): boolean {
  return left === null || right === null ? left === right : sameRef(left, right);
}

function sameRef(left: VersionedRef, right: VersionedRef): boolean {
  return left.ref === right.ref && left.version === right.version;
}

function requestHostName(value: string): string {
  const selected = text(value, 'request_host').toLowerCase();
  const parts = selected.split(':');
  if (parts.length > 2 || (parts.length === 2 && !/^[1-9][0-9]{0,4}$/.test(parts[1]))) {
    throw new Error('SFL_HOSTED_ACTIVATION_REQUEST_HOST_INVALID');
  }
  return host(parts[0], 'request_host');
}

function host(value: unknown, field: string): string {
  const selected = text(value, field).toLowerCase();
  if (selected !== value || !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(selected)) {
    throw new Error(`SFL_HOSTED_ACTIVATION_HOST_INVALID:${field}`);
  }
  return selected;
}

function absolutePath(value: unknown, field: string): string {
  const selected = text(value, field);
  if (!selected.startsWith('/') || selected.includes('/../') || selected.endsWith('/..')) {
    throw new Error(`SFL_HOSTED_ACTIVATION_PATH_INVALID:${field}`);
  }
  return selected;
}

function ref(value: unknown, field: string): VersionedRef {
  const source = exactRecord(value, REF_KEYS, `SFL_HOSTED_ACTIVATION_REFERENCE_INVALID:${field}`);
  return Object.freeze({ ref: text(source.ref, `${field}.ref`), version: text(source.version, `${field}.version`) });
}

function semanticVersion(value: unknown): string {
  const selected = text(value, 'activation_version');
  if (!/^[1-9][0-9]*\.[0-9]+\.[0-9]+$/.test(selected)) {
    throw new Error('SFL_HOSTED_ACTIVATION_VERSION_INVALID');
  }
  return selected;
}

function text(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`SFL_HOSTED_ACTIVATION_FIELD_INVALID:${field}`);
  }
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
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    throw new Error(error);
  }
  return value as Record<Keys[number], unknown>;
}
