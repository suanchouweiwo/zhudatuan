import type { VersionedRef } from './SflNodeKernel';

export const SFL_HOSTED_NODE_BINDING_PLAN_SCHEMA_VERSION =
  'sfl.hosted-node-binding-plan.v1' as const;

export type HostedBindingKind = 'resource' | 'secret' | 'payment' | 'callback';
export type HostedProviderMode = 'OWN' | 'INHERIT_PARENT';

export interface HostedProviderBinding {
  readonly kind: HostedBindingKind;
  readonly binding_ref: VersionedRef;
  readonly logical_owner_node_id: string;
  readonly provider_mode: HostedProviderMode;
  readonly provider_node_id: string;
  readonly source_binding_ref: VersionedRef;
  readonly effective_status: 'PENDING_RESOLUTION';
}

export interface HostedApplicationRebinding {
  readonly mode: 'REBIND_EXISTING';
  readonly application_ref: VersionedRef;
  readonly source_node_id: string;
  readonly source_mall_id: string;
  readonly target_node_id: string;
  readonly target_realm_ref: VersionedRef;
  readonly target_mall_id: string;
  readonly domain: string;
  readonly activation_status: 'SHADOW';
  readonly activation_gate: 'M4_DOMAIN_OWNERSHIP_TRANSFER';
  readonly preserve_application_id: true;
}

export interface HostedBindingActivationConstraints {
  readonly no_traffic_before_m4: true;
  readonly no_dual_active_domain_owner: true;
  readonly require_active_l1_binding_preserved: true;
  readonly require_server_authoritative_context: true;
  readonly forbid_client_authority: true;
}

export interface SflHostedNodeBindingPlan {
  readonly schema_version: typeof SFL_HOSTED_NODE_BINDING_PLAN_SCHEMA_VERSION;
  readonly plan_id: string;
  readonly plan_version: string;
  readonly candidate_ref: string;
  readonly lifecycle_status: 'binding_candidate';
  readonly traffic_status: 'shadow';
  readonly production_apply_allowed: false;
  readonly node_id: string;
  readonly parent_node_id: string;
  readonly realm_ref: VersionedRef;
  readonly mall_id: string;
  readonly active_binding_owner_node_id: string;
  readonly bindings: readonly HostedProviderBinding[];
  readonly application_binding: HostedApplicationRebinding;
  readonly activation_constraints: HostedBindingActivationConstraints;
}

const PLAN_KEYS = [
  'schema_version', 'plan_id', 'plan_version', 'candidate_ref', 'lifecycle_status', 'traffic_status',
  'production_apply_allowed', 'node_id', 'parent_node_id', 'realm_ref', 'mall_id',
  'active_binding_owner_node_id', 'bindings', 'application_binding', 'activation_constraints',
] as const;
const BINDING_KEYS = [
  'kind', 'binding_ref', 'logical_owner_node_id', 'provider_mode', 'provider_node_id',
  'source_binding_ref', 'effective_status',
] as const;
const APPLICATION_KEYS = [
  'mode', 'application_ref', 'source_node_id', 'source_mall_id', 'target_node_id',
  'target_realm_ref', 'target_mall_id', 'domain', 'activation_status', 'activation_gate',
  'preserve_application_id',
] as const;
const CONSTRAINT_KEYS = [
  'no_traffic_before_m4', 'no_dual_active_domain_owner', 'require_active_l1_binding_preserved',
  'require_server_authoritative_context', 'forbid_client_authority',
] as const;
const REF_KEYS = ['ref', 'version'] as const;
const BINDING_KINDS = ['resource', 'secret', 'payment', 'callback'] as const;

