import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import {
  parseSflNodeTopology,
  resolveNodeRecord,
} from '../../../01_core_hexin/packages/config/src/SflNodeKernel.ts';
import {
  parseSflHostedNodeRuntimeCandidate,
} from '../../../01_core_hexin/packages/config/src/SflHostedNodeRuntime.ts';

const candidate = parseSflHostedNodeRuntimeCandidate(JSON.parse(await readFile(
  new URL('../../../02_platform_pingtai/config/hosted-node-candidates/h6-hosted-l2.json', import.meta.url),
  'utf8',
)));
const activeL1 = JSON.parse(await readFile(
  new URL('../../../02_platform_pingtai/config/node-manifests/hbbtzn-l1.json', import.meta.url),
  'utf8',
));
const activeH6 = activeL1.domain_bindings.find((binding) => binding.host === 'h6.hbbtzn.com');

assert.ok(activeH6, 'active L1 H6 binding must remain untouched during the shadow phase');
assert.equal(candidate.active_binding_owner_node_id, activeL1.node_id);
assert.equal(candidate.parent_node_id, activeL1.node_id);
assert.equal(candidate.host_node_id, activeL1.node_id);
assert.equal(candidate.host_sovereign_node_id, activeL1.node_id);
assert.equal(candidate.signed_level, 'L2');
assert.equal(candidate.node_profile, 'operating_mall');
assert.equal(candidate.sovereignty_tier, 'hosted');
assert.equal(candidate.traffic_status, 'shadow');
assert.equal(candidate.domain_bindings[0]?.host, activeH6.host);
assert.equal(candidate.domain_bindings[0]?.application_ref, activeH6.application_ref);
assert.notEqual(candidate.domain_bindings[0]?.binding_ref.ref, activeH6.binding_ref.ref);
assert.equal(candidate.release_binding.source_manifest_ref.ref, activeL1.manifest_id);
assert.equal(candidate.release_binding.source_manifest_ref.version, activeL1.manifest_version);
assert.notEqual(candidate.release_binding.release_pointer_ref.ref, candidate.release_binding.source_release_pointer_ref.ref);
assert.notEqual(candidate.release_binding.rollback_pointer_ref.ref, candidate.release_binding.release_pointer_ref.ref);

const topology = parseSflNodeTopology({
  schema_version: 'sfl.node-topology.v1',
  nodes: [
    node('node:zhudatuan:l0', 'sovereign', 'operating_mall', 'realm:l0', 'mall:l0'),
    node(activeL1.node_id, 'sovereign', 'operating_mall', activeL1.realm_ref.ref, activeL1.mall_id),
    node(candidate.node_id, 'hosted', candidate.node_profile, candidate.realm_ref.ref, candidate.mall_id),
  ],
  relations: [
    relation('node:zhudatuan:l0', null, 'L0', 'node:zhudatuan:l0'),
    relation(activeL1.node_id, 'node:zhudatuan:l0', 'L1', activeL1.node_id),
    relation(candidate.node_id, candidate.parent_node_id, candidate.signed_level, candidate.host_sovereign_node_id),
  ],
});
const resolved = resolveNodeRecord(topology, candidate.node_id, '2026-09-15T00:00:00.000Z');
assert.deepEqual({
  signed_level: resolved.signed_level,
  node_profile: resolved.node_profile,
  sovereignty_tier: resolved.sovereignty_tier,
  host_sovereign_node_id: resolved.host_sovereign_node_id,
}, {
  signed_level: 'L2',
  node_profile: 'operating_mall',
  sovereignty_tier: 'hosted',
  host_sovereign_node_id: activeL1.node_id,
});

const serialized = JSON.stringify(candidate);
assert.doesNotMatch(serialized, /source_(?:path|directory)|business_source|repository_path/);
assert.throws(
  () => parseSflHostedNodeRuntimeCandidate({ ...candidate, client_node_id: 'node:forged' }),
  /SFL_HOSTED_RUNTIME_CANDIDATE_INVALID/,
);
assert.throws(
  () => parseSflHostedNodeRuntimeCandidate({ ...candidate, node_profile: 'consumer' }),
  /SFL_HOSTED_RUNTIME_CANDIDATE_MALL_INVALID/,
);
assert.doesNotThrow(() => parseSflHostedNodeRuntimeCandidate({ ...candidate, node_profile: 'consumer', mall_id: null }));

process.stdout.write(`${JSON.stringify({
  schema_version: 'sfl.h6-hosted-l2-candidate-evidence.v1',
  candidate_id: candidate.candidate_id,
  active_binding_preserved: true,
  traffic_status: candidate.traffic_status,
  dimensions: {
    signed_level: candidate.signed_level,
    node_profile: candidate.node_profile,
    sovereignty_tier: candidate.sovereignty_tier,
    physical_host: candidate.host_node_id,
  },
  independent_references: {
    node_id: candidate.node_id,
    realm_ref: candidate.realm_ref.ref,
    data_scope_ref: candidate.data_scope_ref.ref,
    permission_binding_set_ref: candidate.permission_binding_set_ref.ref,
    resource_binding_set_ref: candidate.resource_binding_set_ref.ref,
    release_pointer_ref: candidate.release_binding.release_pointer_ref.ref,
    rollback_pointer_ref: candidate.release_binding.rollback_pointer_ref.ref,
  },
  immutable_inheritance: {
    source_node_id: candidate.release_binding.source_node_id,
    same_source_sha: candidate.release_binding.require_same_source_sha,
    same_artifact_digest: candidate.release_binding.require_same_artifact_digest,
    single_build: candidate.release_binding.require_single_build,
    business_source_copy: false,
  },
  checks: {
    hosted_topology: 'PASS',
    profile_level_orthogonality: 'PASS',
    active_l1_unchanged: 'PASS',
    domain_application_transfer_match: 'PASS',
    independent_node_bindings: 'PASS',
    inherited_immutable_release: 'PASS',
    independent_release_and_rollback_pointers: 'PASS',
    client_authority_rejected: 'PASS',
    zero_business_source_copy: 'PASS',
  },
}, null, 2)}\n`);

function node(nodeId, sovereigntyTier, nodeProfile, realmId, mallId) {
  return {
    line_id: 'line:zhudatuan:commerce:v1',
    node_id: nodeId,
    sovereignty_tier: sovereigntyTier,
    node_profile: nodeProfile,
    realm_id: realmId,
    mall_id: mallId,
    status: 'active',
    created_at: '2026-09-15T00:00:00.000Z',
  };
}

function relation(nodeId, parentNodeId, signedLevel, hostNodeId) {
  return {
    line_id: 'line:zhudatuan:commerce:v1',
    node_id: nodeId,
    parent_node_id: parentNodeId,
    original_parent_node_id: parentNodeId,
    signed_level: signedLevel,
    host_sovereign_node_id: hostNodeId,
    relation_version: 1,
    effective_at: '2026-09-15T00:00:00.000Z',
    superseded_at: null,
  };
}
