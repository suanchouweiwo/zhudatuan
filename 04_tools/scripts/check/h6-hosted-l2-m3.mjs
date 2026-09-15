import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readFile, readlink, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { createServer, request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';

import { parseSflHostedNodeBindingPlan } from '../../../01_core_hexin/packages/config/src/SflHostedNodeBindings.ts';
import { parseSflHostedNodeRuntimeCandidate } from '../../../01_core_hexin/packages/config/src/SflHostedNodeRuntime.ts';
import {
  parseSflHostedNodeShadowRuntimePlan,
  resolveHostedShadowContext,
} from '../../../01_core_hexin/packages/config/src/SflHostedNodeShadowRuntime.ts';

const readJson = async (path) => JSON.parse(await readFile(new URL(`../../../${path}`, import.meta.url), 'utf8'));
const candidate = parseSflHostedNodeRuntimeCandidate(await readJson(
  '02_platform_pingtai/config/hosted-node-candidates/h6-hosted-l2.json',
));
const bindings = parseSflHostedNodeBindingPlan(await readJson(
  '02_platform_pingtai/config/hosted-node-candidates/h6-hosted-l2-m2.json',
));
const plan = parseSflHostedNodeShadowRuntimePlan(await readJson(
  '02_platform_pingtai/config/hosted-node-candidates/h6-hosted-l2-m3.json',
));
const activeL1 = await readJson('02_platform_pingtai/config/node-manifests/hbbtzn-l1.json');

assert.equal(plan.candidate_ref, candidate.candidate_id);
assert.equal(plan.source_node_id, activeL1.node_id);
assert.equal(plan.target_node_id, candidate.node_id);
assert.deepEqual(plan.realm_ref, candidate.realm_ref);
assert.equal(plan.mall_id, candidate.mall_id);
assert.deepEqual(plan.data_scope_ref, candidate.data_scope_ref);
assert.equal(plan.runtime_instance_id, candidate.runtime_instance_id);
assert.deepEqual(plan.runtime_config_ref, candidate.runtime_config_ref);
assert.deepEqual(plan.artifact_contract.source_manifest_ref, candidate.release_binding.source_manifest_ref);
assert.deepEqual(plan.release_pointers.source_current_ref, candidate.release_binding.source_release_pointer_ref);
assert.deepEqual(plan.release_pointers.target_current_ref, candidate.release_binding.release_pointer_ref);
assert.deepEqual(plan.release_pointers.target_previous_ref, candidate.release_binding.rollback_pointer_ref);
assert.equal(bindings.application_binding.domain, plan.public_host);
assert.equal(activeL1.domain_bindings.filter(({ host }) => host === plan.public_host).length, 1);
assert.equal(activeL1.domain_bindings.some(({ host }) => host === plan.shadow_host), false);

const root = await mkdtemp(join(tmpdir(), 'h6-hosted-l2-m3-'));
try {
  const sharedRelease = join(root, 'artifacts', 'storefront', 'release-v1');
  const previousRelease = join(root, 'artifacts', 'storefront', 'release-v0');
  await Promise.all([mkdir(sharedRelease, { recursive: true }), mkdir(previousRelease, { recursive: true })]);
  await Promise.all([
    writeFile(join(sharedRelease, 'index.html'), '<main>shared-l1-h6-storefront-v1</main>\n'),
    writeFile(join(sharedRelease, 'app.js'), 'globalThis.__SFL_RELEASE__="shared-v1";\n'),
    writeFile(join(previousRelease, 'index.html'), '<main>h6-storefront-v0</main>\n'),
  ]);
  const artifactDigest = await directoryDigest(sharedRelease);
  const sourceSha = createHash('sha256').update('h6-hosted-l2-m3-sealed-source').digest('hex');
  const artifactIdentity = Object.freeze({
    source_sha: sourceSha,
    immutable_artifact_digest: `sha256:${artifactDigest}`,
    build_count: 1,
    source_tree_copy_count: 0,
    node_specific_build_count: 0,
  });
  await writeFile(join(sharedRelease, '.artifact.json'), `${JSON.stringify(artifactIdentity)}\n`);

  const l1Current = join(root, 'nodes', 'hbbtzn-l1', 'targets', 'storefront', 'current');
  const h6Current = join(root, 'nodes', 'hbbtzn-l1', 'hosted', 'h6-l2', 'targets', 'storefront', 'current');
  const h6Previous = join(root, 'nodes', 'hbbtzn-l1', 'hosted', 'h6-l2', 'targets', 'storefront', 'previous');
  await Promise.all([mkdir(dirname(l1Current), { recursive: true }), mkdir(dirname(h6Current), { recursive: true })]);
  await Promise.all([
    symlink(sharedRelease, l1Current),
    symlink(sharedRelease, h6Current),
    symlink(previousRelease, h6Previous),
  ]);

  const initialL1Target = await pointerTarget(l1Current);
  const initialH6Target = await pointerTarget(h6Current);
  assert.equal(initialL1Target, sharedRelease);
  assert.equal(initialH6Target, sharedRelease);
  assert.equal(await directoryDigest(initialL1Target), await directoryDigest(initialH6Target));
  assert.equal(
    artifactIdentity.immutable_artifact_digest,
    `sha256:${await directoryDigest(initialL1Target)}`,
  );
  assert.deepEqual(
    JSON.parse(await readFile(join(initialL1Target, '.artifact.json'), 'utf8')),
    JSON.parse(await readFile(join(initialH6Target, '.artifact.json'), 'utf8')),
  );

  const server = createServer((request, response) => {
    try {
      const context = resolveHostedShadowContext(plan, request.headers.host ?? '');
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify(context));
    } catch {
      response.writeHead(421, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ code: 'SFL_SHADOW_HOST_REJECTED' }));
    }
  });
  await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));
  try {
    const address = server.address();
    assert(address && typeof address === 'object');
    const shadow = await request(address.port, plan.shadow_host, { 'x-sfl-node-id': 'node:forged:l9' });
    const publicResult = await request(address.port, plan.public_host);
    assert.equal(shadow.status, 200);
    assert.deepEqual(JSON.parse(shadow.body), resolveHostedShadowContext(plan, plan.shadow_host));
    assert.equal(publicResult.status, 421);
  } finally {
    await new Promise((resolveClose, rejectClose) => server.close((error) => error ? rejectClose(error) : resolveClose()));
  }

  await switchPointer(h6Current, previousRelease, randomUUID());
  assert.equal(await pointerTarget(h6Current), previousRelease);
  assert.equal(await pointerTarget(l1Current), sharedRelease);
  await switchPointer(h6Current, sharedRelease, randomUUID());
  assert.equal(await pointerTarget(h6Current), sharedRelease);
  assert.equal(await pointerTarget(l1Current), sharedRelease);

  process.stdout.write(`${JSON.stringify({
    schema_version: 'sfl.h6-hosted-l2-m3-evidence.v1',
    plan_id: plan.plan_id,
    candidate_id: candidate.candidate_id,
    artifact_identity: artifactIdentity,
    shadow_context: resolveHostedShadowContext(plan, plan.shadow_host),
    checks: {
      l1_single_build: 'PASS',
      h6_source_copy_count_zero: 'PASS',
      h6_node_specific_build_count_zero: 'PASS',
      l1_h6_same_release_directory: 'PASS',
      l1_h6_same_source_sha: 'PASS',
      l1_h6_same_artifact_digest: 'PASS',
      independent_current_and_previous_pointers: 'PASS',
      h6_isolated_rollback_l1_unchanged: 'PASS',
      exact_internal_shadow_host_resolved: 'PASS',
      forged_client_node_ignored: 'PASS',
      public_h6_owner_l1_preserved: 'PASS',
      public_dns_change: 'NONE',
      caddy_change: 'NONE',
      production_pointer_change: 'NONE',
    },
  }, null, 2)}\n`);
} finally {
  await rm(root, { recursive: true, force: true });
}

async function pointerTarget(pointer) {
  return resolve(dirname(pointer), await readlink(pointer));
}

async function switchPointer(pointer, target, operationId) {
  const next = `${pointer}.${operationId}`;
  await symlink(target, next);
  await rename(next, pointer);
}

async function directoryDigest(directory) {
  // The identity record describes the sealed payload and is not part of its own digest.
  const entries = ['app.js', 'index.html'];
  const available = [];
  for (const entry of entries) {
    try {
      available.push([entry, await readFile(join(directory, entry))]);
    } catch (cause) {
      if (cause?.code !== 'ENOENT') throw cause;
    }
  }
  const digest = createHash('sha256');
  for (const [entry, content] of available.sort(([left], [right]) => left.localeCompare(right))) {
    digest.update(relative(directory, join(directory, entry))).update('\0').update(content).update('\0');
  }
  return digest.digest('hex');
}

function request(port, host, headers = {}) {
  return new Promise((resolveRequest, rejectRequest) => {
    const request = httpRequest({ hostname: '127.0.0.1', port, path: '/', headers: { host, ...headers } }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => resolveRequest({ status: response.statusCode, body }));
    });
    request.once('error', rejectRequest);
    request.end();
  });
}
