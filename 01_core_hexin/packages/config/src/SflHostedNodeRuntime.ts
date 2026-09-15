import type {
  DomainBindingRef,
  NodeProfile,
  SignedLevel,
  VersionedRef,
} from './SflNodeKernel';

export const SFL_HOSTED_NODE_RUNTIME_CANDIDATE_SCHEMA_VERSION =
  'sfl.hosted-node-runtime-candidate.v1' as const;

export interface HostedReleaseInheritance {
  readonly mode: 'inherit_host_artifact';
  readonly source_node_id: string;
  readonly source_manifest_ref: VersionedRef;
  readonly source_release_pointer_ref: VersionedRef;
  readonly release_pointer_ref: VersionedRef;
  readonly rollback_pointer_ref: VersionedRef;
  readonly require_same_source_sha: true;
  readonly require_same_artifact_digest: true;
  readonly require_single_build: true;
}

/**
 * A non-production, node-owned overlay for a hosted runtime.
 *
 * Hosted nodes deliberately do not enter the sovereign NodeManifest registry.
 * Their lineage and business identity are node-owned, while the immutable
 * application artifact is inherited from the physical host.
 */
export interface SflHostedNodeRuntimeCandidate {
  readonly schema_version: typeof SFL_HOSTED_NODE_RUNTIME_CANDIDATE_SCHEMA_VERSION;
  readonly candidate_id: string;
  readonly candidate_version: string;
  readonly lifecycle_status: 'provisioning';
  readonly traffic_status: 'shadow';
  readonly active_binding_owner_node_id: string;
  readonly line_id: string;
  readonly node_id: string;
  readonly parent_node_id: string;
  readonly signed_level: SignedLevel;
  readonly node_profile: NodeProfile;
  readonly sovereignty_tier: 'hosted';
  readonly host_node_id: string;
  readonly host_sovereign_node_id: string;
  readonly mall_id: string | null;
  readonly realm_ref: VersionedRef;
  readonly data_scope_ref: VersionedRef;
  readonly permission_binding_set_ref: VersionedRef;
  readonly domain_bindings: readonly DomainBindingRef[];
  readonly brand_ref: VersionedRef;
  readonly applications: readonly VersionedRef[];
  readonly surfaces: readonly VersionedRef[];
  readonly enabled_features: readonly VersionedRef[];
  readonly api_contract_refs: readonly VersionedRef[];
  readonly resource_binding_set_ref: VersionedRef;
  readonly secret_binding_set_ref: VersionedRef;
  readonly payment_binding_refs: readonly VersionedRef[];
  readonly callback_binding_refs: readonly VersionedRef[];
  readonly runtime_instance_id: string;
  readonly runtime_config_ref: VersionedRef;
  readonly profile_overlay_ref: VersionedRef;
  readonly policy_binding_ref: VersionedRef;
  readonly release_binding: HostedReleaseInheritance;
}

const CANDIDATE_KEYS = [
  'schema_version',
  'candidate_id',
  'candidate_version',
  'lifecycle_status',
  'traffic_status',
  'active_binding_owner_node_id',
  'line_id',
  'node_id',
  'parent_node_id',
  'signed_level',
  'node_profile',
  'sovereignty_tier',
  'host_node_id',
  'host_sovereign_node_id',
  'mall_id',
  'realm_ref',
  'data_scope_ref',
  'permission_binding_set_ref',
  'domain_bindings',
  'brand_ref',
  'applications',
  'surfaces',
  'enabled_features',
  'api_contract_refs',
  'resource_binding_set_ref',
  'secret_binding_set_ref',
  'payment_binding_refs',
  'callback_binding_refs',
  'runtime_instance_id',
  'runtime_config_ref',
  'profile_overlay_ref',
  'policy_binding_ref',
  'release_binding',
] as const;
const RELEASE_KEYS = [
  'mode',
  'source_node_id',
  'source_manifest_ref',
  'source_release_pointer_ref',
  'release_pointer_ref',
  'rollback_pointer_ref',
  'require_same_source_sha',
  'require_same_artifact_digest',
  'require_single_build',
] as const;
const DOMAIN_KEYS = ['host', 'binding_ref', 'application_ref', 'surface_ref'] as const;
const REF_KEYS = ['ref', 'version'] as const;

