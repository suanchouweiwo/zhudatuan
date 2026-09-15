import { describe, expect, it } from 'vitest';
import {
  parseSflHostedNodeShadowRuntimePlan,
  resolveHostedShadowContext,
} from './SflHostedNodeShadowRuntime';

const ref = (value: string) => ({ ref: value, version: '1' });
const fixture = Object.freeze({
  schema_version: 'sfl.hosted-node-shadow-runtime.v1',
  plan_id: 'shadow-runtime:hbbtzn:h6:l2:v1',
  plan_version: '1.0.0',
  candidate_ref: 'candidate:hbbtzn:h6:hosted-l2:v1',
  lifecycle_status: 'runtime_candidate',
  traffic_status: 'shadow',
  production_apply_allowed: false,
  source_node_id: 'node:hbbtzn:l1',
  target_node_id: 'node:hbbtzn-h6:l2',
  realm_ref: ref('realm:hbbtzn-h6-l2'),
  mall_id: 'mall:hbbtzn:h6:l2',
  data_scope_ref: ref('data-scope:hbbtzn:h6:l2'),
  public_host: 'h6.hbbtzn.com',
  shadow_host: 'h6-l2.shadow.hbbtzn.invalid',
  public_owner_node_id: 'node:hbbtzn:l1',
  shadow_owner_node_id: 'node:hbbtzn-h6:l2',
  runtime_instance_id: 'runtime:hbbtzn:h6:l2:storefront',
  runtime_config_ref: ref('sfl/nodes/hbbtzn-h6-l2/runtime/v1'),
  artifact_contract: {
    identity_source: 'sealed_l1_storefront_release',
    source_manifest_ref: ref('manifest:hbbtzn:l1:v1'),
    build_count: 1,
    source_tree_copy_count: 0,
    node_specific_build_count: 0,
    require_same_source_sha: true,
    require_same_artifact_digest: true,
    require_same_release_bytes: true,
  },
  release_pointers: {
    source_current_ref: ref('/nodes/l1/storefront/current'),
    target_current_ref: ref('/nodes/l1/hosted/h6/storefront/current'),
    target_previous_ref: ref('/nodes/l1/hosted/h6/storefront/previous'),
  },
  activation_constraints: {
    no_public_dns_change: true,
    no_caddy_change: true,
    no_production_pointer_change: true,
    require_exact_shadow_host: true,
    require_server_authoritative_context: true,
    forbid_client_authority: true,
  },
});

describe('SflHostedNodeShadowRuntimePlan', () => {
  it('parses the exact non-production runtime plan', () => {
    expect(parseSflHostedNodeShadowRuntimePlan(fixture)).toEqual(fixture);
  });

  it('resolves H6 authority only from the exact shadow Host', () => {
    const plan = parseSflHostedNodeShadowRuntimePlan(fixture);
    expect(resolveHostedShadowContext(plan, `${fixture.shadow_host}:8443`)).toMatchObject({
      node_id: fixture.target_node_id,
      realm_ref: fixture.realm_ref,
      mall_id: fixture.mall_id,
      data_scope_ref: fixture.data_scope_ref,
    });
    expect(() => resolveHostedShadowContext(plan, fixture.public_host)).toThrow('SFL_HOSTED_SHADOW_HOST_UNKNOWN');
    expect(() => resolveHostedShadowContext(plan, `${fixture.shadow_host}.evil`)).toThrow('SFL_HOSTED_SHADOW_HOST_UNKNOWN');
  });

  it.each([
    ['client authority', { client_node_id: fixture.target_node_id }, 'SFL_HOSTED_SHADOW_RUNTIME_PLAN_INVALID'],
    ['production apply', { production_apply_allowed: true }, 'SFL_HOSTED_SHADOW_RUNTIME_LIFECYCLE_INVALID'],
    ['public owner moved', { public_owner_node_id: fixture.target_node_id }, 'SFL_HOSTED_SHADOW_RUNTIME_OWNER_INVALID'],
    ['public shadow host', { shadow_host: 'shadow.hbbtzn.com' }, 'SFL_HOSTED_SHADOW_RUNTIME_HOST_BOUNDARY_INVALID'],
  ])('rejects %s', (_name, patch, error) => {
    expect(() => parseSflHostedNodeShadowRuntimePlan({ ...fixture, ...patch })).toThrow(error);
  });

  it('requires one build, no source copy and equal artifact identity', () => {
    expect(() => parseSflHostedNodeShadowRuntimePlan({
      ...fixture,
      artifact_contract: { ...fixture.artifact_contract, build_count: 2 },
    })).toThrow('SFL_HOSTED_SHADOW_ARTIFACT_INHERITANCE_INVALID');
  });

  it('requires three independent release pointers', () => {
    expect(() => parseSflHostedNodeShadowRuntimePlan({
      ...fixture,
      release_pointers: {
        ...fixture.release_pointers,
        target_current_ref: fixture.release_pointers.source_current_ref,
      },
    })).toThrow('SFL_HOSTED_SHADOW_POINTER_AMBIGUOUS');
  });
});
