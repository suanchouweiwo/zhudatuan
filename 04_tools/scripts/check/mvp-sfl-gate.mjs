import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { repositoryRoot } from '../lib/RepositoryRoot.mjs';

const root = repositoryRoot;
const currentFile = '04_tools/scripts/check/mvp-sfl-gate.mjs';
const replacementFile = '04_tools/scripts/audit/mvp-sfl-0908.mjs';
const retiredFile = ['04_tools/scripts/audit/mvp', 'kernel.mjs'].join('-');
const replacementCommand = 'npm run test:mvp-sfl-0908';
const checkerCommand = 'npm run check:mvp-sfl-gate';

function fail(code, detail = '') {
  throw new Error(`${code}${detail ? `:${detail}` : ''}`);
}

function source(path) {
  return readFileSync(resolve(root, path), 'utf8');
}

function requireInOrder(path, commands) {
  const text = source(path);
  let cursor = -1;
  for (const command of commands) {
    const next = text.indexOf(command, cursor + 1);
    if (next < 0) fail('MVP_SFL_0908_WIRING_MISSING', `${path}:${command}`);
    cursor = next;
  }
}

if (!existsSync(resolve(root, replacementFile))) fail('MVP_SFL_0908_IMPLEMENTATION_MISSING', replacementFile);
if (existsSync(resolve(root, retiredFile))) fail('MVP_SFL_0908_RETIRED_FILE_RESTORED', retiredFile);

const packageJson = JSON.parse(source('package.json'));
if (packageJson.scripts?.['test:mvp-sfl-0908'] !== 'node --import tsx 04_tools/scripts/audit/database-contracts.mjs --mvp-sfl-0908') {
  fail('MVP_SFL_0908_COMMAND_INVALID');
}
if (Object.hasOwn(packageJson.scripts ?? {}, ['test', 'mvp'].join(':'))) fail('MVP_SFL_0908_RETIRED_COMMAND_RESTORED');
for (const scriptName of ['quality:baseline', 'quality:canonical-hard-cut']) {
  const command = packageJson.scripts?.[scriptName] ?? '';
  if (!command.includes(`${checkerCommand} && ${replacementCommand}`)) fail('MVP_SFL_0908_QUALITY_ORDER_INVALID', scriptName);
}

requireInOrder('.github/workflows/quality.yml', [checkerCommand, replacementCommand]);
requireInOrder('04_tools/scripts/check/deployment.mjs', [checkerCommand, replacementCommand]);

const databaseContracts = source('04_tools/scripts/audit/database-contracts.mjs');
for (const marker of ["'--mvp-sfl-0908'", "import('./mvp-sfl-0908.mjs')", 'verifyMvpSfl0908']) {
  if (!databaseContracts.includes(marker)) fail('MVP_SFL_0908_DATABASE_WIRING_MISSING', marker);
}

const gate = source(replacementFile);
for (const marker of ["gate_id: 'mvp-sfl-0908'", "gate_version: '2026-09-08.1'", "authority: 'SFL_SUBORDINATE'", "parent_standard: 'SFL 1.7'"]) {
  if (!gate.includes(marker)) fail('MVP_SFL_0908_AUTHORITY_INVALID', marker);
}
for (const marker of [
  'modules/finance/05_interface_jieru/job/ReconciliationJob.ts',
  'let paymentFailure;',
  'finally { controller.abort(); }',
  'occurredAt: fixture.providerOccurredAt',
  'tenant: fixture.mall',
  'mallContext: Object.freeze({ mall_id: fixture.mall })',
  "'payment.intents.create'",
]) {
  if (!gate.includes(marker)) fail('MVP_SFL_0908_ABSORBED_FIX_MISSING', marker);
}

const standard = source('05_docs_ziliao/docs_wendang/architecture/MVP-SFL-0908-最小交易闭环门禁标准.md');
for (const marker of ['SFL 标准 > MVP-SFL-0908 > 普通回归测试', '不能单独批准生产发布']) {
  if (!standard.includes(marker)) fail('MVP_SFL_0908_STANDARD_INVALID', marker);
}

const retiredPatterns = [
  { code: 'RETIRED_COMMAND', pattern: new RegExp(`npm run ${['test', 'mvp'].join(':')}(?!-sfl-0908)(?=\\s|$|[\\\"'])`) },
  { code: 'RETIRED_SCRIPT_KEY', pattern: new RegExp(`[\\\"']${['test', 'mvp'].join(':')}[\\\"']`) },
  { code: 'RETIRED_FLAG', pattern: new RegExp(`--${['mvp', 'kernel'].join('-')}`) },
  { code: 'RETIRED_FILE', pattern: new RegExp(`${['mvp', 'kernel'].join('-')}\\.mjs`) },
  { code: 'RETIRED_FUNCTION', pattern: new RegExp(['verifyMvp', 'Kernel'].join('')) },
  { code: 'RETIRED_SUCCESS_CLAIM', pattern: new RegExp(['smart-wing MVP', 'kernel passed'].join(' '), 'i') },
];
const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
for (const path of tracked) {
  if (path === currentFile) continue;
  const contents = readFileSync(resolve(root, path));
  if (contents.subarray(0, 8192).includes(0)) continue;
  const text = contents.toString('utf8');
  for (const { code, pattern } of retiredPatterns) {
    if (pattern.test(text)) fail(`MVP_SFL_0908_${code}_RESTORED`, path);
  }
}

console.log('mvp-sfl-0908 gate: replacement complete, SFL-subordinate, retired gate absent');
