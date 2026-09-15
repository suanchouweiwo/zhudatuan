import { describe, expect, it } from 'vitest';
import {
  applyHostedDomainActivation,
  createHostedDomainActivationState,
  parseSflHostedNodeDomainActivationPlan,
  resolveHostedActiveDomainContext,
  rollbackHostedDomainActivation,
} from './SflHostedNodeDomainActivation';

const ref = (value: string) => ({ ref: value, version: '1' });
const fixture = Object.freeze({
  schema_version: 'sfl.hosted-node-domain-activation.v1',
  activation_id: 'domain-activation:hbbtzn:h6:l2:v1',
  activation_version: '1.0.0',
  candidate_ref: 'candidate:hbbtzn:h6:hosted-l2:v1',
  lifecycle_status: 'activation_prepared',
  traffic_status: 'l1_active_h6_shadow',
  execution_scope: 'local_atomic_proof',
  production_apply_allowed: false,
  domain: 'h6.hbbtzn.com',
  source: {
    owner_node_id: 'node:hbbtzn:l1',
    binding_ref: ref('domain:hbbtzn:l1:storefront:h6'),
    application_ref: ref('application:h6'),
    mall_id: 'mall:hbbtzn:l1',
    realm_ref: null,
  },
  target: {
    owner_node_id: 'node:hbbtzn-h6:l2',
    binding_ref: ref('domain:hbbtzn:h6:l2:storefront'),
    application_ref: ref('application:h6'),
    mall_id: 'mall:hbbtzn:h6:l2',
    realm_ref: ref('realm:hbbtzn-h6-l2'),
  },
  artifact_gate: {
    identity_source: 'sealed_l1_storefront_release_at_apply',
    source_current_ref: ref('/l1/current'),
    target_current_ref: ref('/h6/current'),
    target_previous_ref: ref('/h6/previous'),
    require_same_release_target: true,
    require_same_source_sha: true,
    require_same_artifact_digest: true,
    require_single_build: true,
  },
  transition_constraints: {
    atomic_domain_and_application_binding: true,
    no_dual_active_domain_owner: true,
    no_unowned_domain_window: true,
    preserve_application_id: true,
    require_explicit_production_command: true,
  },
  rollback_constraints: {
    restore_source_owner_atomically: true,
    preserve_h6_data: true,
    preserve_h6_binding_history: true,
    leave_l1_release_pointer_unchanged: true,
  },
  network_constraints: {
    preserve_public_host: true,
    no_dns_change: true,
    no_cdn_change: true,
    no_caddy_change: true,
  },
});
const evidence = Object.freeze({
  release_id: 'release:storefront:test',
  source_sha: 'a'.repeat(40),
  immutable_artifact_digest: `sha256:${'b'.repeat(64)}`,
  source_release_target: '/releases/shared',
  target_release_target: '/releases/shared',
  build_count: 1,
  source_tree_copy_count: 0,
  node_specific_build_count: 0,
});

describe('SflHostedNodeDomainActivation', () => {
  it('parses the exact local M4 activation proof', () => {
    expect(parseSflHostedNodeDomainActivationPlan(fixture)).toEqual(fixture);
  });

  it('atomically moves domain and application ownership to H6', () => {
    const plan = parseSflHostedNodeDomainActivationPlan(fixture);
    const initial = createHostedDomainActivationState(plan);
    const active = applyHostedDomainActivation(plan, initial, evidence);
    expect(active).toMatchObject({
      generation: 2,
      status: 'H6_ACTIVE',
      active_owner_node_id: fixture.target.owner_node_id,
      application_owner_node_id: fixture.target.owner_node_id,
      application_mall_id: fixture.target.mall_id,
      h6_traffic_status: 'active',
      h6_data_retained: true,
    });
    expect(active.application_ref).toEqual(initial.application_ref);
  });

  it('rolls ownership back without deleting H6 data or artifact evidence', () => {
    const plan = parseSflHostedNodeDomainActivationPlan(fixture);
    const active = applyHostedDomainActivation(plan, createHostedDomainActivationState(plan), evidence);
    const rolledBack = rollbackHostedDomainActivation(plan, active);
    expect(rolledBack).toMatchObject({
      generation: 3,
      status: 'L1_ACTIVE',
      active_owner_node_id: fixture.source.owner_node_id,
      h6_traffic_status: 'shadow',
      h6_data_retained: true,
      sealed_artifact: evidence,
    });
  });

  it('resolves only the exact public Host from server-owned state', () => {
    const plan = parseSflHostedNodeDomainActivationPlan(fixture);
    const active = applyHostedDomainActivation(plan, createHostedDomainActivationState(plan), evidence);
    expect(resolveHostedActiveDomainContext(plan, active, `${fixture.domain}:443`)).toMatchObject({
      node_id: fixture.target.owner_node_id,
      mall_id: fixture.target.mall_id,
    });
    expect(() => resolveHostedActiveDomainContext(plan, active, `${fixture.domain}.evil`))
      .toThrow('SFL_HOSTED_ACTIVATION_HOST_UNKNOWN');
  });

  it('rejects mismatched or unsealed release evidence', () => {
    const plan = parseSflHostedNodeDomainActivationPlan(fixture);
    const initial = createHostedDomainActivationState(plan);
    expect(() => applyHostedDomainActivation(plan, initial, {
      ...evidence,
      target_release_target: '/releases/different',
    })).toThrow('SFL_HOSTED_ACTIVATION_ARTIFACT_MISMATCH');
    expect(() => applyHostedDomainActivation(plan, initial, {
      ...evidence,
      source_sha: 'not-a-sha',
    })).toThrow('SFL_HOSTED_ACTIVATION_ARTIFACT_IDENTITY_INVALID');
  });

  it('rejects replay from the already active state', () => {
    const plan = parseSflHostedNodeDomainActivationPlan(fixture);
    const active = applyHostedDomainActivation(plan, createHostedDomainActivationState(plan), evidence);
    expect(() => applyHostedDomainActivation(plan, active, evidence))
      .toThrow('SFL_HOSTED_ACTIVATION_STATE_INVALID');
  });

  it.each([
    ['client authority', { client_node_id: 'node:forged:l2' }, 'SFL_HOSTED_ACTIVATION_PLAN_INVALID'],
    ['production apply', { production_apply_allowed: true }, 'SFL_HOSTED_ACTIVATION_LIFECYCLE_INVALID'],
    ['same owner', { target: { ...fixture.target, owner_node_id: fixture.source.owner_node_id } }, 'SFL_HOSTED_ACTIVATION_TRANSFER_INVALID'],
  ])('rejects %s in the prepared plan', (_name, patch, error) => {
    expect(() => parseSflHostedNodeDomainActivationPlan({ ...fixture, ...patch })).toThrow(error);
  });

  it('rejects weakened atomic and network constraints', () => {
    expect(() => parseSflHostedNodeDomainActivationPlan({
      ...fixture,
      transition_constraints: { ...fixture.transition_constraints, no_unowned_domain_window: false },
    })).toThrow('SFL_HOSTED_ACTIVATION_TRANSITION_UNSAFE');
    expect(() => parseSflHostedNodeDomainActivationPlan({
      ...fixture,
      network_constraints: { ...fixture.network_constraints, no_dns_change: false },
    })).toThrow('SFL_HOSTED_ACTIVATION_NETWORK_UNSAFE');
  });
});
