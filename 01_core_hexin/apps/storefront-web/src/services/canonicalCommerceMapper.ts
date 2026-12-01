import type { ApiAccount, ApiAccountLedger, ApiCartItem, ApiOrder, ApiShipment, ShipmentEvent } from './productionApi.types';
import { asDate, invalid, nextCursor, nonNegativeInteger, optionalText, pageItems, record, records, text, version } from './canonicalShape';

export function mapCanonicalAccounts(value: unknown): ApiAccount[] {
  return pageItems(value, 'benefit.accounts').flatMap((item) => {
    const kind = optionalText(item.kind);
    if ((kind !== 'welfare' && kind !== 'meal') || item.currency !== 'CNY') return [];
    return [{
      id: text(item.id, 'benefit.account.id'),
      type: kind,
      balanceCents: nonNegativeInteger(item.available_minor, 'benefit.account.available_minor'),
      status: optionalText(item.status) ?? 'available',
      updatedAt: optionalText(item.updated_at) ?? '',
    }];
  });
}

export function mapCanonicalLedgers(value: unknown, accounts: readonly ApiAccount[]): ApiAccountLedger[] {
  const running = new Map(accounts.map((account) => [account.id, account.balanceCents]));
  return pageItems(value, 'benefit.ledgers').flatMap((item) => {
    const kind = optionalText(item.kind);
    if ((kind !== 'welfare' && kind !== 'meal') || item.currency !== 'CNY') return [];
    const account = text(item.account, 'benefit.ledger.account');
    const signedAmount = signedInteger(item.amountMinor, 'benefit.ledger.amountMinor');
    const balanceAfterCents = running.get(account) ?? 0;
    running.set(account, balanceAfterCents - signedAmount);
    const referenceType = optionalText(item.referenceType) ?? 'benefit';
    const referenceId = optionalText(item.referenceId) ?? '';
    return [{
      id: text(item.id, 'benefit.ledger.id'),
      accountType: kind,
      direction: signedAmount >= 0 ? 'credit' : 'debit',
      amountCents: Math.abs(signedAmount),
      balanceAfterCents,
      businessType: referenceType,
      businessId: referenceId,
      orderNo: referenceType.includes('order') ? referenceId : null,
      createdAt: asDate(item.occurredAt),
    }];
  });
}

export function mapCanonicalCart(value: unknown): { items: ApiCartItem[]; version: number } {
  const source = record(value, 'cart.current');
  const cartVersion = source.version === undefined ? 0 : version(source.version, 'cart.current.version');
  const updatedAt = optionalText(source.updated_at) ?? '';
  const items = records(source.items ?? [], 'cart.current.items').map((item) => {
    const listing = text(item.listing, 'cart.item.listing');
    return {
      id: listing,
      skuId: text(item.sku, 'cart.item.sku'),
      productId: listing,
      quantity: nonNegativeInteger(item.quantity, 'cart.item.quantity'),
      selected: true,
      updatedAt,
      purchasable: true,
    } satisfies ApiCartItem;
  });
  return { items, version: cartVersion };
}

export function mapCanonicalOrders(value: unknown): { items: ApiOrder[]; nextCursor: string | null } {
  return {
    items: pageItems(value, 'order.orders').map((item) => mapOrder(item)),
    nextCursor: nextCursor(value),
  };
}

export function mapOrderAftersales(value: unknown): NonNullable<ApiOrder['aftersales']> {
  return records(value, 'order.aftersales').map((item) => {
    const amount = item.amountMinor ?? item.amount_minor;
    return {
      id: text(item.id, 'order.aftersale.id'),
      lineId: optionalText(item.lineId ?? item.line_id),
      kind: text(item.kind, 'order.aftersale.kind'),
      state: text(item.state, 'order.aftersale.state'),
      returnMethod: optionalText(item.returnMethod ?? item.return_method),
      ...(item.returnRecords === undefined ? {} : { returnRecords: records(item.returnRecords, 'order.aftersale.returnRecords').map((parcel) => ({
        id: text(parcel.id, 'order.aftersale.returnRecord.id'),
        state: text(parcel.state, 'order.aftersale.returnRecord.state'),
        trackingNumber: optionalText(parcel.trackingNumber),
      })) }),
      amountMinor: amount == null ? null : nonNegativeInteger(amount, 'order.aftersale.amountMinor'),
    };
  });
}

const shipmentStages: Readonly<Record<string, ShipmentEvent['stage']>> = {
  shipped: 'shipped', picked_up: 'picked_up', collected: 'picked_up', intransit: 'in_transit', in_transit: 'in_transit',
  outfordelivery: 'out_for_delivery', out_for_delivery: 'out_for_delivery', delivered: 'delivered',
};

