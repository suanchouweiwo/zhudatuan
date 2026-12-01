import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useConsoleContext } from '../../entity/session/ConsoleContext';
import { formatDate, formatMinor } from '../../shared/ui/Format';
import { orderDetailKey, readOrderDetail } from '../order/OrderDetailQuery';

export function FinanceRefundPreview({ orderId }: Readonly<{ orderId: string | null }>) {
  const context = useConsoleContext();
  const queryClient = useQueryClient();
  const key = orderDetailKey(context, orderId ?? '');
  const query = useQuery({ queryKey: key, enabled: !!orderId,
    queryFn: ({ signal }) => readOrderDetail(context, orderId ?? '', signal) });
  const reconcile = useMutation({
    mutationFn: async (refundId: string) => {
      const reply = await fetch('/__simulation/refund-reconciliation', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId, refundId }),
      });
      if (!reply.ok) throw new Error('SIMULATED_REFUND_MISMATCH');
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
  });
  const order = query.data;
  const refunds = order?.payment_fact?.refunds ?? [];

  return <section aria-label="退款对账（模拟）">
    <div className="financequerystate">
      <h2>退款对账（模拟）</h2>
      {order && <p>订单 {order.order_number}</p>}
      {!orderId && <p>从订单详情的「支付与退款」打开退款对账。</p>}
      {orderId && query.isPending && <p role="status">正在读取退款单和财务分录…</p>}
      {query.isError && <p role="alert">退款数据读取失败。</p>}
      {order && !refunds.length && <p>当前订单没有退款记录。</p>}
      {reconcile.isError && <p role="alert">退款单与已记账分录未匹配，核验未完成。</p>}
    </div>
    {refunds.length > 0 && <div className="financetablewrap">
      <table className="financetable" aria-label="模拟退款与分录匹配结果">
        <thead><tr><th scope="col">退款单号</th><th scope="col">退款金额</th><th scope="col">财务凭证</th>
          <th scope="col">借方</th><th scope="col">贷方</th><th scope="col">差额</th><th scope="col">对账结果</th></tr></thead>
        <tbody>{refunds.map((refund) => {
          const matched = order?.preview_refund_reconciliations?.find(({ refundId }) => refundId === refund.id);
          const journal = order?.finance_facts?.find(({ id, referenceId, referenceType }) =>
            matched ? id === matched.journalId : referenceId === refund.id && referenceType === 'payment.refunded');
          const leg = (side: 'debit' | 'credit') => {
            const values = journal?.entries.filter((entry) => entry.side === side) ?? [];
            return values.length === 1 ? formatMinor(values[0]!.amountMinor, journal!.currency) : '—';
          };
          return <tr key={refund.id}>
            <td>{refund.id}</td><td>{formatMinor(refund.amountMinor, refund.currency)}</td><td>{journal?.id ?? '—'}</td>
            <td>{leg('debit')}</td><td>{leg('credit')}</td><td>{matched ? formatMinor(0, refund.currency) : '—'}</td>
            <td>{matched ? <div role="status"><strong>已对账</strong><div>{formatDate(matched.matchedAt)}</div></div>
              : <div className="financepageactions"><button type="button" disabled={reconcile.isPending}
                onClick={() => reconcile.mutate(refund.id)}>核验退款分录</button></div>}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>}
  </section>;
}
