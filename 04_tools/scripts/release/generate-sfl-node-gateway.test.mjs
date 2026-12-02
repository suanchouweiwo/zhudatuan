import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gatewayConfiguration } from './generate-sfl-node-gateway.mjs';

const manifest = {
  schema_version: 'sfl.node-manifest.v1',
  manifest_id: 'manifest:example:l0:v1',
  manifest_digest: 'sha256:0000000000000000000000000000000000000000000000000000000000000000',
  node_id: 'node:example:l0',
  lifecycle_status: 'active',
  domain_bindings: [
    { surface_ref: 'surface:api', host: 'api.example.com' },
    { surface_ref: 'surface:identity', host: 'accounts.example.com' },
    { surface_ref: 'surface:console', host: 'console.example.com' },
    { surface_ref: 'surface:storefront', host: 'www.example.com' },
    { surface_ref: 'surface:storefront', host: 'example.com' },
  ],
};

const ports = {
  gateway: 8443,
  storefront: 3000,
  catalog: 4326,
  web: 4322,
  identity: 4321,
  purchase: 4323,
  webhook: 4324,
};

test('default output keeps the loopback-only shape', () => {
  const config = gatewayConfiguration(manifest, '/opt/sfl/nodes/example-l0', ports, { httpLoopback: true });
  assert.match(config, /^\tadmin off\n\tauto_https off\n/m);
  assert.ok(!config.includes('http_port'));
  assert.ok(!config.includes('https_port'));
  assert.ok(!/\nhttp:\/\/[a-z0-9]/i.test(config));
});

test('public https can describe the ACME-facing listener without hand edits', () => {
  const config = gatewayConfiguration(manifest, '/opt/zhudatuan', ports, {
    publicHttps: true,
    httpPort: 8081,
    httpsPort: 8443,
    bind: '127.0.0.1 172.30.0.1',
    acmeHttpHosts: ['example.com', 'www.example.com'],
    targetsRoot: '/opt/zhudatuan/targets',
  });
  assert.match(config, /\thttp_port 8081\n/);
  assert.match(config, /\thttps_port 8443\n/);
  assert.match(config, /\tauto_https disable_redirects\n/);
  assert.match(config, /\n\tbind 127\.0\.0\.1 172\.30\.0\.1\n/);
  assert.match(config, /\nhttp:\/\/example\.com, http:\/\/www\.example\.com \{\n\tbind 127\.0\.0\.1\n\}\n$/);
  assert.ok(config.includes('root * /opt/zhudatuan/targets/console/current/static'));
});

test('ACME hosts must belong to the node manifest', () => {
  assert.throws(() => gatewayConfiguration(manifest, '/opt/sfl/nodes/example-l0', ports, {
    publicHttps: true,
    acmeHttpHosts: ['beta.example.com'],
  }), /SFL_GATEWAY_ACME_HTTP_HOST_UNKNOWN:beta\.example\.com/);
});

test('ACME hosts require the public https mode', () => {
  assert.throws(() => gatewayConfiguration(manifest, '/opt/sfl/nodes/example-l0', ports, {
    httpLoopback: true,
    acmeHttpHosts: ['example.com'],
  }), /SFL_GATEWAY_ACME_HTTP_REQUIRES_PUBLIC_HTTPS/);
});

test('invalid ports and bind addresses are rejected', () => {
  assert.throws(() => gatewayConfiguration(manifest, '/opt/sfl/nodes/example-l0', ports, {
    publicHttps: true, httpsPort: '70000',
  }), /SFL_GATEWAY_HTTPS_PORT_INVALID/);
  assert.throws(() => gatewayConfiguration(manifest, '/opt/sfl/nodes/example-l0', ports, {
    publicHttps: true, bind: 'localhost',
  }), /SFL_GATEWAY_BIND_INVALID:localhost/);
});
