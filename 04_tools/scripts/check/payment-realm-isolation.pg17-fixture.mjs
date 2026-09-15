import assert from 'node:assert/strict';
import { Client } from 'pg';
import { paymentJobsRuntimeCompatibility } from '../../../01_core_hexin/services/commerce/src/bootstrap/PaymentJobsRuntime.ts';

const connectionString = process.argv[2];
if (!/^postgres(?:ql)?:\/\//.test(connectionString ?? '') || process.argv[3] !== 'local-disposable-fixture') {
  throw new Error('PAYMENT_REALM_FIXTURE_ARGUMENTS_REQUIRED');
}

const admin = new Client({ connectionString });
await admin.connect();
try {
  await admin.query(`
    alter role zhudatuanpaymentjob login password 'FixturePaymentJobA17';
    alter role hbbtznpaymentjob login password 'FixturePaymentJobB17';
    alter role zhudatuanpaymentwebhookapi login password 'FixturePaymentWebhook17';
    insert into payment.intent(
      id,order_id,member_id,currency,amount_minor,state,idempotency_key,provider_reference,expires_at,mall_id
    ) values
      ('intent:realm:a','order:realm:a','member:realm:a','CNY',100,'created','idem:realm:a','provider:realm:a',
        clock_timestamp()+interval '1 hour','mall-zhudatuan'),
      ('intent:realm:b','order:realm:b','member:realm:b','CNY',200,'created','idem:realm:b','provider:realm:b',
        clock_timestamp()+interval '1 hour','mall:d1708f04df2dd8a61736852c4900fb43')
    on conflict(id) do nothing;
    insert into payment.attempt(id,intent_id,tender_id,provider,state,requested_at,mall_id) values
      ('attempt:realm:a','intent:realm:a','tender:wechat','wechat','failed',clock_timestamp(),'mall-zhudatuan'),
      ('attempt:realm:b','intent:realm:b','tender:wechat','wechat','failed',clock_timestamp(),
        'mall:d1708f04df2dd8a61736852c4900fb43')
    on conflict(id) do nothing;
  `);

  const paymentTables = [
    'allocation','attempt','capture','deadletterreview','effect','intent','intenttender','merchantreceipt',
    'observation','payment','prepay','providerattempt','recoverycase','recoveryrequest','refund','refundcommand',
    'refundtender','supplierrefundallocation',
  ];
  const policies = await admin.query(`select tablename,policyname,roles::text,cmd,qual,with_check
    from pg_policies where schemaname='payment' order by tablename,policyname`);
  const rls = await admin.query(`select tablename,rowsecurity from pg_tables
    where schemaname='payment' and tablename=any($1::text[]) order by tablename`, [paymentTables]);
  assert.equal(rls.rowCount, paymentTables.length);
  assert.equal(rls.rows.every(({ rowsecurity }) => rowsecurity), true, 'PAYMENT_RLS_NOT_ENABLED');
  assert.equal(policies.rows.some(({ policyname }) => ['appscope','jobscope'].includes(policyname)), false);
  for (const table of paymentTables) {
    const policy = policies.rows.find((candidate) => candidate.tablename === table && candidate.policyname === 'paymentjobscope');
    assert.ok(policy, `PAYMENT_JOB_POLICY_MISSING:${table}`);
    assert.match(`${policy.qual} ${policy.with_check}`, /payment_job_mall_allowed/);
  }

  const retired = await admin.query(`select roles.rolname,roles.rolcanlogin,roles.rolinherit,roles.rolbypassrls,
      authentication.rolpassword is null password_retired
    from pg_roles roles join pg_authid authentication on authentication.oid=roles.oid
    where roles.rolname in('shopapp','shopread') order by roles.rolname`);
  assert.deepEqual(retired.rows, [
    { rolname: 'shopapp', rolcanlogin: false, rolinherit: false, rolbypassrls: false, password_retired: true },
    { rolname: 'shopread', rolcanlogin: false, rolinherit: false, rolbypassrls: false, password_retired: true },
  ]);
  const legacyPaymentAcl = await admin.query(`select grantee from information_schema.role_table_grants
    where table_schema='payment' and grantee in('shopapp','shopjob','shopread') limit 1`);
  assert.equal(legacyPaymentAcl.rowCount, 0);
  const legacyPaymentFunctions = await admin.query(`select grantee from information_schema.role_routine_grants
    where specific_schema='payment' and grantee in('shopapp','shopjob','shopread') limit 1`);
  assert.equal(legacyPaymentFunctions.rowCount, 0);
  const legacyPaymentSequences = await admin.query(`select grantee from information_schema.role_usage_grants
    where object_schema='payment' and grantee in('shopapp','shopjob','shopread') limit 1`);
  assert.equal(legacyPaymentSequences.rowCount, 0);
  const legacyPaymentSchema = await admin.query(`select role.name
    from (values('shopapp'),('shopjob'),('shopread')) role(name)
    where has_schema_privilege(role.name,'payment','USAGE')`);
  assert.equal(legacyPaymentSchema.rowCount, 0);
  const catalogJob = await admin.query(`select has_table_privilege('shopjob','catalog.product','SELECT') catalog,
    has_table_privilege('shopjob','payment.intent','SELECT') payment`);
  assert.deepEqual(catalogJob.rows[0], { catalog: true, payment: false });

  const l0 = await roleClient('zhudatuanpaymentjob', 'FixturePaymentJobA17',
    'organization-platform-root', 'mall-zhudatuan', 'realm:l0');
  try {
    const visible = await l0.query(`select id from payment.intent
      where id in('intent:realm:a','intent:realm:b') order by id`);
    assert.deepEqual(visible.rows, [{ id: 'intent:realm:a' }]);
    assert.equal((await l0.query("update payment.intent set state='authorizing' where id='intent:realm:a' returning id")).rowCount, 1);
    assert.equal((await l0.query("update payment.intent set state='authorizing' where id='intent:realm:b' returning id")).rowCount, 0);
    await assert.rejects(() => l0.query(`insert into payment.intent(
      id,order_id,member_id,currency,amount_minor,state,idempotency_key,provider_reference,expires_at,mall_id
    ) values('intent:forbidden','order:forbidden','member:forbidden','CNY',1,'created','idem:forbidden',
      'provider:forbidden',clock_timestamp()+interval '1 hour','mall-zhudatuan')`), /permission denied/);
    await assert.rejects(() => l0.query("delete from payment.intent where id='intent:realm:a'"), /permission denied/);
    assert.equal((await l0.query(`insert into payment.observation(
      id,attempt_id,provider_event_id,state,amount_minor,currency,payload_hash,observed_at,mall_id
    ) values('observation:realm:a','attempt:realm:a','event:realm:a','failed',100,'CNY',repeat('a',64),
      clock_timestamp(),'mall-zhudatuan') returning id`)).rowCount, 1);
    await assert.rejects(() => l0.query(`insert into payment.observation(
      id,attempt_id,provider_event_id,state,amount_minor,currency,payload_hash,observed_at,mall_id
    ) values('observation:realm:cross','attempt:realm:b','event:realm:cross','failed',200,'CNY',repeat('b',64),
      clock_timestamp(),'mall:d1708f04df2dd8a61736852c4900fb43')`), /row-level security/);
    const compatibility = await paymentJobsRuntimeCompatibility({ query: (sql, values) => l0.query(sql, values) });
    assert.equal(compatibility.current_user, 'zhudatuanpaymentjob');
    assert.equal(compatibility.scope_bound, true);
    assert.equal(compatibility.privileges, true);
  } finally {
    await l0.end();
  }

  const missing = await roleClient('zhudatuanpaymentjob', 'FixturePaymentJobA17');
  try { assert.equal((await missing.query('select id from payment.intent')).rowCount, 0); } finally { await missing.end(); }
  const forged = await roleClient('zhudatuanpaymentjob', 'FixturePaymentJobA17',
    'mall:d1708f04df2dd8a61736852c4900fb43', 'mall:d1708f04df2dd8a61736852c4900fb43', 'realm:l1');
  try { assert.equal((await forged.query("select id from payment.intent where id='intent:realm:b'")).rowCount, 0); }
  finally { await forged.end(); }

  const l1 = await roleClient('hbbtznpaymentjob', 'FixturePaymentJobB17',
    'mall:d1708f04df2dd8a61736852c4900fb43', 'mall:d1708f04df2dd8a61736852c4900fb43', 'realm:l1');
  try { assert.deepEqual((await l1.query("select id from payment.intent where id like 'intent:realm:%' order by id")).rows,
    [{ id: 'intent:realm:b' }]); } finally { await l1.end(); }

  const webhook = await roleClient('zhudatuanpaymentwebhookapi', 'FixturePaymentWebhook17',
    undefined, 'mall-zhudatuan', undefined, 'api');
  try { assert.deepEqual((await webhook.query("select id from payment.intent where id like 'intent:realm:%' order by id")).rows,
    [{ id: 'intent:realm:a' }]); } finally { await webhook.end(); }
} finally {
  await admin.end();
}

console.log('payment Realm isolation PG17 passed: realms=2 same-mall=allow cross-mall=deny dml=select/insert/update/delete legacy-payment-acl=0');

async function roleClient(role, password, dataScopeId, mallId, realmId, workload = 'jobs') {
  const url = new URL(connectionString);
  url.username = role;
  url.password = password;
  const options = [`-c app.workload=${workload}`];
  if (dataScopeId !== undefined) options.push(`-c app.scope_id=${dataScopeId}`);
  else if (mallId !== undefined) options.push(`-c app.scope_id=${mallId}`);
  if (mallId !== undefined) options.push(`-c app.mall_id=${mallId}`);
  if (realmId !== undefined) options.push(`-c app.realm_id=${realmId}`);
  const client = new Client({ connectionString: url.toString(), options: options.join(' ') });
  await client.connect();
  return client;
}