export function parseSflHostedNodeBindingPlan(value: unknown): SflHostedNodeBindingPlan {
  const source = exactRecord(value, PLAN_KEYS, 'SFL_HOSTED_BINDING_PLAN_INVALID');
  if (source.schema_version !== SFL_HOSTED_NODE_BINDING_PLAN_SCHEMA_VERSION) {
    throw new Error('SFL_HOSTED_BINDING_PLAN_SCHEMA_INVALID');
  }
  if (source.lifecycle_status !== 'binding_candidate' || source.traffic_status !== 'shadow'
    || source.production_apply_allowed !== false) {
    throw new Error('SFL_HOSTED_BINDING_PLAN_LIFECYCLE_INVALID');
  }

  const nodeId = text(source.node_id, 'node_id');
  const parentNodeId = text(source.parent_node_id, 'parent_node_id');
  const activeOwner = text(source.active_binding_owner_node_id, 'active_binding_owner_node_id');
  if (nodeId === parentNodeId || activeOwner !== parentNodeId) {
    throw new Error('SFL_HOSTED_BINDING_PLAN_LINEAGE_INVALID');
  }
  const realmRef = ref(source.realm_ref, 'realm_ref');
  const mallId = text(source.mall_id, 'mall_id');
  const bindings = providerBindings(source.bindings, nodeId, parentNodeId);
  const applicationBinding = application(source.application_binding, nodeId, parentNodeId, realmRef, mallId);
  const constraints = activationConstraints(source.activation_constraints);

  return Object.freeze({
    schema_version: SFL_HOSTED_NODE_BINDING_PLAN_SCHEMA_VERSION,
    plan_id: text(source.plan_id, 'plan_id'),
    plan_version: semanticVersion(source.plan_version),
    candidate_ref: text(source.candidate_ref, 'candidate_ref'),
    lifecycle_status: 'binding_candidate',
    traffic_status: 'shadow',
    production_apply_allowed: false,
    node_id: nodeId,
    parent_node_id: parentNodeId,
    realm_ref: realmRef,
    mall_id: mallId,
    active_binding_owner_node_id: activeOwner,
    bindings,
    application_binding: applicationBinding,
    activation_constraints: constraints,
  });
}

function providerBindings(value: unknown, nodeId: string, parentNodeId: string): readonly HostedProviderBinding[] {
  if (!Array.isArray(value) || value.length !== BINDING_KINDS.length) {
    throw new Error('SFL_HOSTED_BINDING_SET_INVALID');
  }
  const parsed = value.map((item, index) => {
    const source = exactRecord(item, BINDING_KEYS, `SFL_HOSTED_BINDING_INVALID:${index}`);
    if (!BINDING_KINDS.includes(source.kind as HostedBindingKind)) {
      throw new Error(`SFL_HOSTED_BINDING_KIND_INVALID:${index}`);
    }
    if (source.provider_mode !== 'OWN' && source.provider_mode !== 'INHERIT_PARENT') {
      throw new Error(`SFL_HOSTED_BINDING_PROVIDER_MODE_INVALID:${index}`);
    }
    if (source.effective_status !== 'PENDING_RESOLUTION') {
      throw new Error(`SFL_HOSTED_BINDING_STATUS_INVALID:${index}`);
    }
    const bindingRef = ref(source.binding_ref, `bindings.${index}.binding_ref`);
    const sourceBindingRef = ref(source.source_binding_ref, `bindings.${index}.source_binding_ref`);
    const logicalOwner = text(source.logical_owner_node_id, `bindings.${index}.logical_owner_node_id`);
    const providerNode = text(source.provider_node_id, `bindings.${index}.provider_node_id`);
    if (logicalOwner !== nodeId) throw new Error(`SFL_HOSTED_BINDING_OWNER_INVALID:${index}`);
    if (source.provider_mode === 'OWN') {
      if (providerNode !== nodeId || !sameRef(bindingRef, sourceBindingRef)) {
        throw new Error(`SFL_HOSTED_BINDING_OWN_SOURCE_INVALID:${index}`);
      }
    } else if (providerNode !== parentNodeId || sameRef(bindingRef, sourceBindingRef)) {
      throw new Error(`SFL_HOSTED_BINDING_PARENT_SOURCE_INVALID:${index}`);
    }
    return Object.freeze({
      kind: source.kind as HostedBindingKind,
      binding_ref: bindingRef,
      logical_owner_node_id: logicalOwner,
      provider_mode: source.provider_mode as HostedProviderMode,
      provider_node_id: providerNode,
      source_binding_ref: sourceBindingRef,
      effective_status: 'PENDING_RESOLUTION' as const,
    });
  });
  const kinds = parsed.map(({ kind }) => kind).sort();
  if (kinds.some((kind, index) => kind !== [...BINDING_KINDS].sort()[index])) {
    throw new Error('SFL_HOSTED_BINDING_KIND_SET_INVALID');
  }
  unique(parsed.map(({ binding_ref: bindingRef }) => `${bindingRef.ref}\0${bindingRef.version}`),
    'SFL_HOSTED_BINDING_REFERENCE_AMBIGUOUS');
  return Object.freeze(parsed);
}

