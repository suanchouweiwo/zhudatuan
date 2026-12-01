import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useConsoleContext } from '../../entity/session/ConsoleContext';
import { orderDetailKey } from './OrderDetailQuery';
import { formatOrderTime } from './OrderPresentation';
import type { OrderRecord } from './OrderSchema';

export function OrderReturnInventoryPreview({ order }: Readonly<{ order: OrderRecord }>) {
  const context = useConsoleContext();
  const queryClient = useQueryClient();
  const movements = order.preview_inventory_movements ?? [];
  const returns = (order.aftersales ?? []).flatMap((sale) => {
    const item = order.lines?.find(({ id }) => id === sale.lineId);
    if (!item || sale.kind !== 'return' || sale.quantity == null) return [];
    return (sale.returnRecords ?? []).filter((parcel) => parcel.state === 'accepted'
      && !movements.some((movement) => movement.lineId === item.id && movement.returnId === parcel.id))
      .map((parcel) => ({ parcel, item, quantity: sale.quantity }));
  });
  const restock = useMutation({
    mutationFn: async (returnId: string) => {
      const response = await fetch('/__simulation/return-restock', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId: order.id, returnId }),
      });
      if (!response.ok) throw new Error('SIMULATED_RESTOCK_FAILED');
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderDetailKey(context, order.id).slice(0, 5) }),
  });
  if (!returns.length && !movements.length) return null;

  return <section className="orderdetailsection" aria-label="库存流水（模拟）">
    <h3>库存流水（模拟）</h3>
    {movements.map((movement) => {
      const item = order.lines?.find(({ id }) => id === movement.lineId);
      const details = [
        ['流水单号', movement.id], ['商品', item?.title ?? movement.lineId], ['SKU', item?.sku ?? movement.lineId],
        ['仓库', movement.warehouse], ['库存变动', `退货入库 +${movement.quantity} 件`],
        ['在库数量', `${movement.onHandBefore} → ${movement.onHandAfter} 件`], ['关联退件', movement.returnId],
        ['入库时间', formatOrderTime(movement.occurredAt)],
      ];
      return <div key={movement.id} className="orderdetailgrid" role="status">
        {details.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
      </div>;
    })}
    {returns.map(({ parcel, item, quantity }) => <div key={parcel.id} className="orderrelationaction">
      <p>{item.title} · 验货通过 · 待入库 {quantity} 件</p>
      <button type="button" className="orderconfirmbutton" disabled={restock.isPending} onClick={() => restock.mutate(parcel.id)}>模拟退货入库</button>
    </div>)}
    {restock.isError && <p role="alert">模拟退货入库失败，请重试。</p>}
  </section>;
}
