import { describe, expect, it } from 'vitest';
import { parseSflHostedNodeBindingPlan } from './SflHostedNodeBindings';

const ref = (value: string) => ({ ref: value, version: '1' });
const fixture = Object.freeze({
  schema_version: 'sfl.hosted-node-binding-plan.v1',
  plan_id: 'binding-plan:hbbtzn:h6:l2:v1',
  plan_version: '1.0.0',
  candidate_ref: 'candidate:hbbtzn:h6:hosted-l2:v1',
  lifecycle_status: 'binding_candidate',
  traffic_status: 'shadow',
  production_apply_allowed: false,
  node_id: 'node:hbbtzn-h6:l2',
  parent_node_id: 'node:hbbtzn:l1',
  realm_ref: ref('realm:hbbtzn-h6-l2'),
  mall_id: 'mall:hbbtzn:h6:l2',
  active_binding_owner_node_id: 'node:hbbtzn:l1',
  bindings: [
    binding('resource', 'resource:h6', 'INHERIT_PARENT', 'node:hbbtzn:l1', 'resource:l1'),
    binding('secret', 'secret:h6', 'OWN', 'node:hbbtzn-h6:l2', 'secret:h6'),
    binding('payment', 'payment:h6', 'INHERIT_PARENT', 'node:hbbtzn:l1', 'payment:l1'),
    binding('callback', 'callback:h6', 'INHERIT_PARENT', 'node:hbbtzn:l1', 'callback:l1'),
  ],
  application_binding: {
    mode: 'REBIND_EXISTING',
    application_ref: ref('application:h6'),
    source_node_id: 'node:hbbtzn:l1',
    source_mall_id: 'mall:hbbtzn:l1',
    target_node_id: 'node:hbbtzn-h6:l2',
    target_realm_ref: ref('realm:hbbtzn-h6-l2'),
    target_mall_id: 'mall:hbbtzn:h6:l2',
    domain: 'h6.hbbtzn.com',
    activation_status: 'SHADOW',
    activation_gate: 'M4_DOMAIN_OWNERSHIP_TRANSFER',
    preserve_application_id: true,
  },
  activation_constraints: {
    no_traffic_before_m4: true,
    no_dual_active_domain_owner: true,
    require_active_l1_binding_preserved: true,
    require_server_authoritative_context: true,
    forbid_client_authority: true,
  },
});

describe('SflHostedNodeBindingPlan', () => {
  it('parses an exact shadow binding plan', () => {
    expect(parseSflHostedNodeBindingPlan(fixture)).toEqual(fixture);
  });

  it.each([
    ['client authority', { client_node_id: 'node:forged:l2' }, 'SFL_HOSTED_BINDING_PLAN_INVALID'],
    ['production apply', { production_apply_allowed: true }, 'SFL_HOSTED_BINDING_PLAN_LIFECYCLE_INVALID'],
    ['active owner target', { active_binding_owner_node_id: fixture.node_id }, 'SFL_HOSTED_BINDING_PLAN_LINEAGE_INVALID'],
  ])('rejects %s', (_name, patch, error) => {
    expect(() => parseSflHostedNodeBindingPlan({ ...fixture, ...patch })).toThrow(error);
  });

  it('requires all four binding kinds exactly once', () => {
    expect(() => parseSflHostedNodeBindingPlan({ ...fixture, bindings: fixture.bindings.slice(0, 3) }))
      .toThrow('SFL_HOSTED_BINDING_SET_INVALID');
    expect(() => parseSflHostedNodeBindingPlan({
      ...fixture,
      bindings: fixture.bindings.map((item, index) => index === 3 ? { ...item, kind: 'resource' } : item),
    })).toThrow('SFL_HOSTED_BINDING_KIND_SET_INVALID');
  });

  it('keeps inherited Providers on the parent and OWN Providers on H6', () => {
    const inherited = { ...fixture.bindings[0], provider_node_id: fixture.node_id };
    expect(() => parseSflHostedNodeBindingPlan({ ...fixture, bindings: [inherited, ...fixture.bindings.slice(1)] }))
      .toThrow('SFL_HOSTED_BINDING_PARENT_SOURCE_INVALID:0');
    const own = { ...fixture.bindings[1], provider_node_id: fixture.parent_node_id };
    expect(() => parseSflHostedNodeBindingPlan({ ...fixture, bindings: [fixture.bindings[0], own, ...fixture.bindings.slice(2)] }))
      .toThrow('SFL_HOSTED_BINDING_OWN_SOURCE_INVALID:1');
  });

  it('keeps application identity but requires an isolated target', () => {
    expect(() => parseSflHostedNodeBindingPlan({
      ...fixture,
      application_binding: { ...fixture.application_binding, target_mall_id: fixture.application_binding.source_mall_id },
    })).toThrow('SFL_HOSTED_APPLICATION_BINDING_TARGET_INVALID');
  });
});

function binding(kind: string, target: string, mode: string, providerNode: string, source: string) {
  return {
    kind,
    binding_ref: ref(target),
    logical_owner_node_id: 'node:hbbtzn-h6:l2',
    provider_mode: mode,
    provider_node_id: providerNode,
    source_binding_ref: ref(source),
    effective_status: 'PENDING_RESOLUTION',
  };
}
