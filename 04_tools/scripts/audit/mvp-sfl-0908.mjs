import { createHash } from 'node:crypto';
import { Container } from '../../../01_core_hexin/services/commerce/src/bootstrap/Container.ts';
import { AUDIT_SINK } from '../../../01_core_hexin/services/commerce/src/foundation/application/AuditSink.ts';
import { DATABASE_POOL } from '../../../01_core_hexin/services/commerce/src/foundation/persistence/Pool.ts';
import { SECURITY_KEYS } from '../../../01_core_hexin/services/commerce/src/foundation/infrastructure/SecretStore.ts';
import { KMS_CLIENT } from '../../../01_core_hexin/services/commerce/src/foundation/infrastructure/KmsClient.ts';
import { JobRunner } from '../../../01_core_hexin/services/commerce/src/foundation/application/JobRunner.ts';
import { OutboxRelay } from '../../../01_core_hexin/services/commerce/src/foundation/infrastructure/OutboxRelay.ts';
import { RuntimeEventPublisher } from '../../../01_core_hexin/services/commerce/src/foundation/infrastructure/RuntimeEventPublisher.ts';
import { RecordAudit } from '../../../01_core_hexin/services/commerce/src/modules/audit/application/command/RecordAudit.ts';
import { PgAuditRepository } from '../../../01_core_hexin/services/commerce/src/modules/audit/infrastructure/persistence/PgAuditRepository.ts';
import { cartOperations } from '../../../01_core_hexin/services/commerce/src/modules/cart/CartOperations.ts';
import { checkoutOperations } from '../../../01_core_hexin/services/commerce/src/modules/checkout_jiesuan/05_interface_jieru/http/CheckoutOperations.ts';
import { orderOperations } from '../../../01_core_hexin/services/commerce/src/modules/order_dingdan/03_application_yingyong/services_fuwu/OrderOperations.ts';
import { paymentOperations } from '../../../01_core_hexin/services/commerce/src/modules/payment_zhifu/05_interface_jieru/http/PaymentOperations.ts';
import { PaymentJobProcessor } from '../../../01_core_hexin/services/commerce/src/modules/payment_zhifu/05_interface_jieru/jobs_renwu/PaymentJobs.ts';
import { PAYMENT_GATEWAY } from '../../../01_core_hexin/services/commerce/src/modules/payment_zhifu/01_public_gongkai/ports_jiekou/PaymentGateway.ts';
import { ReconciliationJobProcessor } from '../../../01_core_hexin/services/commerce/src/modules/finance/05_interface_jieru/job/ReconciliationJob.ts';

export const MVP_SFL_0908_CONTRACT = Object.freeze({
  gate_id: 'mvp-sfl-0908',
  gate_version: '2026-09-08.1',
  authority: 'SFL_SUBORDINATE',
  parent_standard: 'SFL 1.7',
  result_vocabulary: Object.freeze(['PASS', 'PRODUCT_REGRESSION', 'HARNESS_DRIFT', 'SFL_VIOLATION', 'INFRA_FAILURE']),
  sfl_overlap: Object.freeze(['SFL-01', 'SFL-02', 'SFL-06', 'SFL-07', 'SFL-08', 'SFL-09', 'SFL-21', 'SFL-D03']),
  non_claims: Object.freeze(['SFL_CONFORMANCE', 'PRODUCTION_READINESS', 'REAL_IDENTITY', 'REAL_PAYMENT', 'DOMAIN_OR_EDGE_ROUTING']),
});

const fixture = Object.freeze({
  tenant: 'mvp-sfl-0908:tenant', enterprise: 'mvp-sfl-0908:enterprise', mall: 'mvp-sfl-0908:mall',
  otherMall: 'mvp-sfl-0908:mall:other', member: 'mvp-sfl-0908:member', membership: 'mvp-sfl-0908:membership',
  application: 'mvp-sfl-0908:application', version: 'mvp-sfl-0908:experienceversion', release: 'mvp-sfl-0908:release',
  publication: 'mvp-sfl-0908:publication', category: 'mvp-sfl-0908:category', product: 'mvp-sfl-0908:product',
  sku: 'mvp-sfl-0908:sku', pool: 'mvp-sfl-0908:pool', listing: 'mvp-sfl-0908:listing',
  pricebook: 'mvp-sfl-0908:pricebook', price: 'mvp-sfl-0908:price', stock: 'mvp-sfl-0908:stock',
  address: 'mvp-sfl-0908:address', applicationHash: 'e'.repeat(64), payer: 'openid:mvp-sfl-0908',
  providerOccurredAt: '2026-09-08T08:00:00.000Z',
});

