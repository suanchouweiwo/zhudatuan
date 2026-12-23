import type { ModuleContext } from '../../bootstrap/ModuleRegistry';
import { AUDIT_SINK } from '../../foundation/application/AuditSink';
import { ModuleOperations, requireAccess, type OperationAction } from '../../foundation/application/ModuleOperations';
import { DomainError } from '../../foundation/domain/DomainError';
import { DATABASE_POOL } from '../../foundation/persistence/Pool';
import { WEB_SYNC_IDS } from './WebBusinessOperationIds';

// This channel synchronizes the isolated supplier simulator. No live payment instructions.
const sync: OperationAction = async (request, database) => {
  const access = requireAccess(request);
  const write = request.type === 'channel.syncruns.start';
  const input = (write ? request.input.body : request.input.query) as Record<string, unknown> | null;
  const action = input?.action;
  if (!input || input.supplier !== 'partner:zhudatuan:test-supplier' ||
      !(write ? action === 'stock' || action === 'settle' : action === 'inventory' || action === 'orders'))
    throw new DomainError('VALIDATION_FAILED');
  const required = action === 'inventory' ? ['inventory.imports.read']
    : action === 'stock' ? ['inventory.imports.create']
    : action === 'orders' ? ['order.orders.read', 'finance.statements.read']
    : ['finance.statements.read', 'finance.settlements.decide'];
  if (!['mall-zhudatuan','tenant-zhudatuan'].includes(access.scope.id) ||
      access.governance?.governanceLevel !== 'administrator' || access.governance.isExactOwner ||
      !required.every(id => access.capabilities.includes(id))) throw new DomainError('CAPABILITY_DENIED');
  if (write && (typeof input.key !== 'string' || !input.key || input.key.length > 255))
    throw new DomainError('VALIDATION_FAILED');
  const stock = action === 'stock';
  if (stock && (!Number.isSafeInteger(input.version) || !Number.isSafeInteger(input.quantity)
      || Number(input.quantity) < 0 || Number(input.quantity) > 2147483647 || !request.input.idempotency))
    throw new DomainError('VALIDATION_FAILED');
  try {
    const data = await database.query('select access.test_supplier_console($1,$2,$3,$4,$5) as payload',
      [action, write ? input.key : null, stock ? input.version : null, stock ? input.quantity : null, request.input.idempotency ?? null]);
    return { status: 200, body: data.rows[0]?.payload };
  } catch (error) {
    if (error instanceof Error && (error.message === 'SUPPLIER_STOCK_CONFLICT' || error.message === 'query returned no rows'))
      throw new DomainError('VERSION_CONFLICT');
    throw error;
  }
};

export function webSupplierSync(context: ModuleContext): ModuleOperations {
  return new ModuleOperations('channel', context.container.get(DATABASE_POOL), context.container.get(AUDIT_SINK), {
    'channel.syncruns.read': sync,
    'channel.syncruns.start': sync,
  }, WEB_SYNC_IDS);
}
