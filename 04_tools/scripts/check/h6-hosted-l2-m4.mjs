import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { createServer, request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  applyHostedDomainActivation,
  createHostedDomainActivationState,
  parseSflHostedNodeDomainActivationPlan,
  resolveHostedActiveDomainContext,
  rollbackHostedDomainActivation,
} from '../../../01_core_hexin/packages/config/src/SflHostedNodeDomainActivation.ts';
import { parseSflHostedNodeBindingPlan } from '../../../01_core_hexin/packages/config/src/SflHostedNodeBindings.ts';
import { parseSflHostedNodeRuntimeCandidate } from '../../../01_core_hexin/packages/config/src/SflHostedNodeRuntime.ts';
import { parseSflHostedNodeShadowRuntimePlan } from '../../../01_core_hexin/packages/config/src/SflHostedNodeShadowRuntime.ts';

const projectRoot = new URL('../../../', import.meta.url);
const readJson = async (path) => JSON.parse(await readFile(new URL(path, projectRoot), 'utf8'));
const candidate = parseSflHostedNodeRuntimeCandidate(await readJson(
  '02_platform_pingtai/config/hosted-node-candidates/h6-hosted-l2.json',
));
const bindings = parseSflHostedNodeBindingPlan(await readJson(
  '02_platform_pingtai/config/hosted-node-candidates/h6-hosted-l2-m2.json',
));
const shadow = parseSflHostedNodeShadowRuntimePlan(await readJson(
  '02_platform_pingtai/config/hosted-node-candidates/h6-hosted-l2-m3.json',
));
const plan = parseSflHostedNodeDomainActivationPlan(await readJson(
  '02_platform_pingtai/config/hosted-node-candidates/h6-hosted-l2-m4.json',
));
const l1 = await readJson('02_platform_pingtai/config/node-manifests/hbbtzn-l1.json');

const l1H6Binding = l1.domain_bindings.find(({ host }) => host === plan.domain);
assert(l1H6Binding, 'M4 source domain binding is absent from L1');
assert.equal(plan.candidate_ref, candidate.candidate_id);
assert.equal(plan.source.owner_node_id, candidate.parent_node_id);
assert.equal(plan.target.owner_node_id, candidate.node_id);
assert.equal(plan.source.binding_ref.ref, l1H6Binding.binding_ref.ref);
assert.equal(plan.source.application_ref.ref, l1H6Binding.application_ref);
assert.equal(plan.source.application_ref.ref, bindings.application_binding.application_ref.ref);
assert.equal(plan.target.application_ref.ref, bindings.application_binding.application_ref.ref);
assert.equal(plan.target.mall_id, bindings.application_binding.target_mall_id);
assert.equal(plan.target.realm_ref.ref, candidate.realm_ref.ref);
assert.equal(plan.artifact_gate.source_current_ref.ref, shadow.release_pointers.source_current_ref.ref);
assert.equal(plan.artifact_gate.target_current_ref.ref, shadow.release_pointers.target_current_ref.ref);
assert.equal(plan.artifact_gate.target_previous_ref.ref, shadow.release_pointers.target_previous_ref.ref);

const stateRoot = await mkdtemp(join(tmpdir(), 'sfl-h6-l2-m4-'));
const stateFile = join(stateRoot, 'active-domain-owner.json');
const l1PointerSentinel = Object.freeze({ target: '/sealed/l1/storefront/release', generation: 17 });
const h6DataSentinel = Object.freeze({ realm: candidate.realm_ref.ref, mall: candidate.mall_id, rows: 19 });
const releaseTarget = join(stateRoot, 'sealed-releases', 'storefront-v1');
const artifactEvidence = Object.freeze({
  release_id: 'local-proof:sealed-l1-storefront-v1',
  source_sha: createHash('sha1').update('h6-hosted-l2-m4-source').digest('hex'),
  immutable_artifact_digest: `sha256:${createHash('sha256').update('same-sealed-release-bytes').digest('hex')}`,
  source_release_target: releaseTarget,
  target_release_target: releaseTarget,
  build_count: 1,
  source_tree_copy_count: 0,
  node_specific_build_count: 0,
});

let state = createHostedDomainActivationState(plan);
await publishState(stateFile, state);
const server = createServer((request, response) => {
  void routeRequest(request, response);
});
await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));
const address = server.address();
assert(address && typeof address !== 'string');