export async function verifyMvpSfl0908(database) {
  const startedAt = Date.now();
  await seed(database);
  const pool = pglitePool(database);
  const container = new Container();
  container.bind(DATABASE_POOL, pool);
  container.bind(AUDIT_SINK, new RecordAudit(new PgAuditRepository()));
  container.bind(SECURITY_KEYS, Object.freeze({
    identity: 'mvp-identity-key-0123456789-0123456789', quote: 'mvp-quote-key-0123456789-0123456789',
    session: 'mvp-session-key-0123456789-0123456789',
  }));
  const gateway = paymentBoundary();
  container.bind(KMS_CLIENT, Object.freeze({ decrypt: async () => fixture.payer }));
  container.bind(PAYMENT_GATEWAY, gateway);
  const context = Object.freeze({ workload: 'api', container, commands: null, queries: null, routes: null, jobs: null, extensions: null });
  const access = accessContext();
  assertGateContext(access);

  const cart = await cartOperations(context).invoke(request('cart.items.put', access,
    { quantity: 2, mall_id: fixture.otherMall }, { listingid: fixture.listing }, 'mvp-sfl-0908-cart-put'));
  assertProduct(cart.status === 200, `CART_WRITE_FAILED:${cart.status}`);
  const quote = await checkoutOperations(context).invoke(request('checkout.quote.create', access,
    { address: fixture.address, delivery: { mode: 'express' }, vouchers: [], benefits: [] }, {}, 'mvp-sfl-0908-quote-create'));
  const quoteid = quote.body?.quote?.id;
  assertProduct(quote.status === 201 && typeof quoteid === 'string', `QUOTE_FAILED:${quote.status}`);
  const order = await orderOperations(context).invoke(request('order.orders.create', access,
    { quote: quoteid }, {}, 'mvp-sfl-0908-order-create'));
  assertProduct(order.status === 201 && typeof order.body?.id === 'string', `ORDER_FAILED:${order.status}`);

  await database.exec(`begin; set local role shopapp; select set_config('app.workload','api',true),
    set_config('app.membership_id','${fixture.membership}',true),set_config('app.scope_id','${fixture.member}',true);`);
  const scopes = (await database.query(`select access.scope_allowed('${fixture.member}') owner,
    access.scope_allowed('${fixture.mall}') mall,access.scope_allowed('${fixture.tenant}') ancestor,
    access.scope_allowed('${fixture.otherMall}') foreign_mall,
    access.scope_allowed('organization-platform-root') platform`)).rows[0];
  await database.exec('commit');
  assertSfl(scopes?.owner === true && scopes.mall === true && scopes.ancestor === false && scopes.foreign_mall === false
    && scopes.platform === false, `MEMBER_SCOPE_INVALID:${JSON.stringify(scopes)}`);

  const evidence = await database.query(`select
    (select state from cart.cart where member_id=$1 and mall_id=$2 order by updated_at desc limit 1) cart_state,
    (select mall_id from cart.cart where member_id=$1 order by updated_at desc limit 1) cart_mall_id,
    (select count(*)::integer from cart.cart where member_id=$1 and mall_id<>$2) foreign_cart_rows,
    (select state from checkout.session where quote_id=$3) checkout_state,
    (select mall_id from checkout.session where quote_id=$3) checkout_mall_id,
    (select payment_state from ordering.orderrecord where id=$4) payment_state,
    (select lifecycle_state from ordering.orderrecord where id=$4) order_state,
    (select member_id from ordering.orderrecord where id=$4) order_member_id,
    (select mall_id from ordering.orderrecord where id=$4) order_mall_id,
    (select total_minor::float8 from ordering.orderrecord where id=$4) total_minor,
    (select count(*)::integer from ordering.line where order_id=$4) lines,
    (select count(*)::integer from inventory.reservation where owner_id=$4 and state='active') reservations,
    (select mall_id from inventory.reservation where owner_id=$4 and state='active' limit 1) reservation_mall_id,
    (select state from payment.intent where order_id=$4) intent_state,
    (select mall_id from payment.intent where order_id=$4) intent_mall_id,
    (select amount_minor::float8 from payment.intent where order_id=$4) intent_minor,
    (select tender.state from payment.intenttender tender join payment.intent intent on intent.id=tender.intent_id where intent.order_id=$4 and tender.kind='wechat') tender_state,
    (select count(*)::integer from runtime.outbox where aggregate_id in($4,(select id from checkout.session where quote_id=$3))) outbox_events,
    (select count(distinct action)::integer from audit.record where actor_id=$1 and action in('cart.items.put','checkout.quote.create','order.orders.create')) audited_operations,
    (select count(*)::integer from runtime.idempotency where actor_id=$1 and state='completed') idempotency_records`,
  [fixture.member, fixture.mall, quoteid, order.body.id]);
  const row = evidence.rows[0];
  const expected = { cart_state: 'converted', checkout_state: 'confirmed', payment_state: 'unpaid', order_state: 'created',
    cart_mall_id: fixture.mall, foreign_cart_rows: 0, checkout_mall_id: fixture.mall,
    order_member_id: fixture.member, order_mall_id: fixture.mall, total_minor: 5180, lines: 1, reservations: 1,
    reservation_mall_id: fixture.mall, intent_state: 'created', intent_mall_id: fixture.mall, intent_minor: 5180,
    tender_state: 'planned', audited_operations: 3 };
  assertEvidence(row, expected, 'TRANSACTION');
  assertProduct(Number(row?.outbox_events) >= 1, `TRANSACTION_OUTBOX_MISSING:${String(row?.outbox_events)}`);
  assertProduct(Number(row?.idempotency_records) >= 3, `TRANSACTION_IDEMPOTENCY_MISSING:${String(row?.idempotency_records)}`);
  const paymentEvidence = await verifyPayment(database, context, access, gateway, order.body.id);
  console.log(JSON.stringify({
    ...MVP_SFL_0908_CONTRACT,
    status: 'PASS',
    duration_ms: Date.now() - startedAt,
    evidence: {
      mall_id: fixture.mall,
      member_id: fixture.member,
      client_mall_override_ignored: row.foreign_cart_rows === 0,
      order_id: order.body.id,
      total_minor: row.total_minor,
      payment_state: paymentEvidence.payment_state,
      inventory_onhand: paymentEvidence.onhand,
      fulfillment_count: paymentEvidence.fulfillments,
      finance_balance: paymentEvidence.balance,
    },
  }));
}

