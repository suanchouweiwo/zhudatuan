#!/usr/bin/env node
// Post-deploy health check.
//
// 设计原则：不做前置门禁、不阻塞部署。部署完成后跑一遍线上域名，
// 把结果打成一张表；有任何域名不健康就退出码 1（调用方可以 continue-on-error，
// 只作为告警）。它存在的唯一理由：部署"成功"但站点实际挂了的时候能立刻看见。
//
// 用法：
//   node 04_tools/scripts/check/post-deploy-health.mjs
//   node 04_tools/scripts/check/post-deploy-health.mjs --ip 47.111.123.210   # 绕过本机 hosts 劫持
//   node 04_tools/scripts/check/post-deploy-health.mjs --timeout 8000
//
// 数据来源：02_platform_pingtai/infrastructure/release/zdt-next.release.json
//           productionAcceptance.domains

import { readFile } from 'node:fs/promises';
import https from 'node:https';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const forcedIp = flag('ip', null);
const timeoutMs = Number(flag('timeout', '10000'));

const config = JSON.parse(
  await readFile(resolve(root, '02_platform_pingtai/infrastructure/release/zdt-next.release.json'), 'utf8'),
);

const domains = config?.productionAcceptance?.domains ?? [];
if (domains.length === 0) {
  console.error('post-deploy-health: productionAcceptance.domains 为空，跳过');
  process.exit(0);
}

// api 的健康端点是 /health/gateway；其余按域名根路径探测。
function probePath(host) {
  return host.startsWith('api.') ? '/health/gateway' : '/';
}

// 强制 IP 时用带 Host 头的直连请求，避免本机 hosts 把域名劫持到 127.0.0.1。
// 直连 IP 时必须手动给 SNI，否则证书校验会对着 IP 失败。
function probeViaIp(host, path) {
  return new Promise((settle) => {
    const request = https.request(
      { host: forcedIp, port: 443, path, method: 'GET', servername: host, headers: { Host: host }, timeout: timeoutMs },
      (response) => {
        response.resume();
        settle({ host, path, status: response.statusCode ?? 0 });
      },
    );
    request.on('timeout', () => request.destroy(new Error('timeout')));
    request.on('error', (error) => settle({ host, path, status: 0, error: error.message }));
    request.end();
  });
}

async function probe(host) {
  const path = probePath(host);
  if (forcedIp) return probeViaIp(host, path);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`https://${host}${path}`, { method: 'GET', redirect: 'manual', signal: controller.signal });
    return { host, path, status: response.status };
  } catch (error) {
    return { host, path, status: 0, error: error?.message ?? String(error) };
  } finally {
    clearTimeout(timer);
  }
}

const results = await Promise.all(domains.map(probe));

// 2xx / 3xx 都算健康（zhudatuan.com 正常返回 308 跳 www）。
const healthy = (status) => status >= 200 && status < 400;
const failed = results.filter((r) => !healthy(r.status));

console.log('post-deploy health check');
console.log('host'.padEnd(34) + 'path'.padEnd(18) + 'status');
for (const r of results) {
  const status = r.status === 0 ? `FAIL (${r.error})` : String(r.status);
  console.log(r.host.padEnd(34) + r.path.padEnd(18) + status);
}

if (failed.length > 0) {
  console.log(`\n${failed.length}/${results.length} 个域名不健康：${failed.map((r) => r.host).join(', ')}`);
  process.exit(1);
}

console.log(`\n${results.length}/${results.length} 个域名健康`);
