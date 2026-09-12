import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import type { OperationId } from '@shop/contract';
import { describe, expect, it } from 'vitest';
import { bootstrapApi } from '../bootstrap/ApiBootstrap';
import { ExtensionRegistry } from '../bootstrap/ExtensionRegistry';
import type { OperationHandler } from '../foundation/application/OperationHandler';
import { AUDIT_SINK } from '../foundation/application/AuditSink';
import { KMS_CLIENT, KmsClient } from '../foundation/infrastructure/KmsClient';
import { OPERATION_AUTHORIZER, OPERATION_HANDLERS } from '../foundation/interface/OperationController';
import { DATABASE_POOL, type DatabasePool } from '../foundation/persistence/Pool';
import { commerceTelemetry } from '../foundation/telemetry/Telemetry';
import { PAYMENT_GATEWAY } from '../modules/payment_zhifu/01_public_gongkai/ports_jiekou/PaymentGateway';
import { DisabledExternalPaymentGateway } from '../modules/purchase/DisabledExternalPaymentGateway';
import { PURCHASE_MODULES } from '../modules/purchase/PurchaseModules';
import { PURCHASE_OPERATION_IDS, PURCHASE_QUOTE_KEY } from '../modules/purchase/PurchaseOperations';
import { PurchaseRuntimeModule } from '../modules/runtime/PurchaseRuntimeModule';
import { PURCHASE_RUNTIME_OPERATION_IDS } from '../modules/runtime/PurchaseRuntimeOperations';

const APPROVED_PURCHASE_OPERATIONS = [
  'checkout.quote.create',
  'order.orders.create',
  'payment.intents.create',
  'payment.intents.read',
] as const satisfies readonly OperationId[];

describe('purchase API entrypoint', () => {
  it('contains only health, the three purchase commands, and payment result read', () => {
    expect(PURCHASE_OPERATION_IDS).toEqual(APPROVED_PURCHASE_OPERATIONS);
    expect([...PURCHASE_RUNTIME_OPERATION_IDS, ...PURCHASE_OPERATION_IDS]).toEqual([
      'runtime.health.live', 'runtime.health.ready', 'runtime.health.startup', ...APPROVED_PURCHASE_OPERATIONS,
    ]);
  });

  it('freezes exact routes with payment result read but no refund, webhook, recovery, or admin surface', async () => {
    const operationIds = [...PURCHASE_RUNTIME_OPERATION_IDS, ...PURCHASE_OPERATION_IDS];
    const pool = { workload: () => pool } as unknown as DatabasePool;
    const bootstrapped = await bootstrapApi({
      modules: [PurchaseRuntimeModule, ...PURCHASE_MODULES],
      operationIds,
      extensions: new ExtensionRegistry({ verify: async () => false }),
      allowedOrigins: ['https://zhudatuan.com'],
      telemetry: commerceTelemetry(),
      configure(container) {
        container.bind(OPERATION_HANDLERS, new Map<OperationId, OperationHandler>());
        container.bind(OPERATION_AUTHORIZER, { authorize: async () => { throw new Error('AUTHORIZATION_NOT_CALLED'); } });
        container.bind(DATABASE_POOL, pool);
        container.bind(AUDIT_SINK, { record: async () => undefined, access: async () => undefined });
        container.bind(PURCHASE_QUOTE_KEY, 'q'.repeat(43));
        container.bind(PAYMENT_GATEWAY, new DisabledExternalPaymentGateway());
        container.bind(KMS_CLIENT, new KmsClient('https://127.0.0.1:8544', 'k'.repeat(43)));
      },
    });
    expect(bootstrapped.routes.catalog().map(({ operation }) => operation)).toEqual(operationIds);
    expect(bootstrapped.routes.match('POST', '/api/v1/checkouts/quotes')?.operation).toBe('checkout.quote.create');
    expect(bootstrapped.routes.match('POST', '/api/v1/orders')?.operation).toBe('order.orders.create');
    expect(bootstrapped.routes.match('POST', '/api/v1/payments/intents')?.operation).toBe('payment.intents.create');
    expect(bootstrapped.routes.match('GET', '/api/v1/payments/intents/payment-one')?.operation).toBe('payment.intents.read');
    for (const [method, path] of [
      ['GET', '/api/v1/orders'],
      ['POST', '/api/v1/payments/refunds'],
      ['POST', '/api/v1/payments/webhooks/wechat'],
      ['GET', '/api/v1/payments/recoveries'],
      ['POST', '/api/v1/finance/settlements'],
    ]) expect(bootstrapped.routes.match(method!, path!)).toBeNull();
  });

  it('contains only the exact WeChat gateway and payment reader with no full payment administration', () => {
    const closure = sourceClosure(join(import.meta.dirname, 'PurchaseApiMain.ts'));
    const providerInfrastructure = [...closure]
      .filter((file) => file.includes('/modules/payment_zhifu/04_adapters_shixian/'))
      .map((file) => file.slice(file.indexOf('/modules/payment_zhifu/04_adapters_shixian/')))
      .sort();
    expect(providerInfrastructure).toEqual([
      '/modules/payment_zhifu/04_adapters_shixian/persistence_cunchu/PgPaymentIntentReader.ts',
      '/modules/payment_zhifu/04_adapters_shixian/providers_waibu/WechatGateway.ts',
    ]);
    const forbidden = [...closure].filter((file) => [
      '/bootstrap/CommerceRuntime.ts', '/bootstrap/ProviderLoader.ts', '/app/modules.ts',
      '/modules/payment_zhifu/05_interface_jieru/PaymentModule.ts', '/modules/payment_zhifu/05_interface_jieru/http/PaymentOperations.ts', '/modules/payment_zhifu/05_interface_jieru/jobs_renwu/PaymentJobs.ts',
      '/modules/payment_zhifu/05_interface_jieru/http/PaymentWebhook.ts',
      '/modules/payment_zhifu/03_application_yingyong/services_fuwu/RefundPlanner.ts', '/modules/payment_zhifu/03_application_yingyong/services_fuwu/RefundSettlement.ts',
      '/modules/finance/',
      '/bootstrap/ProviderFactories.ts', '/foundation/infrastructure/ObjectStore.ts', '/foundation/cache/',
    ].some((candidate) => file.includes(candidate)));
    expect(forbidden).toEqual([]);
  });
});

function sourceClosure(entry: string): ReadonlySet<string> {
  const visited = new Set<string>();
  const visit = (file: string): void => {
    const normalized = normalize(file);
    if (visited.has(normalized)) return;
    visited.add(normalized);
    const source = readFileSync(normalized, 'utf8');
    for (const match of source.matchAll(/(?:from\s+|import\s*\()(['"])(\.{1,2}\/[^'"]+)\1/g)) {
      const base = join(dirname(normalized), match[2]!);
      const candidate = [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), base].find(existsSync);
      if (candidate) visit(candidate);
    }
  };
  visit(entry);
  return visited;
}
