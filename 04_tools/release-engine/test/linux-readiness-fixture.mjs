#!/usr/bin/env node
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { chmod, lstat, mkdir, readFile, readlink, rename, rm, symlink, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const root = process.env.AI_DELIVERY_FIXTURE_ROOT;
const agent = process.env.AI_DELIVERY_FIXTURE_AGENT;
const port = Number(process.env.AI_DELIVERY_FIXTURE_PORT);
const unit = process.env.AI_DELIVERY_FIXTURE_UNIT;
const project = 'readiness-fixture';
const node = 'isolated';
const targetName = 'storefront';
const pointerRoot = join(root ?? '', 'target');
const policyRoot = join(root ?? '', 'policy');
const baselineLayerDigest = `sha256:${'1'.repeat(64)}`;
const candidateLayerDigest = `sha256:${'2'.repeat(64)}`;
const protectedUnits = [
  'sfl-storefront@hbbtzn-l1.service',
  'sfl-identity-api@hbbtzn-l1.service',
  'sfl-purchase-api@hbbtzn-l1.service',
  'sfl-web-api@hbbtzn-l1.service',
  'sfl-catalog-api@hbbtzn-l1.service',
  'sfl-catalog-jobs@hbbtzn-l1.service',
  'sfl-payment-webhook-api@hbbtzn-l1.service',
  'sfl-payment-jobs@hbbtzn-l1.service',
  'sfl-api-gateway@hbbtzn-l1.service',
  'sfl-cloudflared@hbbtzn-l1.service',
];
const productionPointers = [
  '/opt/sfl/nodes/hbbtzn-l1/current',
  '/opt/sfl/nodes/hbbtzn-l1/targets/storefront/current',
  '/opt/sfl/nodes/hbbtzn-l1/targets/storefront/candidate',
  '/opt/sfl/nodes/hbbtzn-l1/targets/storefront/runtime',
];
const serverSource = `import http from 'node:http';
import { readFile } from 'node:fs/promises';
const behavior = JSON.parse(await readFile(new URL('./behavior.json', import.meta.url), 'utf8'));
const port = Number(process.argv[2]);
if (behavior.mode === 'hard-fail') process.exit(7);
const started = Date.now();
const server = http.createServer((_request, response) => {
  const ready = behavior.mode === 'ready' || behavior.mode === 'delayed-listen' || (behavior.mode === 'eventual-ready' && Date.now() - started >= behavior.delayMs);
  response.statusCode = ready ? 200 : 503;
  response.setHeader('content-type', 'text/plain');
  response.end(ready ? 'READY' : 'NOT_READY');
});
const listen = () => server.listen(port, '127.0.0.1');
if (behavior.mode === 'delayed-listen') setTimeout(listen, behavior.delayMs);
else listen();
`;

try {
  validateInputs();
  const evidence = await executeFixture();
  const cleanup = await cleanupFixture();
  process.stdout.write(`${JSON.stringify({ ok: true, evidence, cleanup }, null, 2)}\n`);
} catch (error) {
  const cleanup = await cleanupFixture().catch((cleanupError) => ({ error: cleanupError.message }));
  process.stderr.write(`${JSON.stringify({ ok: false, error: { message: error.message, stack: error.stack }, cleanup }, null, 2)}\n`);
  process.exitCode = 1;
}

function validateInputs() {
  assert.equal(process.platform, 'linux');
  assert.equal(process.getuid?.(), 0);
  assert.match(root ?? '', /^\/opt\/ai-delivery\/fixtures\/readiness-[A-Za-z0-9-]+$/);
  assert.match(agent ?? '', /^\/opt\/ai-delivery\/fixtures\/readiness-[A-Za-z0-9-]+\/agent\.mjs$/);
  assert.match(unit ?? '', /^ai-delivery-readiness-[A-Za-z0-9-]+\.service$/);
  assert.ok(Number.isInteger(port) && port >= 1024 && port <= 65535);
}

async function executeFixture() {
  const sockets = await run('ss', ['-H', '-ltn']);
  assert.doesNotMatch(sockets.stdout, new RegExp(`:${port}(?:\\s|$)`));
  const loadState = await systemdProperty('LoadState');
  assert.equal(loadState, 'not-found');

  const productionBefore = {
    pointers: await pointerSnapshot(productionPointers),
    processes: await processSnapshot(protectedUnits),
  };
  await prepareLayout();
  await startTransientUnit();
  await waitForHttp(200, 5_000);
  const unitProperties = await systemdProperties(['DynamicUser', 'User', 'WorkingDirectory', 'ProtectSystem', 'ReadOnlyPaths', 'PrivateTmp', 'NoNewPrivileges']);
  assert.equal(unitProperties.DynamicUser, 'yes');
  assert.equal(unitProperties.ProtectSystem, 'strict');

  const baseline = join(pointerRoot, 'releases', 'baseline');
  const eventual = join(pointerRoot, 'releases', 'eventual');
  const hardFailure = join(pointerRoot, 'releases', 'hard-failure');
  const timeout = join(pointerRoot, 'releases', 'timeout');
  const baselineRuntime = layerPath(baselineLayerDigest);

  await atomicPointer(join(pointerRoot, 'candidate'), eventual);
  const delayed = await agentAction('activate', [
    '--approval', `${project}:${'b'.repeat(40)}`,
    '--expected-current', baseline,
  ]);
  assert.equal(delayed.result.readiness.status, 'ready');
  assert.ok(delayed.result.readiness.durationMs >= 1_500 && delayed.result.readiness.durationMs < 30_000, JSON.stringify(delayed.result.readiness));
  assert.ok(delayed.result.readiness.attempts > 1);
  assert.match(delayed.result.readiness.lastError.details.outputTail, /503/);

  const restored = await agentAction('rollback');
  assert.equal(restored.result.current, baseline);
  assert.equal(restored.result.runtime, baselineRuntime);
  assert.equal(restored.result.readiness.status, 'ready');
  assert.ok(restored.result.readiness.attempts > 1);

  await atomicPointer(join(pointerRoot, 'candidate'), hardFailure);
  const hard = await failedAgentAction('activate', [
    '--approval', `${project}:${'c'.repeat(40)}`,
    '--expected-current', baseline,
  ]);
  assert.equal(hard.code, 'CUTOVER_FAILED_AND_ROLLED_BACK', JSON.stringify(hard, null, 2));
  assert.equal(hard.details.candidateFailure.code, 'READINESS_HARD_FAILURE');
  assert.ok(hard.details.rollback.triggerDelayMs <= 3_000);
  assert.equal(hard.details.rollback.finalCurrent, baseline);
  assert.equal(hard.details.rollback.finalRuntime, baselineRuntime);
  assert.equal(hard.details.rollback.readiness.status, 'ready');

  await atomicPointer(join(pointerRoot, 'candidate'), timeout);
  const timedOut = await failedAgentAction('activate', [
    '--approval', `${project}:${'d'.repeat(40)}`,
    '--expected-current', baseline,
  ]);
  assert.equal(timedOut.code, 'CUTOVER_FAILED_AND_ROLLED_BACK', JSON.stringify(timedOut, null, 2));
  assert.equal(timedOut.details.candidateFailure.code, 'READINESS_TIMEOUT');
  assert.ok(timedOut.details.candidateFailure.details.durationMs >= 30_000);
  assert.ok(timedOut.details.candidateFailure.details.durationMs < 32_000);
  assert.ok(timedOut.details.rollback.triggerDelayMs <= 3_000);
  assert.equal(timedOut.details.rollback.finalCurrent, baseline);
  assert.equal(timedOut.details.rollback.finalRuntime, baselineRuntime);
  assert.equal(timedOut.details.rollback.readiness.status, 'ready');

  const productionAfter = {
    pointers: await pointerSnapshot(productionPointers),
    processes: await processSnapshot(protectedUnits),
  };
  assert.deepEqual(productionAfter, productionBefore);
  return {
    productionBefore,
    productionAfter,
    unitProperties,
    delayedReadiness: delayed.result.readiness,
    rollbackReadiness: restored.result.readiness,
    hardFailure: hard.details,
    timeoutFailure: timedOut.details,
  };
}

async function prepareLayout() {
  await mkdir(join(pointerRoot, 'releases'), { recursive: true, mode: 0o755 });
  await mkdir(policyRoot, { recursive: true, mode: 0o755 });
  await mkdir(join(root, 'incoming'), { recursive: true, mode: 0o755 });
  await chmod(dirname(pointerRoot), 0o755);
  await chmod(pointerRoot, 0o755);
  const baselineLayer = await createLayer(baselineLayerDigest);
  await createLayer(candidateLayerDigest);
  const baseline = await createRelease('baseline', 'a'.repeat(40), { mode: 'delayed-listen', delayMs: 1_000 }, baselineLayerDigest);
  await createRelease('eventual', 'b'.repeat(40), { mode: 'eventual-ready', delayMs: 2_000 }, candidateLayerDigest);
  await createRelease('hard-failure', 'c'.repeat(40), { mode: 'hard-fail' }, candidateLayerDigest);
  await createRelease('timeout', 'd'.repeat(40), { mode: 'unready' }, candidateLayerDigest);
  await atomicPointer(join(pointerRoot, 'current'), baseline);
  await atomicPointer(join(pointerRoot, 'runtime'), baselineLayer);
  const policy = {
    schema: 'ai.delivery.remote-policy.v1',
    project,
    allowedRoots: [root],
    allowedDependencyRoots: [join(root, 'layers')],
    incomingRoot: join(root, 'incoming'),
    lockRoot: join(root, 'locks'),
    auditRoot: join(root, 'audit'),
    staleLockSeconds: 3600,
    readiness: { timeoutMs: 30000, intervalMs: 500, attemptTimeoutMs: 3000, hardFailureGraceMs: 1000 },
    protectedProcesses: protectedUnits.map((name) => ({ kind: 'systemd', name })),
    nodes: {
      [node]: {
        deployments: {
          [targetName]: {
            pointerRoot,
            restart: { kind: 'systemd', name: unit },
            candidateChecks: [{ argv: ['/usr/bin/node', '--check', '{{candidateDir}}/server.mjs'] }],
            healthChecks: [{ argv: ['/usr/bin/curl', '-fsS', '--max-time', '1', `http://127.0.0.1:${port}/`] }],
          },
        },
      },
    },
  };
  await writeFile(join(policyRoot, `${project}.json`), `${JSON.stringify(policy, null, 2)}\n`, { mode: 0o600 });
}

async function createRelease(name, sourceSha, behavior, dependencyDigest) {
  const release = join(pointerRoot, 'releases', name);
  await mkdir(release, { recursive: true, mode: 0o755 });
  await writeFile(join(release, 'server.mjs'), serverSource, { mode: 0o555 });
  await writeFile(join(release, 'behavior.json'), `${JSON.stringify(behavior)}\n`, { mode: 0o444 });
  await writeFile(join(release, 'AI_DELIVERY_ARTIFACT.json'), `${JSON.stringify({
    schema: 'ai.delivery.artifact.v1',
    engineVersion: 2,
    sourceSha,
    dependencyLayer: { digest: dependencyDigest, runtime: 'node22-linux-x64-fixture', productionRoot: join(root, 'layers') },
  }, null, 2)}\n`, { mode: 0o444 });
  await chmod(release, 0o755);
  return release;
}

async function createLayer(digest) {
  const layer = layerPath(digest);
  await mkdir(layer, { recursive: true, mode: 0o755 });
  await writeFile(join(layer, 'AI_DELIVERY_LAYER.json'), `${JSON.stringify({
    schema: 'ai.delivery.dependency-layer.v1',
    digest,
    runtime: 'node22-linux-x64-fixture',
  })}\n`, { mode: 0o444 });
  return layer;
}

function layerPath(digest) {
  return join(root, 'layers', digest.slice(7));
}

async function startTransientUnit() {
  await run('systemd-run', [
    '--quiet',
    `--unit=${unit}`,
    '--property=Type=simple',
    '--property=DynamicUser=yes',
    `--property=WorkingDirectory=${pointerRoot}/current`,
    '--property=Restart=no',
    '--property=TimeoutStartSec=30',
    '--property=TimeoutStopSec=30',
    '--property=UMask=0027',
    '--property=NoNewPrivileges=yes',
    '--property=PrivateTmp=yes',
    '--property=ProtectSystem=strict',
    '--property=ProtectHome=yes',
    '--property=ProtectKernelTunables=yes',
    '--property=ProtectKernelModules=yes',
    '--property=ProtectControlGroups=yes',
    '--property=RestrictSUIDSGID=yes',
    '--property=PrivateDevices=yes',
    '--property=ProtectClock=yes',
    '--property=ProtectHostname=yes',
    '--property=RestrictNamespaces=yes',
    '--property=RestrictRealtime=yes',
    '--property=LockPersonality=yes',
    '--property=CapabilityBoundingSet=',
    '--property=SystemCallArchitectures=native',
    '--property=RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6',
    `--property=ReadOnlyPaths=${pointerRoot}`,
    '/usr/bin/node',
    join(pointerRoot, 'current', 'server.mjs'),
    String(port),
  ]);
}

async function agentAction(action, extra = []) {
  const result = await run('/usr/bin/node', [agent, action, '--project', project, '--node', node, '--target', targetName, ...extra], {
    env: { ...process.env, AI_DELIVERY_POLICY_ROOT: policyRoot },
  });
  return JSON.parse(result.stdout);
}

async function failedAgentAction(action, extra = []) {
  try {
    await agentAction(action, extra);
  } catch (error) {
    return JSON.parse(error.stderr).error;
  }
  assert.fail(`Expected ${action} to fail`);
}

async function waitForHttp(expected, timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const status = await httpStatus().catch(() => 0);
    if (status === expected) return;
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 100));
  }
  assert.fail(`HTTP fixture did not reach ${expected}`);
}

