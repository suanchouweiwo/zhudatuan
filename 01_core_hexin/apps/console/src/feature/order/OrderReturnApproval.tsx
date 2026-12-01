import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createIdempotencyKey } from '@shop/sdk/context';
import { createFetchOrderAftersalesApprove } from '@shop/sdk/order';
import { useRef, useState } from 'react';
import { Button, Dialog, DialogTrigger, Heading, Popover } from 'react-aria-components';
import { useConsoleContext } from '../../entity/session/ConsoleContext';
import { consoleCommand } from '../../shared/api/Client';
import { safeQueryError } from '../../shared/api/QueryState';
import { appConfig } from '../../shared/config/AppConfig';
import { orderDetailKey } from './OrderDetailQuery';
import type { OrderRecord } from './OrderSchema';

const approveReturn = createFetchOrderAftersalesApprove(appConfig.apiBaseUrl);

export function OrderReturnApproval({ order, aftersale }: Readonly<{
  order: OrderRecord;
  aftersale: NonNullable<OrderRecord['aftersales']>[number];
}>) {
  const context = useConsoleContext();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const request = useRef<{ reason: string; key: string } | undefined>(undefined);
  const mutation = useMutation({
    mutationFn: ({ reason, key }: { reason: string; key: string }) => approveReturn(
      { path: { aftersaleid: aftersale.id }, body: { reason } },
      consoleCommand(context.scope, {
        accessVersion: context.session.accessVersion,
        idempotencyKey: key,
        ...(aftersale.version == null ? {} : { expectedVersion: Number(aftersale.version) }),
        ...(context.session.csrf === undefined ? {} : { csrfToken: context.session.csrf }),
      }),
    ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: orderDetailKey(context, order.id).slice(0, 5) });
    },
  });

  return (
    <DialogTrigger>
      <Button type="button" className="orderconfirmbutton" isDisabled={mutation.isPending}>受理退货</Button>
      <Popover className="orderpreviewpopover" placement="bottom start" offset={8}>
        <Dialog className="orderpreviewdialog" aria-label="受理退货">
          {({ close }) => <>
            <Heading slot="title">受理退货</Heading>
            <p>申请原因 {aftersale.reason}</p>
            <label>受理备注 <input value={reason} maxLength={1000} disabled={mutation.isPending}
              onChange={(event) => { mutation.reset(); setReason(event.target.value); }} /></label>
            {mutation.error && <p role="alert">受理失败 · {safeQueryError(mutation.error)}</p>}
            <div className="orderpreviewdialogactions">
              <Button type="button" onPress={close} isDisabled={mutation.isPending}>取消</Button>
              <Button type="button" isDisabled={!reason.trim() || mutation.isPending} onPress={() => {
                const note = reason.trim();
                request.current = request.current?.reason === note ? request.current : { reason: note, key: createIdempotencyKey() };
                mutation.mutate(request.current, { onSuccess: () => close() });
              }}>{mutation.isPending ? '正在受理…' : '确认受理'}</Button>
            </div>
          </>}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