function application(
  value: unknown,
  nodeId: string,
  parentNodeId: string,
  realmRef: VersionedRef,
  mallId: string,
): HostedApplicationRebinding {
  const source = exactRecord(value, APPLICATION_KEYS, 'SFL_HOSTED_APPLICATION_BINDING_INVALID');
  if (source.mode !== 'REBIND_EXISTING' || source.activation_status !== 'SHADOW'
    || source.activation_gate !== 'M4_DOMAIN_OWNERSHIP_TRANSFER' || source.preserve_application_id !== true) {
    throw new Error('SFL_HOSTED_APPLICATION_BINDING_LIFECYCLE_INVALID');
  }
  const targetRealm = ref(source.target_realm_ref, 'application_binding.target_realm_ref');
  if (text(source.source_node_id, 'application_binding.source_node_id') !== parentNodeId
    || text(source.target_node_id, 'application_binding.target_node_id') !== nodeId
    || !sameRef(targetRealm, realmRef)
    || text(source.target_mall_id, 'application_binding.target_mall_id') !== mallId
    || text(source.source_mall_id, 'application_binding.source_mall_id') === mallId) {
    throw new Error('SFL_HOSTED_APPLICATION_BINDING_TARGET_INVALID');
  }
  const domain = text(source.domain, 'application_binding.domain').toLowerCase();
  if (domain !== source.domain || !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(domain)) {
    throw new Error('SFL_HOSTED_APPLICATION_BINDING_DOMAIN_INVALID');
  }
  return Object.freeze({
    mode: 'REBIND_EXISTING',
    application_ref: ref(source.application_ref, 'application_binding.application_ref'),
    source_node_id: parentNodeId,
    source_mall_id: text(source.source_mall_id, 'application_binding.source_mall_id'),
    target_node_id: nodeId,
    target_realm_ref: targetRealm,
    target_mall_id: mallId,
    domain,
    activation_status: 'SHADOW',
    activation_gate: 'M4_DOMAIN_OWNERSHIP_TRANSFER',
    preserve_application_id: true,
  });
}

function activationConstraints(value: unknown): HostedBindingActivationConstraints {
  const source = exactRecord(value, CONSTRAINT_KEYS, 'SFL_HOSTED_BINDING_CONSTRAINTS_INVALID');
  if (CONSTRAINT_KEYS.some((key) => source[key] !== true)) {
    throw new Error('SFL_HOSTED_BINDING_CONSTRAINTS_UNSAFE');
  }
  return Object.freeze(Object.fromEntries(CONSTRAINT_KEYS.map((key) => [key, true]))) as unknown as HostedBindingActivationConstraints;
}

function ref(value: unknown, field: string): VersionedRef {
  const source = exactRecord(value, REF_KEYS, `SFL_HOSTED_BINDING_REFERENCE_INVALID:${field}`);
  return Object.freeze({ ref: text(source.ref, `${field}.ref`), version: text(source.version, `${field}.version`) });
}

function sameRef(left: VersionedRef, right: VersionedRef): boolean {
  return left.ref === right.ref && left.version === right.version;
}

function semanticVersion(value: unknown): string {
  const selected = text(value, 'plan_version');
  if (!/^[1-9][0-9]*\.[0-9]+\.[0-9]+$/.test(selected)) throw new Error('SFL_HOSTED_BINDING_PLAN_VERSION_INVALID');
  return selected;
}

function text(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`SFL_HOSTED_BINDING_FIELD_INVALID:${field}`);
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

function unique(values: readonly string[], error: string): void {
  if (new Set(values).size !== values.length) throw new Error(error);
}