export function parseSflHostedNodeRuntimeCandidate(value: unknown): SflHostedNodeRuntimeCandidate {
  const source = exactRecord(value, CANDIDATE_KEYS, 'SFL_HOSTED_RUNTIME_CANDIDATE_INVALID');
  if (source.schema_version !== SFL_HOSTED_NODE_RUNTIME_CANDIDATE_SCHEMA_VERSION) {
    throw new Error('SFL_HOSTED_RUNTIME_CANDIDATE_SCHEMA_INVALID');
  }
  if (source.lifecycle_status !== 'provisioning') {
    throw new Error('SFL_HOSTED_RUNTIME_CANDIDATE_LIFECYCLE_INVALID');
  }
  if (source.traffic_status !== 'shadow') {
    throw new Error('SFL_HOSTED_RUNTIME_CANDIDATE_TRAFFIC_INVALID');
  }
  if (source.sovereignty_tier !== 'hosted') {
    throw new Error('SFL_HOSTED_RUNTIME_CANDIDATE_SOVEREIGNTY_INVALID');
  }

  const nodeId = text(source.node_id, 'node_id');
  const parentNodeId = text(source.parent_node_id, 'parent_node_id');
  const hostNodeId = text(source.host_node_id, 'host_node_id');
  const hostSovereignNodeId = text(source.host_sovereign_node_id, 'host_sovereign_node_id');
  const activeOwner = text(source.active_binding_owner_node_id, 'active_binding_owner_node_id');
  if (nodeId === parentNodeId) {
    throw new Error('SFL_HOSTED_RUNTIME_CANDIDATE_LINEAGE_INVALID');
  }
  if (nodeId === hostNodeId || nodeId === hostSovereignNodeId || nodeId === activeOwner) {
    throw new Error('SFL_HOSTED_RUNTIME_CANDIDATE_HOST_INVALID');
  }

  const signedLevel = signedLevelValue(source.signed_level);
  const nodeProfile = nodeProfileValue(source.node_profile);
  const mallId = nullableText(source.mall_id, 'mall_id');
  if ((nodeProfile === 'operating_mall') !== (mallId !== null)) {
    throw new Error('SFL_HOSTED_RUNTIME_CANDIDATE_MALL_INVALID');
  }

  const applications = refs(source.applications, 'applications');
  const surfaces = refs(source.surfaces, 'surfaces');
  const domainBindings = domains(source.domain_bindings);
  const applicationRefs = new Set(applications.map((item) => item.ref));
  const surfaceRefs = new Set(surfaces.map((item) => item.ref));
  for (const binding of domainBindings) {
    if (!applicationRefs.has(binding.application_ref)) {
      throw new Error(`SFL_HOSTED_RUNTIME_CANDIDATE_APPLICATION_UNKNOWN:${binding.application_ref}`);
    }
    if (!surfaceRefs.has(binding.surface_ref)) {
      throw new Error(`SFL_HOSTED_RUNTIME_CANDIDATE_SURFACE_UNKNOWN:${binding.surface_ref}`);
    }
  }

  const realmRef = ref(source.realm_ref, 'realm_ref');
  const dataScopeRef = ref(source.data_scope_ref, 'data_scope_ref');
  const permissionBindingSetRef = ref(source.permission_binding_set_ref, 'permission_binding_set_ref');
  const resourceBindingSetRef = ref(source.resource_binding_set_ref, 'resource_binding_set_ref');
  const secretBindingSetRef = ref(source.secret_binding_set_ref, 'secret_binding_set_ref');
  unique(
    [realmRef.ref, dataScopeRef.ref, permissionBindingSetRef.ref, resourceBindingSetRef.ref, secretBindingSetRef.ref],
    'SFL_HOSTED_RUNTIME_CANDIDATE_NODE_REFERENCE_AMBIGUOUS',
  );

  const releaseBinding = release(source.release_binding, hostNodeId);
  return Object.freeze({
    schema_version: SFL_HOSTED_NODE_RUNTIME_CANDIDATE_SCHEMA_VERSION,
    candidate_id: text(source.candidate_id, 'candidate_id'),
    candidate_version: version(source.candidate_version),
    lifecycle_status: 'provisioning',
    traffic_status: 'shadow',
    active_binding_owner_node_id: activeOwner,
    line_id: text(source.line_id, 'line_id'),
    node_id: nodeId,
    parent_node_id: parentNodeId,
    signed_level: signedLevel,
    node_profile: nodeProfile,
    sovereignty_tier: 'hosted',
    host_node_id: hostNodeId,
    host_sovereign_node_id: hostSovereignNodeId,
    mall_id: mallId,
    realm_ref: realmRef,
    data_scope_ref: dataScopeRef,
    permission_binding_set_ref: permissionBindingSetRef,
    domain_bindings: domainBindings,
    brand_ref: ref(source.brand_ref, 'brand_ref'),
    applications,
    surfaces,
    enabled_features: refs(source.enabled_features, 'enabled_features'),
    api_contract_refs: refs(source.api_contract_refs, 'api_contract_refs'),
    resource_binding_set_ref: resourceBindingSetRef,
    secret_binding_set_ref: secretBindingSetRef,
    payment_binding_refs: refs(source.payment_binding_refs, 'payment_binding_refs'),
    callback_binding_refs: refs(source.callback_binding_refs, 'callback_binding_refs'),
    runtime_instance_id: text(source.runtime_instance_id, 'runtime_instance_id'),
    runtime_config_ref: ref(source.runtime_config_ref, 'runtime_config_ref'),
    profile_overlay_ref: ref(source.profile_overlay_ref, 'profile_overlay_ref'),
    policy_binding_ref: ref(source.policy_binding_ref, 'policy_binding_ref'),
    release_binding: releaseBinding,
  });
}

