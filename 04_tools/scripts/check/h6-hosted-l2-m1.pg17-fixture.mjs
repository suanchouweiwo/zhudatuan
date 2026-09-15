import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { parseSflHostedNodeRuntimeCandidate } from '../../../01_core_hexin/packages/config/src/SflHostedNodeRuntime.ts';
import { repositoryRoot } from '../lib/RepositoryRoot.mjs';

const candidatePath = '02_platform_pingtai/config/hosted-node-candidates/h6-hosted-l2.json';
const planPath = '02_platform_pingtai/config/hosted-node-candidates/h6-hosted-l2-m1.json';
const candidate = parseSflHostedNodeRuntimeCandidate(JSON.parse(await readFile(join(repositoryRoot, candidatePath), 'utf8')));
const plan = JSON.parse(await readFile(join(repositoryRoot, planPath), 'utf8'));
const requestKeys = [
  'effective_at', 'idempotency_key', 'mall_id', 'node_id', 'node_profile',
  'parent_node_id', 'realm_id', 'requested_by', 'signed_level', 'trace_id',
];

assert.deepEqual(Object.keys(plan).sort(), [
  'candidate_ref', 'environment', 'mall', 'operating_entity', 'production_apply_allowed',
  'provision_request', 'realm', 'schema_version',
]);
assert.equal(plan.schema_version, 'sfl.h6-hosted-l2-m1-plan.v1');
assert.equal(plan.candidate_ref, candidate.candidate_id);
assert.equal(plan.environment, 'isolated-postgres-17');
assert.equal(plan.production_apply_allowed, false);
assert.equal(plan.operating_entity.kind, 'enterprise');
assert.equal(plan.operating_entity.parent_id, 'organization-platform-root');
assert.equal(plan.mall.kind, 'mall');
assert.equal(plan.mall.parent_id, plan.operating_entity.id);
assert.equal(plan.mall.id, candidate.mall_id);
assert.deepEqual(Object.keys(plan.provision_request).sort(), requestKeys);
assert.equal(plan.realm.id, candidate.realm_ref.ref);
assert.equal(plan.realm.node_id, candidate.node_id);
assert.equal(plan.realm.mall_id, candidate.mall_id);
assert.equal(plan.realm.node_profile, candidate.node_profile);
assert.equal(plan.realm.host_node_id, null);
assert.equal(plan.provision_request.node_id, candidate.node_id);
assert.equal(plan.provision_request.parent_node_id, candidate.parent_node_id);
assert.equal(plan.provision_request.realm_id, candidate.realm_ref.ref);
assert.equal(plan.provision_request.mall_id, candidate.mall_id);
assert.equal(plan.provision_request.node_profile, candidate.node_profile);
assert.equal(plan.provision_request.signed_level, candidate.signed_level);
assert.match(candidate.node_id, /^node:[a-z0-9][a-z0-9-]{0,62}:l[0-9]{1,3}$/);
assert.match(candidate.realm_ref.ref, /^realm:[a-z0-9][a-z0-9-]{0,62}$/);

const identifier = randomUUID().replaceAll('-', '').slice(0, 16);
const container = `zhudatuan-h6-l2-m1-${identifier}`;
const database = 'zhudatuan_h6_l2_m1';
const password = `H6HostedL2${identifier}A`;

