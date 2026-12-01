import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createIdempotencyKey } from '@shop/sdk/context';
import { createFetchFulfillmentShipmentsReceive } from '@shop/sdk/fulfillment';
import { useRef, useState } from 'react';
import { Button, Dialog, DialogTrigger, Heading, Popover } from 'react-aria-components';
import { useConsoleContext } from '../../entity/session/ConsoleContext';
import { consoleCommand } from '../../shared/api/Client';
import { safeQueryError } from '../../shared/api/QueryState';
import { appConfig } from '../../shared/config/AppConfig';
import { orderDetailKey } from './OrderDetailQuery';
import { OrderIcon } from './OrderIcon';
import type { OrderRecord } from './OrderSchema';

const receiveShipment = createFetchFulfillmentShipmentsReceive(appConfig.apiBaseUrl);

export function OrderReceiptAction({ order, refreshed, onReceived }: Readonly<{
  order: OrderRecord | undefined;
  refreshed: boolean;
  onReceived: () => void;
}>) {
  const context = useConsoleContext();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState('');
  const requests = useRef(new Map<string, string>());
  const eligible = (order?.fulfillments ?? []).flatMap((item) => {
    if (item.kind !== 'shipment' || ['completed', 'cancelled'].includes(item.state)) return [];
    const tracking = item.milestones.find((step) => step.kind === 'shipment' && step.state === 'shipped' && step.tracking)?.tracking;
    return tracking ? [{ id: item.id, tracking }] : [];
  });
  const shipment = eligible.find(({ id }) => id === selected) ?? eligible[0];
  const canReceive = refreshed && order?.payment_state === 'paid' && order.lifecycle_state === 'active' && shipment !== undefined;
  const mutation = useMutation({
    mutationFn: ({ id, key }: { id: string; key: string }) => receiveShipment(
      { path: { fulfillmentid: id }, body: {} },
      consoleCommand(context.scope, {
        accessVersion: context.session.accessVersion,
        idempotencyKey: key,
        ...(context.session.csrf === undefined ? {} : { csrfToken: context.session.csrf }),
      }),
    ),
    onSuccess: async () => {
      if (order) await queryClient.invalidateQueries({ queryKey: orderDetailKey(context, order.id).slice(0, 5) });
      onReceived();
    },
  });

  if (!canReceive && !mutation.isPending) return null;
  return (
    <DialogTrigger>
      <Button type="button" isDisabled={!canReceive || mutation.isPending} className="orderconfirmbutton">
        <OrderIcon name="check" />确认签收
      </Button>
      <Popover className="orderpreviewpopover" placement="top end" offset={8}>
        <Dialog className="orderpreviewdialog" aria-label="确认签收">
          {({ close }) => (
            <>
              <Heading slot="title">确认签收</Heading>
              <p>订单 {order?.order_number}</p>
              {eligible.length > 1 && (
                <label>发货运单 <select value={shipment?.id ?? ''} disabled={mutation.isPending}
                  onChange={(event) => { mutation.reset(); setSelected(event.target.value); }}>
                  {eligible.map(({ id, tracking }) => <option key={id} value={id}>{tracking} · {id}</option>)}
                </select></label>
              )}
              <p>运单号 {shipment?.tracking}</p>
              {mutation.error && <p role="alert">签收提交失败 · {safeQueryError(mutation.error)}</p>}
              <div className="orderpreviewdialogactions">
                <Button type="button" onPress={close} isDisabled={mutation.isPending}>取消</Button>
                <Button type="button" isDisabled={!canReceive || mutation.isPending} onPress={() => {
                  if (!shipment || !canReceive) return;
                  const key = requests.current.get(shipment.id) ?? createIdempotencyKey();
                  requests.current.set(shipment.id, key);
                  mutation.mutate({ id: shipment.id, key }, { onSuccess: () => close() });
                }}>{mutation.isPending ? '正在提交…' : '确认签收'}</Button>
              </div>
            </>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
