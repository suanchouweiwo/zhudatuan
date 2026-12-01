import { randomUUID } from 'node:crypto';
import type { OperationDatabase } from '../../../../foundation/application/ModuleOperations';
import { domainEvent } from '../../../../foundation/domain/DomainEvent';
import { appendOutbox } from '../../../../foundation/infrastructure/OutboxStore';
import { pricingPort } from '../../../pricing/PricingModule';
import type { CheckoutQuote } from '../../02_domain_yewu/models_moxing/CheckoutQuote';
import type { CheckoutPort } from '../../04_adapters_shixian/providers_waibu/CheckoutPort';

export async function saveCheckoutQuote(database: OperationDatabase, checkout: CheckoutPort, quote: CheckoutQuote, trace: string) {
  const quoteId = `quote:${randomUUID()}`;
  const checkoutId = `checkout:${randomUUID()}`;
  const signature = checkout.sign(quote);
  const evidenceHash = checkout.digest(quote.evidence);
  const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
  await pricingPort.saveQuote(database, { id: quoteId, member: quote.cart.member, mall: quote.cart.mall, currency: quote.currency,
    subtotalMinor: quote.subtotalMinor, discountMinor: quote.discountMinor, payableMinor: quote.payableMinor, lines: quote.lines,
    evidenceHash, evidence: quote.evidence, payload: quote, signature, expiresAt });
  const created = await database.query(`insert into checkout.session(id,cart_id,member_id,mall_id,application_id,quote_id,quote_hash,address_id,
    input,state,expires_at,created_at,version) values($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,'quoted',$10,clock_timestamp(),0)
    returning id,quote_id,quote_hash,state,expires_at,version`, [checkoutId, quote.cart.id, quote.cart.member, quote.cart.mall,
    quote.cart.application, quoteId, signature, quote.selection.address, JSON.stringify(quote.selection), expiresAt]);
  await saveEvidence(database, checkout, checkoutId, quote.evidence, expiresAt);
  await appendOutbox(database, domainEvent({ event: `event:${randomUUID()}`, type: 'checkout.quote.created', version: 1,
    aggregate: { type: 'checkout', id: checkoutId }, tenant: quote.cart.mall, occurred: new Date().toISOString(), trace,
    payload: { checkout: checkoutId, quote: quoteId, member: quote.cart.member, mall: quote.cart.mall, payableMinor: quote.payableMinor,
      personalMinor: quote.personalMinor, currency: quote.currency, expiresAt, evidenceHash } }));
  return { status: 201, body: { ...created.rows[0], quote: { id: quoteId, subtotalMinor: quote.subtotalMinor,
    discountMinor: quote.discountMinor, payableMinor: quote.payableMinor, personalMinor: quote.personalMinor, currency: quote.currency,
    lines: quote.lines, tenders: quote.tenders, rejections: quote.rejections } }, headers: { etag: '"0"' } } as const;
}

async function saveEvidence(database: OperationDatabase, checkout: CheckoutPort, checkoutId: string,
  evidence: CheckoutQuote['evidence'], expiresAt: string): Promise<void> {
  const rows = [];
  for (const [kind, value] of Object.entries(evidence).sort(([left], [right]) => left.localeCompare(right))) {
    const records = Array.isArray(value) ? value : value === null ? [] : [value];
    for (let index = 0; index < records.length; index += 1) {
      const payload = records[index];
      const record = payload !== null && typeof payload === 'object' && !Array.isArray(payload) ? payload as Record<string, unknown> : {};
      rows.push({
        kind,
        reference_id: typeof record.id === 'string' ? record.id : `${checkoutId}:${kind}:${index}`,
        version: String(record.version ?? record.hash ?? '1'),
        payload_hash: checkout.digest(payload),
      });
    }
  }
  if (rows.length === 0) return;
  await database.query(`insert into checkout.evidence(checkout_id,kind,reference_id,version,payload_hash,expires_at)
    select $1,evidence.kind,evidence.reference_id,evidence.version,evidence.payload_hash,$3::timestamptz
    from jsonb_to_recordset($2::jsonb) as evidence(kind text,reference_id text,version text,payload_hash text)`,
  [checkoutId, JSON.stringify(rows), expiresAt]);
}
