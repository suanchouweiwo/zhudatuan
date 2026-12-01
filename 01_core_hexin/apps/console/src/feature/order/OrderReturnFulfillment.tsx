import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createIdempotencyKey } from '@shop/sdk/context';
import { createFetchFulfillmentReturnsInspect, createFetchFulfillmentReturnsReceive } from '@shop/sdk/fulfillment';
import { useEffect, useRef, useState } from 'react';
import { Button, Dialog, DialogTrigger, Heading, Popover } from 'react-aria-components';
import { useConsoleContext } from '../../entity/session/ConsoleContext';
import { consoleCommand } from '../../shared/api/Client';
import { safeQueryError } from '../../shared/api/QueryState';
import { appConfig } from '../../shared/config/AppConfig';
import { orderDetailKey } from './OrderDetailQuery';
import type { OrderRecord } from './OrderSchema';

type ReturnParcel = NonNullable<NonNullable<OrderRecord['aftersales']>[number]['returnRecords']>[number];
const receive = createFetchFulfillmentReturnsReceive(appConfig.apiBaseUrl);
const inspect = createFetchFulfillmentReturnsInspect(appConfig.apiBaseUrl);
const parcelLabels: Readonly<Record<string, string>> = {
  authorized: '待寄回', intransit: '待收货', received: '已收货，待验货', inspected: '已验货', accepted: '验货通过', rejected: '验货未通过',
};

export function useReturnPreviewUpdates(orderId: string) {
  const context = useConsoleContext();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!import.meta.env.DEV || !document.documentElement.hasAttribute('data-return-preview')) return;
    const events = new EventSource('/__simulation/return-events');
    events.addEventListener('return-change', () => {
      void queryClient.invalidateQueries({ queryKey: orderDetailKey(context, orderId).slice(0, 5) });
    });
    return () => events.close();
  }, [context, orderId, queryClient]);
}

export function SimulatedReturnRefund({ orderId, aftersaleId, product, amount }: Readonly<{
  orderId: string; aftersaleId: string; product: string; amount: string;
}>) {
  const context = useConsoleContext();
  const queryClient = useQueryClient();
  const refund = useMutation({
    mutationFn: async () => {
      const response = await fetch('/__simulation/return-refund', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId, aftersaleId }),
      });
      if (!response.ok) throw new Error('SIMULATED_RETURN_REFUND_FAILED');
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderDetailKey(context, orderId).slice(0, 5) }),
  });
  if (!import.meta.env.DEV || !document.documentElement.hasAttribute('data-return-preview')) return null;
  return <div>
    <Button type="button" className="orderconfirmbutton" isDisabled={refund.isPending || refund.isSuccess}
      onPress={() => refund.mutate()}>{`模拟退款 ${amount}`}</Button>
    <p>退款商品 {product}</p>
    {refund.isError && <p role="alert">模拟退款提交失败，请重试。</p>}
  </div>;
}

export function OrderReturnFulfillment({ orderId, parcel }: Readonly<{ orderId: string; parcel: ReturnParcel }>) {
  const context = useConsoleContext();
  const queryClient = useQueryClient();
  const [accepted, setAccepted] = useState(true);
  const [note, setNote] = useState('');
  const request = useRef<{ payload: string; key: string } | undefined>(undefined);
  const receiving = parcel.state === 'intransit';
  const inspecting = parcel.state === 'received';
  const action = receiving ? '确认收货' : '记录验货';
  const mutation = useMutation({
    mutationFn: ({ key, accepted, note }: { key: string; accepted: boolean; note: string }) => {
      const options = consoleCommand(context.scope, {
        accessVersion: context.session.accessVersion, idempotencyKey: key, expectedVersion: Number(parcel.version),
        ...(context.session.csrf === undefined ? {} : { csrfToken: context.session.csrf }),
      });
      const path = { returnid: parcel.id };
      return receiving ? receive({ path, body: {} }, options)
        : inspect({ path, body: { accepted, inspection: { note } } }, options);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderDetailKey(context, orderId).slice(0, 5) }),
  });

  return <div>
    <p><strong>{parcelLabels[parcel.state] ?? parcel.state}</strong></p>
    {parcel.trackingNumber && <p>退货运单号 {parcel.trackingNumber}</p>}
    {parcel.inspectionNote && <p>验货备注 {parcel.inspectionNote}</p>}
    {(receiving || inspecting) && <DialogTrigger>
      <Button type="button" className="orderconfirmbutton" isDisabled={mutation.isPending}>{action}</Button>
      <Popover className="orderpreviewpopover" placement="bottom start" offset={8}>
        <Dialog className="orderpreviewdialog" aria-label={action}>
          {({ close }) => <>
            <Heading slot="title">{action}</Heading>
            <p>退货运单号 {parcel.trackingNumber}</p>
            {inspecting && <>
              <label>验货结果 <select value={accepted ? 'accepted' : 'rejected'} disabled={mutation.isPending}
                onChange={(event) => setAccepted(event.target.value === 'accepted')}>
                <option value="accepted">通过</option><option value="rejected">不通过</option>
              </select></label>
              <label>验货备注 <input value={note} maxLength={1000} disabled={mutation.isPending}
                onChange={(event) => setNote(event.target.value)} /></label>
            </>}
            {mutation.error && <p role="alert">提交失败 · {safeQueryError(mutation.error)}</p>}
            <div className="orderpreviewdialogactions">
              <Button type="button" onPress={close} isDisabled={mutation.isPending}>取消</Button>
              <Button type="button" isDisabled={mutation.isPending} onPress={() => {
                const cleanNote = note.trim();
                const payload = JSON.stringify([parcel.version, accepted, cleanNote]);
                request.current = request.current?.payload === payload ? request.current : { payload, key: createIdempotencyKey() };
                mutation.mutate({ key: request.current.key, accepted, note: cleanNote }, { onSuccess: close });
              }}>{receiving ? '确认收货' : '提交验货结果'}</Button>
            </div>
          </>}
        </Dialog>
      </Popover>
    </DialogTrigger>}
  </div>;
}
