import { describe, expect, it } from 'vitest';
import h6CandidateFixture from '../../../../02_platform_pingtai/config/hosted-node-candidates/h6-hosted-l2.json';
import hbbtznL1Manifest from '../../../../02_platform_pingtai/config/node-manifests/hbbtzn-l1.json';
import { parseSflNodeTopology, resolveNodeRecord } from './SflNodeKernel';
import { parseSflHostedNodeRuntimeCandidate } from './SflHostedNodeRuntime';

describe('SFL hosted node runtime candidate', () => {
  it('models H6 as a shadow Hosted L2 without changing the active L1 binding', () => {
    const candidate = parseSflHostedNodeRuntimeCandidate(h6CandidateFixture);
    const activeH6Binding = hbbtznL1Manifest.domain_bindings.find((binding) => binding.host === 'h6.hbbtzn.com');

    expect(candidate).toMatchObject({
      node_id: 'node:hbbtzn-h6:l2',
      parent_node_id: 'node:hbbtzn:l1',
      signed_level: 'L2',
      node_profile: 'operating_mall',
      sovereignty_tier: 'hosted',
      host_node_id: 'node:hbbtzn:l1',
      host_sovereign_node_id: 'node:hbbtzn:l1',
      traffic_status: 'shadow',
      active_binding_owner_node_id: 'node:hbbtzn:l1',
    });
    expect(activeH6Binding).toMatchObject({
      host: 'h6.hbbtzn.com',
      application_ref: 'application:fa37de9da4b13b3a18882ece23d6bee2',
    });
    expect(candidate.domain_bindings[0]).toMatchObject({
      host: activeH6Binding?.host,
      application_ref: activeH6Binding?.application_ref,
      surface_ref: activeH6Binding?.surface_ref,
    });
    expect(candidate.domain_bindings[0]?.binding_ref.ref).not.toBe(activeH6Binding?.binding_ref.ref);
    expect(hbbtznL1Manifest.domain_bindings.some((binding) => binding.host === 'h6.hbbtzn.com')).toBe(true);
  });

  it('keeps level, profile, sovereignty, physical hosting, and data ownership orthogonal', () => {
    const candidate = parseSflHostedNodeRuntimeCandidate(h6CandidateFixture);
    const topology = parseSflNodeTopology({
      schema_version: 'sfl.node-topology.v1',
      nodes: [
        node('node:zhudatuan:l0', 'sovereign', 'operating_mall', 'realm:l0', 'mall:l0'),
        node('node:hbbtzn:l1', 'sovereign', 'operating_mall', 'realm:l1', 'mall:l1'),
        node(candidate.node_id, 'hosted', candidate.node_profile, candidate.realm_ref.ref, candidate.mall_id),
      ],
      relations: [
        relation('node:zhudatuan:l0', null, 'L0', 'node:zhudatuan:l0'),
        relation('node:hbbtzn:l1', 'node:zhudatuan:l0', 'L1', 'node:hbbtzn:l1'),
        relation(candidate.node_id, candidate.parent_node_id, candidate.signed_level, candidate.host_sovereign_node_id),
      ],
    });

    expect(resolveNodeRecord(topology, candidate.node_id, '2026-09-15T00:00:00.000Z')).toMatchObject({
      signed_level: 'L2',
      node_profile: 'operating_mall',
      sovereignty_tier: 'hosted',
      realm_id: 'realm:hbbtzn-h6-l2',
      mall_id: 'mall:hbbtzn:h6:l2',
      host_sovereign_node_id: 'node:hbbtzn:l1',
    });

    expect(parseSflHostedNodeRuntimeCandidate({
      ...h6CandidateFixture,
      node_profile: 'consumer',
      mall_id: null,
    })).toMatchObject({ signed_level: 'L2', node_profile: 'consumer', mall_id: null });
  });

  it('owns Realm, data, permissions, resources, secrets, payment, callbacks, and runtime references', () => {
    const candidate = parseSflHostedNodeRuntimeCandidate(h6CandidateFixture);
    const refs = [
      candidate.realm_ref.ref,
      candidate.data_scope_ref.ref,
      candidate.permission_binding_set_ref.ref,
      candidate.resource_binding_set_ref.ref,
      candidate.secret_binding_set_ref.ref,
      candidate.payment_binding_refs[0]?.ref,
      candidate.callback_binding_refs[0]?.ref,
      candidate.runtime_config_ref.ref,
      candidate.profile_overlay_ref.ref,
      candidate.policy_binding_ref.ref,
    ];

    expect(new Set(refs).size).toBe(refs.length);
    expect(refs.every((value) => value?.includes('h6'))).toBe(true);
    expect(candidate.runtime_instance_id).toBe('runtime:hbbtzn:h6:l2:storefront');
  });

  it('inherits one immutable L1 artifact while retaining independent current and rollback pointers', () => {
    const release = parseSflHostedNodeRuntimeCandidate(h6CandidateFixture).release_binding;

    expect(release).toMatchObject({
      mode: 'inherit_host_artifact',
      source_node_id: 'node:hbbtzn:l1',
      source_manifest_ref: {
        ref: hbbtznL1Manifest.manifest_id,
        version: hbbtznL1Manifest.manifest_version,
      },
      require_same_source_sha: true,
      require_same_artifact_digest: true,
      require_single_build: true,
    });
    expect(release.release_pointer_ref.ref).not.toBe(release.source_release_pointer_ref.ref);
    expect(release.rollback_pointer_ref.ref).not.toBe(release.release_pointer_ref.ref);
    expect(JSON.stringify(h6CandidateFixture)).not.toMatch(/source_(?:path|directory)|business_source|repository_path/);
  });

  it.each([
    ['sovereign candidate', { sovereignty_tier: 'sovereign' }, 'SFL_HOSTED_RUNTIME_CANDIDATE_SOVEREIGNTY_INVALID'],
    ['active traffic', { traffic_status: 'active' }, 'SFL_HOSTED_RUNTIME_CANDIDATE_TRAFFIC_INVALID'],
    ['client authority injection', { client_node_id: 'node:forged' }, 'SFL_HOSTED_RUNTIME_CANDIDATE_INVALID'],
    ['consumer with mall', { node_profile: 'consumer' }, 'SFL_HOSTED_RUNTIME_CANDIDATE_MALL_INVALID'],
  ])('rejects %s', (_name, patch, error) => {
    expect(() => parseSflHostedNodeRuntimeCandidate({ ...h6CandidateFixture, ...patch })).toThrow(error);
  });

  it('rejects release inheritance from a node other than the physical host', () => {
    expect(() => parseSflHostedNodeRuntimeCandidate({
      ...h6CandidateFixture,
      release_binding: { ...h6CandidateFixture.release_binding, source_node_id: 'node:zhudatuan:l0' },
    })).toThrow('SFL_HOSTED_RUNTIME_RELEASE_HOST_MISMATCH');
  });
});

function node(
  nodeId: string,
  sovereigntyTier: 'sovereign' | 'hosted',
  nodeProfile: 'operating_mall' | 'consumer',
  realmId: string,
  mallId: string | null,
) {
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

function relation(nodeId: string, parentNodeId: string | null, signedLevel: `L${number}`, hostNodeId: string) {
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
