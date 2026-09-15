import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { parseSflHostedNodeBindingPlan } from '../../../01_core_hexin/packages/config/src/SflHostedNodeBindings.ts';
import { parseSflHostedNodeRuntimeCandidate } from '../../../01_core_hexin/packages/config/src/SflHostedNodeRuntime.ts';

const readJson = async (path) => JSON.parse(await readFile(new URL(`../../../${path}`, import.meta.url), 'utf8'));
const candidate = parseSflHostedNodeRuntimeCandidate(await readJson(
  '02_platform_pingtai/config/hosted-node-candidates/h6-hosted-l2.json',
));
const plan = parseSflHostedNodeBindingPlan(await readJson(
  '02_platform_pingtai/config/hosted-node-candidates/h6-hosted-l2-m2.json',
));
const activeL1 = await readJson('02_platform_pingtai/config/node-manifests/hbbtzn-l1.json');
const activeH6 = activeL1.domain_bindings.filter(({ host }) => host === 'h6.hbbtzn.com');

assert.equal(plan.candidate_ref, candidate.candidate_id);
assert.equal(plan.node_id, candidate.node_id);
assert.equal(plan.parent_node_id, candidate.parent_node_id);
assert.deepEqual(plan.realm_ref, candidate.realm_ref);
assert.equal(plan.mall_id, candidate.mall_id);
assert.equal(plan.active_binding_owner_node_id, activeL1.node_id);
assert.equal(plan.production_apply_allowed, false);
assert.equal(plan.traffic_status, 'shadow');
assert.equal(activeH6.length, 1);
assert.equal(activeH6[0].application_ref, plan.application_binding.application_ref.ref);
assert.equal(activeH6[0].application_ref, candidate.applications[0]?.ref);
assert.equal(plan.application_binding.source_mall_id, activeL1.mall_id);
assert.equal(plan.application_binding.target_mall_id, candidate.mall_id);
assert.equal(plan.application_binding.domain, candidate.domain_bindings[0]?.host);
assert.equal(plan.application_binding.activation_gate, 'M4_DOMAIN_OWNERSHIP_TRANSFER');
assert.equal(plan.application_binding.preserve_application_id, true);

const targets = new Map([
  ['resource', candidate.resource_binding_set_ref],
  ['secret', candidate.secret_binding_set_ref],
  ['payment', candidate.payment_binding_refs[0]],
  ['callback', candidate.callback_binding_refs[0]],
]);
const parentSources = new Map([
  ['resource', activeL1.resource_binding_set_ref],
  ['secret', activeL1.secret_binding_set_ref],
  ['payment', activeL1.payment_binding_refs[0]],
  ['callback', activeL1.callback_binding_refs[0]],
]);
const effective = plan.bindings.map((binding) => {
  assert.deepEqual(binding.binding_ref, targets.get(binding.kind));
  const source = binding.provider_mode === 'INHERIT_PARENT' ? parentSources.get(binding.kind) : binding.binding_ref;
  assert.deepEqual(binding.source_binding_ref, source);
  return Object.freeze({
    kind: binding.kind,
    logical_owner_node_id: binding.logical_owner_node_id,
    provider_mode: binding.provider_mode,
    provider_node_id: binding.provider_node_id,
    effective_binding_ref: binding.source_binding_ref,
  });
});

assert.deepEqual(Object.fromEntries(effective.map(({ kind, provider_mode }) => [kind, provider_mode])), {
  resource: 'INHERIT_PARENT',
  secret: 'OWN',
  payment: 'INHERIT_PARENT',
  callback: 'INHERIT_PARENT',
});
assert.equal(new Set(plan.bindings.map(({ binding_ref }) => `${binding_ref.ref}\0${binding_ref.version}`)).size, 4);
assert.equal(activeL1.domain_bindings.filter(({ host }) => host === plan.application_binding.domain).length, 1);
assert.equal(candidate.traffic_status, 'shadow');
assert.equal(candidate.active_binding_owner_node_id, activeL1.node_id);

const forbiddenSecretKeys = [];
walk(plan, [], (path, key) => {
  if (/^(?:password|token|private_key|secret_value|credential)$/i.test(key)) forbiddenSecretKeys.push([...path, key].join('.'));
});
assert.deepEqual(forbiddenSecretKeys, []);
assert.throws(
  () => parseSflHostedNodeBindingPlan({ ...plan, client_node_id: 'node:forged:l2' }),
  /SFL_HOSTED_BINDING_PLAN_INVALID/,
);

process.stdout.write(`${JSON.stringify({
  schema_version: 'sfl.h6-hosted-l2-m2-evidence.v1',
  plan_id: plan.plan_id,
  candidate_id: candidate.candidate_id,
  traffic_status: plan.traffic_status,
  application_binding: plan.application_binding,
  effective_provider_bindings: effective,
  checks: {
    independent_binding_versions: 'PASS',
    provider_mode_explicit: 'PASS',
    parent_provider_sources_exact: 'PASS',
    h6_secret_namespace_owned: 'PASS',
    existing_application_identity_preserved: 'PASS',
    application_target_isolated: 'PASS',
    l1_h6_active_binding_preserved: 'PASS',
    m4_activation_gate_required: 'PASS',
    no_dual_active_owner: 'PASS',
    client_authority_rejected: 'PASS',
    secret_material_absent: 'PASS',
    production_mutation: 'NONE',
  },
}, null, 2)}\n`);

function walk(value, path, visit) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => walk(item, [...path, String(index)], visit));
    return;
  }
  if (value === null || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    visit(path, key);
    walk(child, [...path, key], visit);
  }
}
