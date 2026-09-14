import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../../../', import.meta.url);
const source = (path) => readFile(new URL(path, root), 'utf8');

test('official prepare and deploy avoid remote Actions while preserving exact provenance and OSS evidence', async () => {
  const [prepare, deploy] = await Promise.all([
    source('.github/workflows/prepare-artifact-aliyun.yml'),
    source('.github/workflows/deploy-prepared-aliyun.yml'),
  ]);
  for (const workflow of [prepare, deploy]) {
    assert.doesNotMatch(workflow, /uses: actions\//);
    assert.match(workflow, /publish-evidence/);
    assert.match(workflow, /github-run-id "\$GITHUB_RUN_ID"/);
    assert.match(workflow, /git (?:-C "\$[a-z_]+" )?config --unset-all http\.https:\/\/github\.com\/\.extraheader/);
  }
  assert.match(prepare, /checkout_exact "\$control_root" "\$CONTROL_SHA"/);
  assert.match(prepare, /checkout_exact "\$workspace" "\$RELEASE_SHA"/);
  assert.match(prepare, /--project-root "\$GITHUB_WORKSPACE"/);
  assert.match(prepare, /inspect-prepared/);
  assert.match(prepare, /flock -w 1200/);
  assert.doesNotMatch(deploy, /^concurrency:/m);
});

test('two build slots are isolated and share one bounded host budget', async () => {
  const [install, policy, fleet, transport] = await Promise.all([
    source('02_platform_pingtai/infrastructure/github-actions-runner/install-build-slot-2.sh'),
    source('02_platform_pingtai/infrastructure/github-actions-runner/install-build-capacity-policy.sh'),
    source('02_platform_pingtai/infrastructure/github-actions-runner/runner-fleet-status.sh'),
    source('02_platform_pingtai/infrastructure/github-actions-runner/install-github-transport.sh'),
  ]);
  assert.match(install, /RUNNER_USER='zdt-build-2'/);
  assert.match(install, /RUNNER_ROOT='\/opt\/actions-runner-build-2'/);
  assert.match(install, /--labels 'zdt-aliyun-build,zdt-aliyun-build-2'/);
  assert.match(install, /NODE_ARCHIVE_SHA256=/);
  assert.match(policy, /zdt-build\.slice/);
  assert.match(policy, /MemoryMax=6800M/);
  assert.match(policy, /\/run\/lock\/zdt-build/);
  assert.match(fleet, /aliyun-staging-zdt-build-2/);
  assert.match(transport, /NETWORK_ENV='\/etc\/zdt-runner\/github-network\.env'/);
  assert.match(transport, /EnvironmentFile=\$\{NETWORK_ENV\}/);
  assert.match(transport, /rm -f -- "\$drop_in\/network\.conf"/);
  assert.match(transport, /grep -Ev '\^\(HTTP_PROXY\|HTTPS_PROXY/);
  assert.doesNotMatch(transport, /Environment=HTTP_PROXY/);
  assert.match(install, /install -o "\$RUNNER_USER" -g "\$RUNNER_USER" -m 0600 "\$env_tmp" "\$RUNNER_ROOT\/\.env"/);
  assert.match(install, /EnvironmentFile=\$\{NETWORK_ENV\}/);
  assert.match(install, /installed offline; apply the shared capacity policy before activation/);
  assert.doesNotMatch(install, /enable --now "\$service_name"/);
  assert.match(policy, /systemctl enable --now "\$\{SERVICES\[@\]\}"/);
});

test('build role cannot receive the production SSH credential through affected quality', async () => {
  const quality = await source('.github/workflows/quality-aliyun.yml');
  assert.doesNotMatch(quality, /ZDT_RELEASE_SSH_KEY|RELEASE_SSH_KEY|ZDT_RELEASE_SSH_HOST/);
  assert.doesNotMatch(quality, /stage_candidate|Stage candidate on Aliyun/);
});

test('deploy dispatcher identifies only the run created after its own dispatch boundary', async () => {
  const dispatcher = await source('scripts/deploy-prepared.sh');
  assert.match(dispatcher, /PREVIOUS_RUN_ID=.*databaseId/);
  assert.match(dispatcher, /\.databaseId > \$PREVIOUS_RUN_ID/);
});