try {
  await run('docker', ['info', '--format', '{{.ServerVersion}}'], { quiet: true });
  await run('docker', [
    'run', '-d', '--rm', '--name', container,
    '-e', `POSTGRES_PASSWORD=${password}`,
    '-e', `POSTGRES_DB=${database}`,
    '-p', '127.0.0.1::5432',
    'postgres:17-alpine',
  ], { quiet: true });
  await waitForPostgres();

  const baseSql = await Promise.all([
    '02_platform_pingtai/database/supabase/tests/sfl_hosted_node_provisioning_bootstrap.sql',
    '02_platform_pingtai/database/supabase/migrations/20260821014000_create_organization_partner.sql',
    '02_platform_pingtai/database/supabase/migrations/20260911200000_create_sfl_node_sovereignty.sql',
    '02_platform_pingtai/database/supabase/migrations/20260911210000_create_sfl_hosted_node_provisioning.sql',
    '02_platform_pingtai/database/supabase/migrations/20260912010000_create_sfl_node_context_scope.sql',
    '02_platform_pingtai/database/supabase/migrations/20260913023000_enforce_sfl_vertical_level_adjacency.sql',
  ].map((path) => readFile(join(repositoryRoot, path), 'utf8')));
  baseSql.splice(1, 0, 'create schema partner;');
  await psql(baseSql.join('\n'), { quiet: true });

  const protectedBefore = await jsonQuery(protectedNodeQuery());
  await psql(`
    insert into organization.organization(
      id,kind,parent_id,name,timezone,status,version,created_at,updated_at
    ) values
      ('organization-platform-root','platform',null,'H6 M1 isolated root','Asia/Shanghai','active',1,
        ${literal(plan.operating_entity.created_at)}::timestamptz,${literal(plan.operating_entity.created_at)}::timestamptz),
      (${literal(plan.operating_entity.id)},${literal(plan.operating_entity.kind)},${literal(plan.operating_entity.parent_id)},
        ${literal(plan.operating_entity.name)},${literal(plan.operating_entity.timezone)},${literal(plan.operating_entity.status)},
        ${plan.operating_entity.version},${literal(plan.operating_entity.created_at)}::timestamptz,
        ${literal(plan.operating_entity.created_at)}::timestamptz),
      (${literal(plan.mall.id)},${literal(plan.mall.kind)},${literal(plan.mall.parent_id)},${literal(plan.mall.name)},
        ${literal(plan.mall.timezone)},${literal(plan.mall.status)},${plan.mall.version},
        ${literal(plan.mall.created_at)}::timestamptz,${literal(plan.mall.created_at)}::timestamptz);
    insert into organization.unitclosure(ancestor_id,descendant_id,depth) values
      ('organization-platform-root','organization-platform-root',0),
      (${literal(plan.operating_entity.id)},${literal(plan.operating_entity.id)},0),
      (${literal(plan.mall.id)},${literal(plan.mall.id)},0),
      ('organization-platform-root',${literal(plan.operating_entity.id)},1),
      (${literal(plan.operating_entity.id)},${literal(plan.mall.id)},1),
      ('organization-platform-root',${literal(plan.mall.id)},2);
    insert into identity.realm(
      id,node_id,status,node_profile,mall_id,host_node_id,host_node_profile,created_at,updated_at
    ) values(
      ${literal(plan.realm.id)},${literal(plan.realm.node_id)},${literal(plan.realm.status)},
      ${literal(plan.realm.node_profile)},${literal(plan.realm.mall_id)},null,null,
      ${literal(plan.realm.created_at)}::timestamptz,${literal(plan.realm.created_at)}::timestamptz
    );
    select * from organization.provision_hosted_node(${literal(JSON.stringify(plan.provision_request))}::jsonb);
  `, { quiet: true });

  await run('docker', [
    'exec', container, 'psql', '-X', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', database,
    '-c', `alter role zhudatuanprovisioningapi login password '${password}';`,
  ], { quiet: true });

  const observed = await jsonQuery(`
    select jsonb_build_object(
      'context',(select to_jsonb(context) from organization.resolve_node_context(${literal(candidate.node_id)}) context),
      'realm',(select to_jsonb(realm) from identity.realm realm where realm.id=${literal(candidate.realm_ref.ref)}),
      'operating_entity',(select to_jsonb(entity) from organization.organization entity where entity.id=${literal(plan.operating_entity.id)}),
      'mall',(select to_jsonb(mall) from organization.organization mall where mall.id=${literal(plan.mall.id)}),
      'mall_ancestors',(select coalesce(jsonb_agg(jsonb_build_object('id',ancestor.id,'kind',ancestor.kind,'distance',closure.depth)
          order by closure.depth),'[]'::jsonb)
        from organization.unitclosure closure
        join organization.organization ancestor on ancestor.id=closure.ancestor_id
        where closure.descendant_id=${literal(plan.mall.id)}),
      'provisioning',(select to_jsonb(provisioning) from organization.hostednodeprovisioning provisioning where provisioning.node_id=${literal(candidate.node_id)}),
      'self',(select coalesce(jsonb_agg(to_jsonb(scope) order by scope.distance),'[]'::jsonb)
        from organization.resolve_node_scope_self(${literal(candidate.line_id)},${literal(candidate.node_id)}) scope),
      'ancestors',(select coalesce(jsonb_agg(to_jsonb(scope) order by scope.distance),'[]'::jsonb)
        from organization.resolve_node_scope_ancestors(${literal(candidate.line_id)},${literal(candidate.node_id)}) scope),
      'replayed',(select replayed from organization.provision_hosted_node(${literal(JSON.stringify(plan.provision_request))}::jsonb)),
      'runtime_can_resolve',has_function_privilege('zhudatuanprovisioningapi','organization.resolve_node_context(text)','execute'),
      'runtime_can_provision',has_function_privilege('zhudatuanprovisioningapi','organization.provision_hosted_node(jsonb)','execute'),
      'runtime_can_mutate_node_table',has_table_privilege('zhudatuanprovisioningapi','organization.node','insert,update,delete')
    )::text;
  `);
  const protectedAfter = await jsonQuery(protectedNodeQuery());

  assert.deepEqual(protectedAfter, protectedBefore);
  assert.deepEqual({
    line_id: observed.context.line_id,
    node_id: observed.context.node_id,
    parent_node_id: observed.context.parent_node_id,
    signed_level: observed.context.signed_level,
    sovereignty_tier: observed.context.sovereignty_tier,
    node_profile: observed.context.node_profile,
    realm_id: observed.context.realm_id,
    mall_id: observed.context.mall_id,
    host_sovereign_node_id: observed.context.host_sovereign_node_id,
    status: observed.context.status,
  }, {
    line_id: candidate.line_id,
    node_id: candidate.node_id,
    parent_node_id: candidate.parent_node_id,
    signed_level: 'L2',
    sovereignty_tier: 'hosted',
    node_profile: 'operating_mall',
    realm_id: candidate.realm_ref.ref,
    mall_id: candidate.mall_id,
    host_sovereign_node_id: candidate.host_sovereign_node_id,
    status: 'active',
  });
  assert.equal(observed.realm.node_id, candidate.node_id);
  assert.equal(observed.realm.host_node_id, null);
  assert.equal(observed.operating_entity.kind, 'enterprise');
  assert.equal(observed.operating_entity.parent_id, 'organization-platform-root');
  assert.equal(observed.mall.kind, 'mall');
  assert.equal(observed.mall.parent_id, plan.operating_entity.id);
  assert.deepEqual(observed.mall_ancestors.map((entry) => [entry.id, entry.kind, entry.distance]), [
    [plan.mall.id, 'mall', 0],
    [plan.operating_entity.id, 'enterprise', 1],
    ['organization-platform-root', 'platform', 2],
  ]);
  assert.equal(observed.provisioning.idempotency_key, plan.provision_request.idempotency_key);
  assert.equal(observed.replayed, true);
  assert.deepEqual(observed.self.map((entry) => [entry.node_id, entry.distance]), [[candidate.node_id, 0]]);
  assert.deepEqual(observed.ancestors.map((entry) => [entry.node_id, entry.distance]), [
    ['node:hbbtzn:l1', 1],
    ['node:zhudatuan:l0', 2],
  ]);
  assert.equal(observed.runtime_can_resolve, true);
  assert.equal(observed.runtime_can_provision, true);
  assert.equal(observed.runtime_can_mutate_node_table, false);

  await psql(`
    do $guard$
    begin
      begin
        perform organization.provision_hosted_node(
          ${literal(JSON.stringify(plan.provision_request))}::jsonb || jsonb_build_object('client_node_id','node:forged:l2')
        );
        raise exception 'H6_CLIENT_AUTHORITY_INJECTION_ACCEPTED';
      exception when others then
        if sqlerrm not like '%SFL_HOSTED_NODE_PROVISIONING_REQUEST_INVALID%' then raise; end if;
      end;
    end
    $guard$;
  `, { quiet: true });

  process.stdout.write(`${JSON.stringify({
    schema_version: 'sfl.h6-hosted-l2-m1-evidence.v1',
    candidate_id: candidate.candidate_id,
    environment: plan.environment,
    production_apply_allowed: plan.production_apply_allowed,
    resolved_context: observed.context,
    ancestry: observed.ancestors.map(({ node_id, distance }) => ({ node_id, distance })),
    checks: {
      database_identifiers_valid: 'PASS',
      realm_and_mall_entities_persisted: 'PASS',
      mall_organization_ancestry_indexed: 'PASS',
      hosted_l2_provisioned: 'PASS',
      parent_and_sovereign_host_l1: 'PASS',
      l0_l1_ancestry_indexed: 'PASS',
      l0_l1_rows_unchanged: 'PASS',
      idempotent_replay: 'PASS',
      server_authoritative_resolution: 'PASS',
      client_authority_injection_rejected: 'PASS',
      runtime_table_mutation_denied: 'PASS',
      production_mutation: 'NONE',
    },
  }, null, 2)}\n`);
} finally {
  await run('docker', ['rm', '-f', container], { allowFailure: true, quiet: true });
}