async function verifyPayment(database, context, access, gateway, order) {
  const intent = await paymentOperations(context).invoke(request('payment.intents.create', access,
    { order, scene: 'jsapi' }, {}, 'mvp-sfl-0908-payment-create'));
  assertProduct(intent.status === 201 && typeof intent.body?.intent === 'string'
    && intent.body?.parameters?.package === 'prepay_id=mvp-sfl-0908', `PAYMENT_INTENT_FAILED:${intent.status}`);
  const prepared = (await database.query(`select tender.amount_minor::float8 amount_minor,intent.currency,intent.provider_reference,
    attempt.payer_hash,attempt.scene,attempt.application_hash from payment.intent intent
    join payment.intenttender tender on tender.intent_id=intent.id and tender.kind='wechat'
    join payment.attempt attempt on attempt.intent_id=intent.id where intent.order_id=$1`, [order])).rows[0];
  const notification = await gateway.verifyNotification({}, '{}');
  for (const [field, value] of Object.entries({ amount_minor: notification.amountMinor, currency: notification.currency,
    provider_reference: notification.providerReference, payer_hash: notification.payerHash, scene: notification.application.scene,
    application_hash: notification.application.applicationHash })) assertProduct(prepared?.[field] === value,
    `PAYMENT_BOUNDARY_INVALID:${field}:${String(prepared?.[field])}:${String(value)}`);
  const webhook = await paymentOperations(context).invoke(webhookRequest());
  assertProduct(webhook.status === 204, `PAYMENT_WEBHOOK_FAILED:${webhook.status}`);
  const replay = await paymentOperations(context).invoke(webhookRequest());
  assertProduct(replay.status === 204, `PAYMENT_WEBHOOK_REPLAY_FAILED:${replay.status}`);

  const controller = new AbortController();
  const jobPool = pglitePool(database, 'shopjob');
  const runner = new JobRunner(jobPool, { worker: 'mvp-sfl-0908:payment', owner: 'payment', batch: 1, lease: 30, concurrency: 1,
    attempts: 3, poll: 1, deadline: 30_000, retryMinimum: 10, retryMaximum: 100 });
  const paymentProcessor = new PaymentJobProcessor(jobPool, gateway, 'paymentquery');
  let paymentFailure;
  await runner.run('paymentquery', Object.freeze({
    async process(job, signal) {
      try { await paymentProcessor.process(job, signal); }
      catch (cause) { paymentFailure = cause; throw cause; }
      finally { controller.abort(); }
    },
  }), controller.signal);
  if (paymentFailure) throw paymentFailure;
  await relayAvailableEvents(jobPool);
  await runReconciliation(database, jobPool);
  await relayAvailableEvents(jobPool);

  const result = (await database.query(`select
    (select payment_state from ordering.orderrecord where id=$1) payment_state,
    (select lifecycle_state from ordering.orderrecord where id=$1) lifecycle_state,
    (select fulfillment_state from ordering.orderrecord where id=$1) fulfillment_state,
    (select state from payment.intent where order_id=$1) intent_state,
    (select attempt.state from payment.attempt attempt join payment.intent intent on intent.id=attempt.intent_id where intent.order_id=$1 order by attempt.requested_at desc limit 1) attempt_state,
    (select count(*)::integer from payment.payment payment join payment.intent intent on intent.id=payment.intent_id where intent.order_id=$1 and payment.state='captured') payments,
    (select payment.mall_id from payment.payment payment join payment.intent intent on intent.id=payment.intent_id
      where intent.order_id=$1 and payment.state='captured' limit 1) captured_payment_mall_id,
    (select count(*)::integer from inventory.reservation where owner_id=$1 and state='committed') committed_reservations,
    (select mall_id from inventory.reservation where owner_id=$1 and state='committed' limit 1) committed_reservation_mall_id,
    (select onhand::float8 from inventory.stockitem where id='${fixture.stock}') onhand,
    (select count(*)::integer from fulfillment.fulfillmentorder where order_id=$1) fulfillments,
    (select mall_id from fulfillment.fulfillmentorder where order_id=$1 limit 1) fulfillment_mall_id,
    (select member_id from fulfillment.fulfillmentorder where order_id=$1 limit 1) fulfillment_member_id,
    (select count(*)::integer from runtime.inbox where event_id='wechatpayment:mvp-sfl-0908:wechat-notification') provider_inbox,
    (select count(*)::integer from runtime.job where kind='paymentquery' and state='completed') completed_payment_jobs,
    (select count(*)::integer from runtime.inbox where consumer='job:reconciliation' and event_type='payment.succeeded' and processed_at is not null) finance_inbox,
    (select count(*)::integer from runtime.job where kind='reconciliation' and state='completed') completed_finance_jobs,
    (select count(*)::integer from finance.journal journal join payment.payment payment on payment.id=journal.reference_id
      join payment.intent intent on intent.id=payment.intent_id where intent.order_id=$1 and journal.reference_type='payment.succeeded') journals,
    (select count(*)::integer from finance.entry entry join finance.journal journal on journal.id=entry.journal_id
      join payment.payment payment on payment.id=journal.reference_id join payment.intent intent on intent.id=payment.intent_id
      where intent.order_id=$1 and journal.reference_type='payment.succeeded') entries,
    (select coalesce(sum(case entry.side when 'debit' then entry.amount_minor else -entry.amount_minor end),0)::float8
      from finance.entry entry join finance.journal journal on journal.id=entry.journal_id
      join payment.payment payment on payment.id=journal.reference_id join payment.intent intent on intent.id=payment.intent_id
      where intent.order_id=$1 and journal.reference_type='payment.succeeded') balance,
    (select count(*)::integer from finance.entry entry join finance.account account on account.id=entry.account_id
      join finance.journal journal on journal.id=entry.journal_id join payment.payment payment on payment.id=journal.reference_id
      join payment.intent intent on intent.id=payment.intent_id
      where intent.order_id=$1 and journal.reference_type='payment.succeeded' and account.scope_id<>$3) finance_scope_mismatches,
    (select count(*)::integer from runtime.outbox event where event.event_type='finance.entry.posted' and event.published_at is not null
      and event.payload->>'referenceId'=(select payment.id from payment.payment payment join payment.intent intent on intent.id=payment.intent_id
        where intent.order_id=$1)) finance_events,
    (select count(distinct action)::integer from audit.record where actor_id in($2,'provider:wechat')
      and action in('payment.intents.create','payment.webhooks.wechat')) audited_payment_operations`,
  [order, fixture.member, fixture.mall])).rows[0];
  const expected = { payment_state: 'paid', lifecycle_state: 'active', fulfillment_state: 'allocated', intent_state: 'captured',
    attempt_state: 'succeeded', payments: 1, captured_payment_mall_id: fixture.mall, committed_reservations: 1,
    committed_reservation_mall_id: fixture.mall, onhand: 98, fulfillments: 1,
    fulfillment_mall_id: fixture.mall, fulfillment_member_id: fixture.member,
    provider_inbox: 1, completed_payment_jobs: 1, finance_inbox: 1, completed_finance_jobs: 1, journals: 1, entries: 2,
    balance: 0, finance_scope_mismatches: 0, finance_events: 1, audited_payment_operations: 2 };
  assertEvidence(result, expected, 'PAYMENT');
  return result;
}

