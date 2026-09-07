import { defineConfig, devices } from '@playwright/test';

const apiOrigin = 'http://127.0.0.1:4311';
const authOrigin = 'http://127.0.0.1:4176';
const consoleOrigin = 'http://127.0.0.1:4173';
const storefrontOrigin = 'http://127.0.0.1:4177';
const clientVersion = '1.0.0-e2e';
const identityNodeRegistry = JSON.stringify({
  version: 2,
  defaultNodeId: 'l0',
  nodes: [{
    nodeId: 'l0',
    nodeProfile: 'operating_mall',
    mallId: 'mall:e2e',
    hostNodeId: null,
    displayName: 'L0 端到端节点',
    mallName: '智慧翼测试商城',
    brandName: '智慧翼',
    accountsOrigin: authOrigin,
    apiOrigin,
    consumerApiOrigin: apiOrigin,
    adminOrigin: consoleOrigin,
    storefrontOrigin,
    storefrontHosts: ['localhost'],
    adminTarget: 'console',
    consumerTarget: 'storefront',
    consumerApplication: 'zhudatuan-storefront',
  }],
});

Object.assign(process.env, {
  E2E_API_ORIGIN: apiOrigin,
  E2E_AUTH_ORIGIN: authOrigin,
  E2E_CONSOLE_ORIGIN: consoleOrigin,
  E2E_STOREFRONT_ORIGIN: storefrontOrigin,
});

function webServer(workspace: string, origin: string, environment: Readonly<Record<string, string>>) {
  const port = new URL(origin).port;
  const variables = Object.entries(environment).map(([name, value]) => `${name}=${shell(value)}`).join(' ');
  return {
    command: `${variables} npm run dev --workspace ${shell(workspace)} -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: origin,
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: 'pipe' as const,
    stderr: 'pipe' as const,
  };
}

const viteEnvironment = Object.freeze({
  VITE_API_BASE_URL: apiOrigin,
  VITE_AUTH_BASE_URL: authOrigin,
  VITE_STOREFRONT_ORIGIN: storefrontOrigin,
  VITE_H5_ORIGIN: storefrontOrigin,
  VITE_CLIENT_VERSION: clientVersion,
  VITE_IDENTITY_NODE_REGISTRY: identityNodeRegistry,
  DISABLE_HMR: 'true',
});

function shell(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

export default defineConfig({
  testDir: './03_quality_ceshi/tests/browser',
  testMatch: '**/*.spec.ts',
  testIgnore: ['**/AccessRoles.spec.ts', '**/FinanceWorkspace.spec.ts', '**/MemberInvitation.spec.ts'],
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  workers: 5,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  outputDir: 'tmp/playwright/results',
  reporter: [['list'], ['html', { outputFolder: 'tmp/playwright/report', open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  webServer: [
    webServer('@smart-wing/auth-web', authOrigin, viteEnvironment),
    webServer('@shop/console', consoleOrigin, viteEnvironment),
    webServer('@smart-wing/storefront-web', storefrontOrigin, {
      NEXT_PUBLIC_API_BASE_URL: apiOrigin,
      NEXT_PUBLIC_API_ORIGIN: apiOrigin,
      NEXT_PUBLIC_AUTH_ORIGIN: authOrigin,
      NEXT_PUBLIC_CLIENT_VERSION: clientVersion,
      NEXT_PUBLIC_IDENTITY_NODE_REGISTRY: identityNodeRegistry,
      DISABLE_HMR: 'true',
    }),
  ],
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