function release(value: unknown, hostNodeId: string): HostedReleaseInheritance {
  const source = exactRecord(value, RELEASE_KEYS, 'SFL_HOSTED_RUNTIME_RELEASE_INVALID');
  if (source.mode !== 'inherit_host_artifact'
    || source.require_same_source_sha !== true
    || source.require_same_artifact_digest !== true
    || source.require_single_build !== true) {
    throw new Error('SFL_HOSTED_RUNTIME_RELEASE_INHERITANCE_INVALID');
  }
  const sourceNodeId = text(source.source_node_id, 'release_binding.source_node_id');
  if (sourceNodeId !== hostNodeId) throw new Error('SFL_HOSTED_RUNTIME_RELEASE_HOST_MISMATCH');
  const sourcePointer = ref(source.source_release_pointer_ref, 'source_release_pointer_ref');
  const targetPointer = ref(source.release_pointer_ref, 'release_pointer_ref');
  const rollbackPointer = ref(source.rollback_pointer_ref, 'rollback_pointer_ref');
  unique(
    [sourcePointer.ref, targetPointer.ref, rollbackPointer.ref],
    'SFL_HOSTED_RUNTIME_RELEASE_POINTER_AMBIGUOUS',
  );
  return Object.freeze({
    mode: 'inherit_host_artifact',
    source_node_id: sourceNodeId,
    source_manifest_ref: ref(source.source_manifest_ref, 'source_manifest_ref'),
    source_release_pointer_ref: sourcePointer,
    release_pointer_ref: targetPointer,
    rollback_pointer_ref: rollbackPointer,
    require_same_source_sha: true,
    require_same_artifact_digest: true,
    require_single_build: true,
  });
}

function domains(value: unknown): readonly DomainBindingRef[] {
  if (!Array.isArray(value) || value.length === 0) throw new Error('SFL_HOSTED_RUNTIME_DOMAINS_INVALID');
  const parsed = value.map((item, index) => {
    const source = exactRecord(item, DOMAIN_KEYS, `SFL_HOSTED_RUNTIME_DOMAIN_INVALID:${index}`);
    const host = text(source.host, `domain_bindings.${index}.host`).toLowerCase();
    if (host !== source.host || !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(host)) {
      throw new Error(`SFL_HOSTED_RUNTIME_DOMAIN_HOST_INVALID:${index}`);
    }
    return Object.freeze({
      host,
      binding_ref: ref(source.binding_ref, `domain_bindings.${index}.binding_ref`),
      application_ref: text(source.application_ref, `domain_bindings.${index}.application_ref`),
      surface_ref: text(source.surface_ref, `domain_bindings.${index}.surface_ref`),
    });
  });
  unique(parsed.map((item) => item.host), 'SFL_HOSTED_RUNTIME_DOMAIN_AMBIGUOUS');
  unique(parsed.map((item) => item.binding_ref.ref), 'SFL_HOSTED_RUNTIME_DOMAIN_REFERENCE_AMBIGUOUS');
  return Object.freeze(parsed);
}

function refs(value: unknown, field: string): readonly VersionedRef[] {
  if (!Array.isArray(value)) throw new Error(`SFL_HOSTED_RUNTIME_FIELD_INVALID:${field}`);
  const parsed = value.map((item, index) => ref(item, `${field}.${index}`));
  unique(parsed.map((item) => item.ref), `SFL_HOSTED_RUNTIME_REFERENCE_AMBIGUOUS:${field}`);
  return Object.freeze(parsed);
}

function ref(value: unknown, field: string): VersionedRef {
  const source = exactRecord(value, REF_KEYS, `SFL_HOSTED_RUNTIME_REFERENCE_INVALID:${field}`);
  return Object.freeze({ ref: text(source.ref, `${field}.ref`), version: text(source.version, `${field}.version`) });
}

function exactRecord<const Keys extends readonly string[]>(value: unknown, keys: Keys, error: string): Record<Keys[number], unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error(error);
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) throw new Error(error);
  return value as Record<Keys[number], unknown>;
}

function text(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`SFL_HOSTED_RUNTIME_FIELD_INVALID:${field}`);
  return value.trim();
}

function nullableText(value: unknown, field: string): string | null {
  return value === null ? null : text(value, field);
}

function signedLevelValue(value: unknown): SignedLevel {
  const selected = text(value, 'signed_level');
  if (!/^L(?:[1-9]|1[01])$/.test(selected)) throw new Error('SFL_HOSTED_RUNTIME_SIGNED_LEVEL_INVALID');
  return selected as SignedLevel;
}

function nodeProfileValue(value: unknown): NodeProfile {
  if (value !== 'operating_mall' && value !== 'consumer') throw new Error('SFL_HOSTED_RUNTIME_NODE_PROFILE_INVALID');
  return value;
}

function version(value: unknown): string {
  const selected = text(value, 'candidate_version');
  if (!/^[1-9][0-9]*\.[0-9]+\.[0-9]+$/.test(selected)) throw new Error('SFL_HOSTED_RUNTIME_CANDIDATE_VERSION_INVALID');
  return selected;
}

function unique(values: readonly string[], error: string): void {
  if (new Set(values).size !== values.length) throw new Error(error);
}