function httpStatus() {
  return new Promise((resolvePromise, reject) => {
    const request = http.get({ hostname: '127.0.0.1', port, path: '/', timeout: 500 }, (response) => {
      response.resume();
      resolvePromise(response.statusCode ?? 0);
    });
    request.on('timeout', () => request.destroy(new Error('timeout')));
    request.on('error', reject);
  });
}

async function processSnapshot(units) {
  return Object.fromEntries(await Promise.all(units.map(async (name) => [name, await systemdProperty('MainPID', name)])));
}

async function pointerSnapshot(paths) {
  return Object.fromEntries(await Promise.all(paths.map(async (path) => [path, await readlink(path)])));
}

async function systemdProperty(property, targetUnit = unit) {
  const result = await run('systemctl', ['show', `--property=${property}`, '--value', targetUnit], { acceptExitCodes: [0, 3] });
  return result.stdout.trim();
}

async function systemdProperties(properties) {
  const result = await run('systemctl', ['show', ...properties.map((property) => `--property=${property}`), unit]);
  return Object.fromEntries(result.stdout.trim().split('\n').filter(Boolean).map((line) => line.split(/=(.*)/s).slice(0, 2)));
}

async function atomicPointer(link, target) {
  const temporary = `${link}.${process.pid}.${Date.now()}`;
  await symlink(target, temporary);
  await rename(temporary, link);
}

async function cleanupFixture() {
  if (unit) {
    await run('systemctl', ['stop', unit], { acceptExitCodes: [0, 3, 4, 5] }).catch(() => {});
    await run('systemctl', ['reset-failed', unit], { acceptExitCodes: [0, 1, 3, 4, 5] }).catch(() => {});
  }
  if (root && /^\/opt\/ai-delivery\/fixtures\/readiness-[A-Za-z0-9-]+$/.test(root)) await rm(root, { recursive: true, force: true });
  let rootExists = false;
  if (root) {
    try { await lstat(root); rootExists = true; } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  const loadState = unit ? await systemdProperty('LoadState').catch(() => 'not-found') : 'not-found';
  return { rootExists, unitLoadState: loadState };
}

async function run(command, args, options = {}) {
  try {
    return await execFileAsync(command, args, { maxBuffer: 4 * 1024 * 1024, ...options });
  } catch (error) {
    if ((options.acceptExitCodes ?? []).includes(error.code)) return { stdout: error.stdout ?? '', stderr: error.stderr ?? '' };
    throw error;
  }
}
