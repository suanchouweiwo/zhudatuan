import type { ModuleContext } from '../../../../bootstrap/ModuleRegistry';
import { AUDIT_SINK } from '../../../../foundation/application/AuditSink';
import { ModuleOperations, requireAccess } from '../../../../foundation/application/ModuleOperations';
import { bodyRecord } from '../../../../foundation/interface/Validation';
import { SECURITY_KEYS } from '../../../../foundation/infrastructure/SecretStore';
import { DATABASE_POOL } from '../../../../foundation/persistence/Pool';
import { saveCheckoutQuote } from '../../03_application_yingyong/commands_xieru/SaveCheckoutQuote';
import { fullCheckoutPort } from '../../04_adapters_shixian/providers_waibu/FullCheckoutPort';

export function checkoutOperations(context: ModuleContext): ModuleOperations {
  const pool = context.container.get(DATABASE_POOL);
  const checkout = fullCheckoutPort(context.container.get(SECURITY_KEYS).quote);
  return new ModuleOperations('checkout', pool, context.container.get(AUDIT_SINK), {
    'checkout.quote.create': async (request, database) => {
      const access = requireAccess(request);
      const selection = checkout.selection(bodyRecord(request));
      const quote = await checkout.read(database, access.membership.id, selection);
      if (request.input.expectedVersion !== undefined && request.input.expectedVersion !== quote.cart.version) throw new Error('CHECKOUT_VERSION_CONFLICT:cart');
      return saveCheckoutQuote(database, checkout, quote, access.trace);
    },
  });
}

