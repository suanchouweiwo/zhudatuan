import { createFetchFulfillmentReturnsReceive, createFetchFulfillmentReturnsInspect } from '@shop/sdk/fulfillment';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from 'react-aria-components';
import { useConsoleContext } from '../../entity/session/ConsoleContext';
import { consoleCommand } from '../../shared/api/Client';
import { appConfig } from '../../shared/config/AppConfig';
import { safeQueryError } from '../../shared/api/QueryState';
import { orderDetailKey } from './OrderDetailQuery';
import type { OrderAftersale, OrderRecord } from './OrderSchema';

type ReturnRecord = NonNullable<OrderAftersale['returns']>[number];
const receiveReturn = createFetchFulfillmentReturnsReceive(appConfig.apiBaseUrl);
const inspectReturn = createFetchFulfillmentReturnsInspect(appConfig.apiBaseUrl);

export function OrderReturnAction({ order, returns, onProcessed }: Readonly<{
  order: OrderRecord; returns: readonly ReturnRecord[]; onProcessed: () => void;
}>) {
  const context = useConsoleContext();
  const client = useQueryClient();
  const [selected, setSelected] = useState(returns[0]?.id ?? '');
  const [tracking, setTracking] = useState('');
  const [note, setNote] = useState('');
  const item = returns.find(record => record.id === selected);
  const receiving = item?.state === 'authorized' || item?.state === 'intransit';
  const mutation = useMutation({
    mutationFn: async (accepted: boolean) => {
      if (!item) throw new Error('RETURN_NOT_FOUND');
      const command = consoleCommand(context.scope, {
        accessVersion: context.session.accessVersion, expectedVersion: item.version,
        ...(context.session.csrf === undefined ? {} : { csrfToken: context.session.csrf }),
      });
      if (receiving) await receiveReturn({ path: { returnid: item.id }, body: { tracking: tracking.trim() } }, command);
      else await inspectReturn({ path: { returnid: item.id }, body: { accepted, inspection: { note: note.trim() } } }, command);
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: orderDetailKey(context, order.id).slice(0, 5) });
      onProcessed();
    },
  });
  return <div className="orderpreviewdialog ordershipmentform">
    <label>退货单<select value={selected} onChange={event => setSelected(event.target.value)}>
      {returns.map(record => <option key={record.id} value={record.id}>{record.id}</option>)}
    </select></label>
    {receiving ? <label>退货运单号<input value={tracking} onChange={event => setTracking(event.target.value)} /></label>
      : <label>质检说明<input value={note} onChange={event => setNote(event.target.value)} /></label>}
    {mutation.error ? <p role="alert">{safeQueryError(mutation.error)}</p> : null}
    <div className="orderpreviewdialogactions">
      {!receiving ? <Button type="button" isDisabled={mutation.isPending || !note.trim()} onPress={() => mutation.mutate(false)}>质检不通过</Button> : null}
      <Button type="button" isDisabled={mutation.isPending || (receiving ? !tracking.trim() : !note.trim())}
        onPress={() => mutation.mutate(true)}>{receiving ? '确认退货收货' : '质检通过'}</Button>
    </div>
  </div>;
}