async function relayAvailableEvents(jobPool) {
  const relay = new OutboxRelay(jobPool, new RuntimeEventPublisher(jobPool), 'mvp-sfl-0908:relay', 1);
  for (let index = 0; index < 64; index += 1) {
    if (await relay.relay(1) === 0) return;
  }
  throw gateError('PRODUCT_REGRESSION', 'OUTBOX_RELAY_DID_NOT_DRAIN');
}

async function runReconciliation(database, jobPool) {
  const queued = (await database.query("select count(*)::integer count from runtime.job where kind='reconciliation' and state='queued'")).rows[0]?.count;
  if (queued !== 1) {
    const diagnostics = (await database.query(`select event_type,published_at is not null published,
      failed_at is not null failed,error_code from runtime.outbox
      where event_type in('payment.succeeded','order.paid') order by event_type`)).rows;
    throw gateError('PRODUCT_REGRESSION', `FINANCE_JOB_INVALID:${String(queued)}:${JSON.stringify(diagnostics)}`);
  }
  const controller = new AbortController();
  const processor = new ReconciliationJobProcessor(jobPool, unavailableObjects());
  const guarded = Object.freeze({
    async process(job, signal) {
      try { await processor.process(job, signal); }
      finally { controller.abort(); }
    },
  });
  const runner = new JobRunner(jobPool, { worker: 'mvp-sfl-0908:finance', owner: 'finance', batch: 1, lease: 30, concurrency: 1,
    attempts: 3, poll: 1, deadline: 30_000, retryMinimum: 10, retryMaximum: 100 });
  await runner.run('reconciliation', guarded, controller.signal);
}

