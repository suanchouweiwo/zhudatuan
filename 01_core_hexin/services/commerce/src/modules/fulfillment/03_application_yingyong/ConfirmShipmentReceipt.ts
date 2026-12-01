import { randomUUID } from 'node:crypto';
import { reject, requireAccess, type OperationAction } from '../../../foundation/application/ModuleOperations';
import { orderPort, publishOrderReceived } from '../../order_dingdan';

export const confirmShipmentReceipt: OperationAction = async (request, database) => {
  const access = requireAccess(request);
  const fulfillmentId = request.input.path.fulfillmentid!;
  const selected = await database.query<{
    order_id: string; mall_id: string; member_id: string; payment_state: string;
    lifecycle_state: string; fulfillment_state: string; shipment_state: string;
  }>(`select orders.id order_id,orders.mall_id,orders.member_id,orders.payment_state,orders.lifecycle_state,
      orders.fulfillment_state,shipment.state shipment_state
    from ordering.orderrecord orders
    join fulfillment.fulfillmentorder shipment on shipment.mall_id=orders.mall_id and shipment.order_id=orders.id
    where shipment.id=$1 and shipment.kind='shipment' and ($2::text is null or orders.mall_id=$2)
      and case $3::text when 'supplier' then shipment.partner_id=$4 when 'store' then shipment.store_id=$4
        when 'mall' then orders.mall_id=$4 else exists (
          select 1 from organization.unitclosure closure where closure.ancestor_id=$4 and closure.descendant_id=orders.mall_id) end
    for update of orders,shipment`, [fulfillmentId, access.mall_id ?? null, access.scope.kind, access.scope.id]);
  const order = selected.rows[0];
  if (!order) reject(404, 'RESOURCE_NOT_FOUND');

  const milestones = await database.query<{ kind: string; tracking: string; occurredAt: Date }>(`
    select kind,external_id tracking,occurred_at "occurredAt" from fulfillment.milestone
    where mall_id=$1 and fulfillment_id=$2 and nullif(external_id,'') is not null
      and ((kind='shipment' and state='shipped') or (kind='receipt' and state='delivered'))
    order by occurred_at desc,id desc`, [order.mall_id, fulfillmentId]);
  const existingReceipt = milestones.rows.find(({ kind }) => kind === 'receipt');
  if (existingReceipt) {
    return { status: 200, body: { fulfillmentId, tracking: existingReceipt.tracking,
      occurredAt: existingReceipt.occurredAt, orderCompleted: order.fulfillment_state === 'delivered' } };
  }

  const shipment = milestones.rows.find(({ kind }) => kind === 'shipment');
  if (!shipment || order.payment_state !== 'paid' || order.lifecycle_state !== 'active'
    || ['completed', 'cancelled'].includes(order.shipment_state)) reject(409, 'SHIPMENT_RECEIPT_NOT_AVAILABLE');

  const inserted = await database.query<{ occurredAt: Date }>(`
    insert into fulfillment.milestone(id,mall_id,fulfillment_id,kind,state,external_id,evidence,occurred_at)
    values($1,$2,$3,'receipt','delivered',$4,$5::jsonb,clock_timestamp()) returning occurred_at "occurredAt"`,
  [`milestone:${randomUUID()}`, order.mall_id, fulfillmentId, shipment.tracking,
    JSON.stringify({ actor: access.actor.id, membership: access.membership.id })]);
  const occurredAt = inserted.rows[0]!.occurredAt;
  await database.query(`update fulfillment.fulfillmentorder set state='completed',version=version+1,updated_at=$3
    where mall_id=$1 and id=$2`, [order.mall_id, fulfillmentId, occurredAt]);

  const orderCompleted = await orderPort.completeFulfillment(database, order.order_id);
  if (orderCompleted) {
    await publishOrderReceived(database, { order: order.order_id, mall: order.mall_id, member: order.member_id,
      source: 'fulfillment', actor: access.actor.id, correlation: access.trace });
  }
  return { status: 200, body: { fulfillmentId, tracking: shipment.tracking, occurredAt, orderCompleted } };
};