function mapOrder(item: Record<string, unknown>): ApiOrder {
  const total = nonNegativeInteger(item.total_minor, 'order.total_minor');
  const paymentState = optionalText(item.payment_state) ?? 'unpaid';
  const lines = records(item.lines ?? [], 'order.lines');
  const benefitPaid = paymentState === 'paid' ? tenderAmount(item.evidence, 'benefit') ?? total : 0;
  const wechatPayable = tenderAmount(item.evidence, 'wechat');
  const payment = item.payment_fact == null ? undefined : record(item.payment_fact, 'order.payment_fact');
  const intentId = optionalText(payment?.intentId);
  const refunds = records(payment?.refunds ?? [], 'order.payment_fact.refunds').flatMap((refund) => {
    const aftersaleId = optionalText(refund.aftersaleId);
    return aftersaleId === null ? [] : [{ id: text(refund.id, 'order.payment_fact.refund.id'), aftersaleId,
      state: text(refund.state, 'order.payment_fact.refund.state'),
      amountMinor: nonNegativeInteger(refund.amountMinor, 'order.payment_fact.refund.amountMinor') }];
  });
  const shipments = records(item.fulfillments ?? [], 'order.fulfillments').flatMap((fulfillment): ApiShipment[] => {
    if (fulfillment.kind !== 'shipment') return [];
    const steps = records(fulfillment.milestones ?? [], 'order.fulfillment.milestones');
    const dispatch = steps.find((step) => step.kind === 'shipment' && step.state === 'shipped');
    const receipt = steps.find((step) => step.kind === 'receipt' && step.state === 'delivered');
    if (!dispatch && !receipt) return [];
    return [{
      id: text(fulfillment.id, 'order.fulfillment.id'),
      lineIds: records(fulfillment.lines ?? [], 'order.fulfillment.lines').flatMap((line) =>
        typeof line.lineId === 'string' ? [line.lineId] : []),
      tracking: optionalText(receipt?.tracking ?? dispatch?.tracking),
      carrier: optionalText(dispatch?.carrier),
      events: steps.flatMap((step): ShipmentEvent[] => {
        const stage = typeof step.state === 'string' && Object.hasOwn(shipmentStages, step.state) ? shipmentStages[step.state] : undefined;
        const occurredAt = optionalText(step.occurredAt);
        if (!stage || !occurredAt || !Number.isFinite(Date.parse(occurredAt))) return [];
        const id = optionalText(step.id);
        const location = optionalText(step.location);
        const description = optionalText(step.description);
        return [{ stage, occurredAt, ...(id ? { id } : {}), ...(location ? { location } : {}),
          ...(description ? { description } : {}) }];
      }).sort((first, second) => Date.parse(second.occurredAt) - Date.parse(first.occurredAt)),
    }];
  });
  const hasShipment = item.has_shipment === true || shipments.length > 0;
  return {
    id: text(item.id, 'order.id'),
    orderNo: text(item.order_number, 'order.order_number'),
    status: orderStatus(item),
    ...(hasShipment ? { hasShipment: true, shipmentReceived: item.fulfillment_state === 'delivered' } : {}),
    ...(shipments.length > 0 ? { shipments } : {}),
    goodsAmountCents: lines.reduce((sum, line) => sum + nonNegativeInteger(line.totalMinor, 'order.line.totalMinor'), 0),
    discountCents: lines.reduce((sum, line) => sum + nonNegativeInteger(line.discountMinor, 'order.line.discountMinor'), 0),
    payableCents: total,
    ...(wechatPayable === undefined ? {} : { wechatPayableCents: wechatPayable }),
    ...(intentId === null ? {} : { paymentIntentId: intentId }),
    paidCents: paymentState === 'paid' || paymentState.includes('refund') ? total : 0,
    welfarePaidCents: benefitPaid,
    mealPaidCents: 0,
    createdAt: asDate(item.created_at),
    updatedAt: asDate(item.updated_at),
    aftersales: mapOrderAftersales(item.aftersales ?? []),
    ...(refunds.length === 0 ? {} : { refunds }),
    items: lines.map((line) => ({
      ...(typeof line.id === 'string' ? { orderLineId: line.id } : {}),
      ...(line.payableMinor == null ? {} : { payableCents: nonNegativeInteger(line.payableMinor, 'order.line.payableMinor') }),
      productId: text(line.listing, 'order.line.listing'),
      productTitle: text(line.title, 'order.line.title'),
      productImage: null,
      priceCents: nonNegativeInteger(line.unitMinor, 'order.line.unitMinor'),
      quantity: nonNegativeInteger(line.quantity, 'order.line.quantity'),
      specs: {},
      itemType: 'physical',
    })),
  };
}

function orderStatus(item: Record<string, unknown>): string {
  const aftersale = optionalText(item.aftersale_state) ?? 'none';
  if (!['none', 'resolved', 'rejected'].includes(aftersale)) return 'refund_pending';
  const lifecycle = optionalText(item.lifecycle_state) ?? 'created';
  if (lifecycle === 'cancelled' || lifecycle === 'closed') return 'cancelled';
  const payment = optionalText(item.payment_state) ?? 'unpaid';
  if (payment === 'unpaid' || payment === 'authorizing') return 'pending_payment';
  const fulfillment = optionalText(item.fulfillment_state) ?? 'unallocated';
  if (fulfillment === 'shipped') return 'shipped';
  if (fulfillment === 'delivered' || lifecycle === 'completed') return 'completed';
  return 'paid';
}

function tenderAmount(value: unknown, kind: 'benefit' | 'wechat'): number | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const tenders = Reflect.get(value, 'tenders');
  if (!Array.isArray(tenders)) return undefined;
  return tenders.reduce((sum, raw) => {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw) || Reflect.get(raw, 'kind') !== kind) return sum;
    const amount = Reflect.get(raw, 'amountMinor');
    return typeof amount === 'number' && Number.isSafeInteger(amount) && amount >= 0 ? sum + amount : sum;
  }, 0);
}

function signedInteger(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) invalid(label);
  return value;
}