function unavailableObjects() {
  const unavailable = async () => { throw gateError('INFRA_FAILURE', 'OBJECT_STORE_NOT_AVAILABLE'); };
  return Object.freeze({ create: unavailable, find: unavailable, read: unavailable, inspect: unavailable, authorize: unavailable });
}

function paymentBoundary() {
  const boundary = {
    stop: undefined,
    application(scene) { return Object.freeze({ scene, applicationHash: fixture.applicationHash }); },
    async prepay(input) {
      boundary.providerReference = input.orderNumber;
      return Object.freeze({ providerRequestId: 'mvp-sfl-0908:prepay', timeStamp: '1', nonceStr: 'mvp-sfl-0908',
        package: 'prepay_id=mvp-sfl-0908', signType: 'RSA', paySign: 'mvp-sfl-0908-signature' });
    },
    async query(orderNumber, application) {
      assertProduct(orderNumber === boundary.providerReference && application.applicationHash === fixture.applicationHash,
        'PAYMENT_QUERY_CONTEXT_INVALID');
      boundary.stop?.();
      return Object.freeze({ state: 'succeeded', transaction: 'mvp-sfl-0908:wechat-transaction', amountMinor: 5180,
        occurredAt: fixture.providerOccurredAt });
    },
    async close() {},
    async refund() { return Object.freeze({ state: 'succeeded', reference: 'mvp-sfl-0908:refund', occurredAt: fixture.providerOccurredAt }); },
    async queryRefund() { return Object.freeze({ state: 'succeeded', reference: 'mvp-sfl-0908:refund', occurredAt: fixture.providerOccurredAt }); },
    async verifyNotification() {
      return Object.freeze({ kind: 'payment', id: 'mvp-sfl-0908:wechat-notification', providerReference: boundary.providerReference,
        transaction: 'mvp-sfl-0908:wechat-transaction', amountMinor: 5180, currency: 'CNY',
        payerHash: createHash('sha256').update(fixture.payer).digest('hex'), application: boundary.application('jsapi'),
        occurredAt: fixture.providerOccurredAt, evidence: Object.freeze({ verifiedBy: 'mvp-sfl-0908-provider-boundary' }) });
    },
    providerReference: '',
  };
  return boundary;
}