function protectedNodeQuery() {
  return `select jsonb_build_object(
    'l0',(select to_jsonb(node) from organization.node node where node.id='node:zhudatuan:l0'),
    'l1',(select to_jsonb(node) from organization.node node where node.id='node:hbbtzn:l1')
  )::text;`;
}

function literal(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

async function jsonQuery(sql) {
  return JSON.parse((await capture('docker', [
    'exec', container, 'psql', '-X', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', database, '-c', sql,
  ])).trim());
}

async function psql(sql, options = {}) {
  return run('docker', ['exec', '-i', container, 'psql', '-X', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', database, '-f', '-'], {
    ...options,
    input: sql,
  });
}

async function waitForPostgres() {
  for (let attempt = 1; attempt <= 60; attempt += 1) {
    const ready = await run('docker', ['exec', container, 'pg_isready', '-U', 'postgres', '-d', database], { allowFailure: true, quiet: true });
    if (ready === 0) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('H6_HOSTED_L2_M1_POSTGRES_NOT_READY');
}

function run(command, arguments_, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, arguments_, {
      cwd: repositoryRoot,
      env: process.env,
      stdio: [options.input === undefined ? 'ignore' : 'pipe', options.quiet ? 'ignore' : 'inherit', options.quiet ? 'ignore' : 'inherit'],
    });
    if (options.input !== undefined) child.stdin.end(options.input);
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0 || options.allowFailure) resolve(code ?? 1);
      else reject(new Error(`COMMAND_FAILED:${command}:${code ?? signal ?? 'unknown'}`));
    });
  });
}

function capture(command, arguments_) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, arguments_, { cwd: repositoryRoot, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) resolve(stdout);
      else reject(new Error(`COMMAND_FAILED:${command}:${code ?? signal ?? 'unknown'}:${stderr.trim()}`));
    });
  });
}