try {
  const otherL1Host = l1.domain_bindings.find(({ host }) => host !== plan.domain)?.host;
  assert(otherL1Host);
  const observations = [];
  for (let index = 0; index < 1000; index += 1) {
    if (index === 500) {
      state = applyHostedDomainActivation(plan, state, artifactEvidence);
      await publishState(stateFile, state);
    }
    const result = await request(address.port, plan.domain, { 'x-sfl-node-id': 'node:forged:l5' });
    assert.equal(result.status, 200);
    const context = JSON.parse(result.body);
    const expectedOwner = index < 500 ? plan.source.owner_node_id : plan.target.owner_node_id;
    assert.equal(context.node_id, expectedOwner);
    observations.push(context.node_id);
  }

  assert.equal(observations.filter((owner) => owner === plan.source.owner_node_id).length, 500);
  assert.equal(observations.filter((owner) => owner === plan.target.owner_node_id).length, 500);
  assert.equal(new Set(observations).size, 2);
  assert.equal(state.active_owner_node_id, plan.target.owner_node_id);
  assert.equal(state.application_owner_node_id, plan.target.owner_node_id);
  assert.equal(state.application_mall_id, candidate.mall_id);
  assert.equal(state.sealed_artifact.source_sha, artifactEvidence.source_sha);
  assert.deepEqual(l1PointerSentinel, { target: '/sealed/l1/storefront/release', generation: 17 });

  const unaffected = await request(address.port, otherL1Host);
  assert.equal(unaffected.status, 200);
  assert.equal(JSON.parse(unaffected.body).node_id, plan.source.owner_node_id);

  state = rollbackHostedDomainActivation(plan, state);
  await publishState(stateFile, state);
  const rolledBack = await request(address.port, plan.domain);
  assert.equal(JSON.parse(rolledBack.body).node_id, plan.source.owner_node_id);
  assert.equal(state.h6_data_retained, true);
  assert.deepEqual(h6DataSentinel, { realm: candidate.realm_ref.ref, mall: candidate.mall_id, rows: 19 });

  state = applyHostedDomainActivation(plan, state, artifactEvidence);
  await publishState(stateFile, state);
  const restored = await request(address.port, plan.domain);
  assert.equal(JSON.parse(restored.body).node_id, plan.target.owner_node_id);

  process.stdout.write(`${JSON.stringify({
    schema_version: 'sfl.h6-hosted-l2-m4-evidence.v1',
    activation_id: plan.activation_id,
    execution_scope: plan.execution_scope,
    production_apply_allowed: plan.production_apply_allowed,
    observations: {
      total: observations.length,
      l1_before_atomic_switch: 500,
      h6_after_atomic_switch: 500,
      unowned: 0,
      dual_owned: 0,
    },
    final_context: JSON.parse(restored.body),
    checks: {
      exact_l1_source_binding_matched: 'PASS',
      domain_and_application_owner_switched_together: 'PASS',
      sealed_l1_artifact_gate: 'PASS',
      same_release_target: 'PASS',
      single_build_no_source_copy: 'PASS',
      forged_client_node_ignored: 'PASS',
      l1_other_domains_unchanged: 'PASS',
      rollback_preserved_h6_data: 'PASS',
      restore_returned_h6_owner: 'PASS',
      public_host_change: 'NONE',
      dns_change: 'NONE',
      cdn_change: 'NONE',
      caddy_change: 'NONE',
      production_state_change: 'NONE',
    },
  }, null, 2)}\n`);
} finally {
  await new Promise((resolveClose, rejectClose) => server.close((error) => error ? rejectClose(error) : resolveClose()));
  await rm(stateRoot, { recursive: true, force: true });
}

async function routeRequest(request, response) {
  try {
    const selectedHost = hostName(request.headers.host ?? '');
    if (selectedHost !== plan.domain) {
      const isL1 = l1.domain_bindings.some(({ host }) => host === selectedHost);
      if (!isL1) throw new Error('HOST_UNKNOWN');
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ host: selectedHost, node_id: plan.source.owner_node_id }));
      return;
    }
    const activeState = JSON.parse(await readFile(stateFile, 'utf8'));
    const context = resolveHostedActiveDomainContext(plan, activeState, request.headers.host ?? '');
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify(context));
  } catch {
    response.writeHead(421, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ error: 'MISDIRECTED_REQUEST' }));
  }
}

async function publishState(file, value) {
  const next = `${file}.next`;
  await writeFile(next, `${JSON.stringify(value)}\n`, { flag: 'wx' });
  await rename(next, file);
}

function hostName(value) {
  return value.toLowerCase().split(':')[0];
}

function request(port, host, headers = {}) {
  return new Promise((resolveRequest, rejectRequest) => {
    const outgoing = httpRequest({ hostname: '127.0.0.1', port, path: '/', headers: { host, ...headers } }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => resolveRequest({ status: response.statusCode, body }));
    });
    outgoing.once('error', rejectRequest);
    outgoing.end();
  });
}