function webhookRequest() {
  const body = JSON.stringify({ id: 'mvp-sfl-0908:wechat-notification' });
  return Object.freeze({ type: 'payment.webhooks.wechat', access: null, input: Object.freeze({ path: Object.freeze({}), query: Object.freeze({}),
    headers: Object.freeze({ 'request-id': 'mvp-sfl-0908:wechat-request', 'wechatpay-serial': 'mvp-sfl-0908',
      'wechatpay-timestamp': '1', 'wechatpay-nonce': 'mvp-sfl-0908' }),
    body: null, rawBody: body, deadline: Date.now() + 30_000, signal: new AbortController().signal }) });
}

function accessContext() {
  const permissions = Object.freeze(['cart.items.put','checkout.quote.create','order.orders.create','payment.intents.create']);
  return Object.freeze({
    actor: Object.freeze({ id: fixture.member, session: 'mvp-sfl-0908:session', membership: fixture.membership, credentialVersion: 1,
      accessVersion: 1, target: 'storefront', assurance: Object.freeze({ level: 2 }) }),
    membership: Object.freeze({ id: fixture.membership, active: true, accessVersion: 1, denies: Object.freeze([]), grants: Object.freeze([Object.freeze({
      scope: Object.freeze({ kind: 'owner', id: fixture.member, tenant: fixture.mall, path: Object.freeze([]) }),
      permissions, effective: fixture.providerOccurredAt, expires: null,
    })]) }),
    scope: Object.freeze({ kind: 'owner', id: fixture.member, tenant: fixture.mall, path: Object.freeze([]) }),
    mallContext: Object.freeze({ mall_id: fixture.mall }), mall_id: fixture.mall,
    accessVersion: 1, capabilities: permissions,
    assurance: Object.freeze({ level: 2 }), trace: 'mvp-sfl-0908:kernel',
  });
}

function request(type, access, body, path, idempotency) {
  return Object.freeze({ type, access, input: Object.freeze({ path: Object.freeze(path), query: Object.freeze({}), headers: Object.freeze({}),
    body: Object.freeze(body), rawBody: JSON.stringify(body), deadline: Date.now() + 30_000, signal: new AbortController().signal, idempotency }) });
}

function pglitePool(database, role = 'shopapp') {
  let connected = false;
  const rawQuery = async (text, values) => result(await database.query(text, values));
  const pool = {
    async connect() {
      if (connected) throw gateError('HARNESS_DRIFT', 'DATABASE_CONNECTION_OVERLAP');
      connected = true;
      await database.query(`set role ${role}`);
      return {
        async query(text, values) {
          const completed = ['commit','rollback'].includes(text.trim().toLowerCase());
          try { return await rawQuery(text, values); }
          finally { if (completed) { await database.query('reset role'); connected = false; } }
        },
        release() { if (connected) throw gateError('HARNESS_DRIFT', 'DATABASE_TRANSACTION_NOT_CLOSED'); },
      };
    },
    async query(text, values) {
      if (connected) throw gateError('HARNESS_DRIFT', 'DATABASE_CONNECTION_OVERLAP');
      await database.query(`set role ${role}`);
      try { return await rawQuery(text, values); }
      finally { await database.query('reset role'); }
    },
    workload() { return pool; },
    async end() {},
  };
  return pool;
}

function result(value) {
  return Object.freeze({ ...value, rowCount: value.affectedRows ?? value.rows.length });
}

function gateError(category, code) {
  return new Error(`${MVP_SFL_0908_CONTRACT.gate_id}:${MVP_SFL_0908_CONTRACT.gate_version}:${category}:${code}`);
}

function assertProduct(condition, code) {
  if (!condition) throw gateError('PRODUCT_REGRESSION', code);
}

