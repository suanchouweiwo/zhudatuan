import { createHash } from 'node:crypto';
import type { OperationDatabase } from '../../../../foundation/application/ModuleOperations';

export interface OrderReceivedEventInput {
  readonly order: string;
  readonly mall: string;
  readonly member: string;
  readonly source: 'fulfillment' | 'member';
  readonly actor?: string;
  readonly correlation: string;
}

export async function publishOrderReceived(database: OperationDatabase, input: OrderReceivedEventInput): Promise<void> {
  const payload = JSON.stringify({
    mall: input.mall,
    order: input.order,
    member: input.member,
    source: input.source,
    actor: input.actor ?? null,
  });
  await database.query(
    `insert into runtime.outbox(id,event_type,event_version,aggregate_type,aggregate_id,scope_id,payload,trace_id,occurred_at,available_at)
    values($1,'order.received',1,'order',$2,$3,$4::jsonb,$5,clock_timestamp(),clock_timestamp())
    on conflict do nothing`,
    [eventId(input.order), input.order, input.mall, payload, input.correlation]
  );
}

function eventId(order: string): string {
  const digest = createHash('sha256').update(order).digest('hex').slice(0, 32);
  return `event:order:received:${digest}`;
}