function assertSfl(condition, code) {
  if (!condition) throw gateError('SFL_VIOLATION', code);
}

function assertEvidence(actual, expected, phase) {
  for (const [field, value] of Object.entries(expected)) {
    const category = field.includes('mall_id') || field.includes('member_id') || field.startsWith('foreign_')
      || field === 'finance_scope_mismatches' ? 'SFL_VIOLATION' : 'PRODUCT_REGRESSION';
    if (actual?.[field] !== value) throw gateError(category, `${phase}_EVIDENCE_INVALID:${field}:${String(actual?.[field])}:${String(value)}`);
  }
}

function assertGateContext(access) {
  assertSfl(access.actor.id === fixture.member, 'ACTOR_MEMBER_MISMATCH');
  assertSfl(access.actor.membership === fixture.membership && access.membership.id === fixture.membership,
    'ACTIVE_MEMBERSHIP_MISMATCH');
  assertSfl(access.membership.grants.filter((grant) => grant.scope.kind === 'owner' && grant.scope.id === fixture.member).length === 1,
    'OWNER_SCOPE_MISSING_OR_AMBIGUOUS');
  assertSfl(access.mallContext?.mall_id === fixture.mall && access.mall_id === fixture.mall, 'MALL_CONTEXT_MISSING_OR_AMBIGUOUS');
}

async function seed(database) {
  const hash = 'd'.repeat(64);
  await database.exec(`
    insert into organization.organization(id,kind,parent_id,name,timezone,status,version,created_at,updated_at) values
      ('${fixture.tenant}','tenant','organization-platform-root','MVP-SFL test tenant','Asia/Shanghai','active',0,clock_timestamp(),clock_timestamp()),
      ('${fixture.enterprise}','enterprise','${fixture.tenant}','MVP-SFL test enterprise','Asia/Shanghai','active',0,clock_timestamp(),clock_timestamp()),
      ('${fixture.mall}','mall','${fixture.enterprise}','MVP-SFL target mall','Asia/Shanghai','active',0,clock_timestamp(),clock_timestamp()),
      ('${fixture.otherMall}','mall','${fixture.enterprise}','MVP-SFL isolation mall','Asia/Shanghai','active',0,clock_timestamp(),clock_timestamp());
    insert into organization.unitclosure(ancestor_id,descendant_id,depth) values
      ('${fixture.tenant}','${fixture.tenant}',0),('${fixture.enterprise}','${fixture.enterprise}',0),
      ('${fixture.mall}','${fixture.mall}',0),('${fixture.otherMall}','${fixture.otherMall}',0),
      ('organization-platform-root','${fixture.tenant}',1),('organization-platform-root','${fixture.enterprise}',2),('organization-platform-root','${fixture.mall}',3),
      ('organization-platform-root','${fixture.otherMall}',3),('${fixture.tenant}','${fixture.enterprise}',1),
      ('${fixture.tenant}','${fixture.mall}',2),('${fixture.tenant}','${fixture.otherMall}',2),
      ('${fixture.enterprise}','${fixture.mall}',1),('${fixture.enterprise}','${fixture.otherMall}',1);
    insert into identity.principal(id,status,credential_version,created_at,updated_at,version)
      values('mvp-sfl-0908:principal','active',1,clock_timestamp(),clock_timestamp(),0);
    insert into member.profile(id,principal_id,display_name,status,created_at,updated_at,version)
      values('${fixture.member}','mvp-sfl-0908:principal','MVP-SFL test member','active',clock_timestamp(),clock_timestamp(),0);
    insert into access.membership(id,member_id,organization_id,client,status,access_version,joined_at)
      values('${fixture.membership}','${fixture.member}','${fixture.mall}','storefront','active',1,clock_timestamp());
    insert into identity.federatedidentity(id,principal_id,membership_id,provider,application_hash,subject_hash,union_hash,subject_ciphertext,
      subject_key_version,status,bound_at,created_at,updated_at)
      values('mvp-sfl-0908:wechatidentity','mvp-sfl-0908:principal','${fixture.membership}','wechat','${fixture.applicationHash}',repeat('f',64),null,
        'fixture-ciphertext:not-production','fixture-key-v1','active',clock_timestamp(),clock_timestamp(),clock_timestamp());
    insert into qualification.profile(member_id,scope_id,city_code,city_name,attributes,status,version,updated_at)
      values('${fixture.member}','${fixture.mall}','310000','上海市','{}','active',1,clock_timestamp());
    insert into catalog.category(id,code,name,status,sort_order) values('${fixture.category}','mvp-sfl-0908-test-item','门禁测试商品','active',1);
    insert into catalog.product(id,category_id,title,product_type,attributes,status,version,created_at,updated_at)
      values('${fixture.product}','${fixture.category}','MVP-SFL 门禁测试商品','physical','{"fixture":true}','active',1,clock_timestamp(),clock_timestamp());
    insert into catalog.sku(id,product_id,code,specifications,status,version)
      values('${fixture.sku}','${fixture.product}','MVP-SFL-0908-SKU','{"fixture":true}','active',1);
    insert into catalog.pool(id,scope_id,kind,name,status,version) values('${fixture.pool}','${fixture.mall}','private','MVP-SFL test pool','active',1);
    insert into catalog.poolitem(pool_id,sku_id,state,source_version,added_at) values('${fixture.pool}','${fixture.sku}','included','1',clock_timestamp());
    insert into catalog.poolbinding(mall_id,pool_id,listing_kind,status,effective_at,created_at)
      values('${fixture.mall}','${fixture.pool}','selected','active',clock_timestamp(),clock_timestamp());
    insert into catalog.listing(id,scope_id,pool_id,sku_id,title,status,effective_at,version,created_at,updated_at)
      values('${fixture.listing}','${fixture.mall}','${fixture.pool}','${fixture.sku}','MVP-SFL 门禁测试商品','published',clock_timestamp(),1,clock_timestamp(),clock_timestamp());
    insert into pricing.pricebook(id,scope_id,currency,name,status,version) values('${fixture.pricebook}','${fixture.mall}','CNY','MVP-SFL test pricebook','active',1);
    insert into pricing.price(id,book_id,sku_id,amount_minor,compare_minor,effective_at)
      values('${fixture.price}','${fixture.pricebook}','${fixture.sku}',2590,2990,'1970-01-01T00:00:00Z');
    insert into inventory.stockitem(id,scope_id,sku_id,location_id,onhand,safety,version,status,updated_at)
      values('${fixture.stock}','${fixture.mall}','${fixture.sku}','mvp-sfl-0908:warehouse',100,5,1,'active',clock_timestamp());
    insert into experience.application(id,scope_id,name,status,created_at,updated_at,version,code,public_slug)
      values('${fixture.application}','${fixture.mall}','MVP-SFL test storefront','active',clock_timestamp(),clock_timestamp(),1,'MVP_SFL_0908','mvp-sfl-0908');
    insert into experience.version(id,application_id,sequence,schema_version,configuration,configuration_hash,validation_state,created_by,created_at)
      values('${fixture.version}','${fixture.application}',1,'2','{"version":2,"application":"${fixture.application}","pages":[{"id":"home","path":"/","blocks":[]}]}','${hash}','valid','mvp-sfl-0908:kernel',clock_timestamp());
    update experience.application set head_version_id='${fixture.version}' where id='${fixture.application}';
    insert into experience.release(id,application_id,version_id,state,effective_at,published_by)
      values('${fixture.release}','${fixture.application}','${fixture.version}','active',clock_timestamp(),'mvp-sfl-0908:kernel');
    insert into experience.binding(application_id,domain,mall_id,pool_id) values('${fixture.application}','mvp-sfl-0908.invalid','${fixture.mall}','${fixture.pool}');
    insert into experience.publication(id,release_id,application_id,version_id,content_hash,object_key,object_ref,object_hash,object_size,state,staged_at,published_at)
      values('${fixture.publication}','${fixture.release}','${fixture.application}','${fixture.version}','${hash}',
        'experience/${fixture.application}/${hash}.json','mvp-sfl-0908:object','${hash}',1,'active',clock_timestamp(),clock_timestamp());
    insert into checkout.address(id,member_id,recipient_ciphertext,mobile_ciphertext,address_ciphertext,region_token,address_token,status,version,
      recipient_masked,mobile_masked,address_masked,region_code)
      values('${fixture.address}','${fixture.member}','fixture-ciphertext:recipient','fixture-ciphertext:mobile','fixture-ciphertext:address',
        repeat('a',64),repeat('b',64),'active',1,'测试收件人','138****0000','上海市测试地址***','310000');
  `);
}
