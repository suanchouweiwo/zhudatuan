import { createSecureId } from '@shop/sdk/context';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { FrontendOrder } from '../../adapters/frontendData';
import type { ApiOrder } from '../../services/productionApi.types';
import { loadProductionApi } from '../../services/productionApiLoader';
import type { OrderAftersaleReceipt, ReturnParcel } from '../../types';

const parcelStatus: Readonly<Record<string, string>> = {
  intransit: '退件运输中，待收货', received: '已收货，待验货', inspected: '已验货', accepted: '验货通过', rejected: '验货未通过',
};

function returnStatus(receipt: OrderAftersaleReceipt): string {
  if (receipt.state === 'requested') return '待审核';
  if (receipt.state === 'approved') return receipt.returnMethod === 'pickup' ? '审核通过，待取件' : '审核通过，待寄回';
  if (receipt.state === 'rejected') return '审核未通过';
  if (receipt.state === 'completed') return '已完成';
  if (receipt.state === 'cancelled') return '已取消';
  return '处理中';
}

export function OrderReturnDetails({ order, onApplied }: Readonly<{ order: FrontendOrder; onApplied: () => void }>) {
  const [detail, setDetail] = useState<ApiOrder>();
  const [selected, setSelected] = useState<string[]>([]);
  const [reason, setReason] = useState('');
  const [method, setMethod] = useState<'self_send' | 'pickup'>('self_send');
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [submitError, setSubmitError] = useState(false);
  const request = useRef<{ payload: string; key: string } | undefined>(undefined);
  const inFlight = useRef(false);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    let active = true;
    let generation = 0;
    const refresh = () => {
      const current = ++generation;
      void loadProductionApi().then((api) => api.readOrder(order.orderId)).then((next) => {
        if (!active || generation !== current) return;
        setDetail(next);
        setLoadError(false);
      }).catch(() => { if (active && generation === current) setLoadError(true); });
    };
    const simulation = import.meta.env.DEV && document.documentElement.hasAttribute('data-return-preview');
    setPreview(simulation);
    const events = simulation ? new EventSource('/__simulation/return-events') : undefined;
    events?.addEventListener('return-change', refresh);
    refresh();
    window.addEventListener('focus', refresh);
    return () => { active = false; events?.close(); window.removeEventListener('focus', refresh); };
  }, [order.orderId]);

  const aftersales = detail?.aftersales ?? [];
  const shipmentLines = new Set(detail?.shipments?.flatMap(({ lineIds }) => lineIds ?? []));
  const available = order.items.filter(({ orderLineId }) => orderLineId && shipmentLines.has(orderLineId)
    && !aftersales.some((sale) => (sale.lineId === null || sale.lineId === orderLineId)
      && ['requested', 'approved', 'processing', 'completed'].includes(sale.state)));
  const lines = available.flatMap(({ orderLineId }) => orderLineId && selected.includes(orderLineId) ? [orderLineId] : []).sort();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current || !detail || lines.length === 0 || !reason.trim()) return;
    inFlight.current = true;
    setSubmitting(true);
    setSubmitError(false);
    const payload = JSON.stringify([lines, reason.trim(), method]);
    request.current = request.current?.payload === payload ? request.current : { payload, key: createSecureId() };
    try {
      const api = await loadProductionApi();
      const receipts = await api.applyOrderAftersale(order.orderId,
        { kind: 'return', lines, reason: reason.trim(), returnMethod: method }, request.current.key);
      setDetail((previous) => previous && { ...previous, aftersales: [...receipts, ...(previous.aftersales ?? [])] });
      setSelected([]);
      setReason('');
      request.current = undefined;
      onApplied();
    } catch {
      setSubmitError(true);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  return (
    <section aria-label="订单退货" className="border-t border-gray-200 bg-blue-50/50 p-3 space-y-2 text-xs text-gray-700">
      <h2 className="font-bold text-gray-900">订单退货</h2>
      {loadError && <p role="alert">暂时无法读取退货信息，请重新打开后重试。</p>}
      {!detail && !loadError && <p role="status">正在读取退货信息…</p>}
      {aftersales.filter(({ kind }) => kind === 'return').map((receipt) => (
        <div key={receipt.id} className="border border-gray-200 rounded bg-white p-2">
          <p>{order.items.find(({ orderLineId }) => orderLineId === receipt.lineId)?.product.title ?? '整单退货'}</p>
          {receipt.returnRecords?.length ? receipt.returnRecords.map((parcel) => (
            <ReturnParcelDetails key={parcel.id} parcel={parcel} receipt={receipt} preview={preview} />
          )) : <strong>{returnStatus(receipt)}</strong>}
          {detail?.refunds?.filter(({ aftersaleId, state }) => aftersaleId === receipt.id && state === 'succeeded').map((refund) => (
            <div key={refund.id} className="mt-2 border-t border-gray-100 pt-2" role="status">
              <strong>{preview ? '模拟退款成功' : '退款成功'} · ¥{(refund.amountMinor / 100).toFixed(2)}</strong>
              <p>退款单号 {refund.id}</p>
            </div>
          ))}
        </div>
      ))}
      {detail && !available.length && aftersales.length === 0 && <p>当前订单没有可退的实物商品。</p>}
      {available.length > 0 && <form onSubmit={(event) => void submit(event)}>
        <fieldset className="space-y-2" disabled={submitting}>
          <legend className="font-bold">选择退货商品</legend>
          {available.map(({ orderLineId, product, quantity }) => orderLineId && (
            <label key={orderLineId} className="flex items-center gap-2">
              <input type="checkbox" checked={selected.includes(orderLineId)} onChange={(event) => {
                const checked = event.target.checked;
                setSelected((current) => checked ? [...current, orderLineId] : current.filter((id) => id !== orderLineId));
              }} />{product.title} × {quantity}
            </label>
          ))}
          <label className="block">退货原因 <input value={reason} onChange={(event) => setReason(event.target.value)}
            required maxLength={1000} className="bg-white border border-gray-300 rounded px-2 py-1" /></label>
          <label className="block">退回方式 <select value={method} onChange={(event) => setMethod(event.target.value === 'pickup' ? 'pickup' : 'self_send')}
            className="bg-white border border-gray-300 rounded px-2 py-1"><option value="self_send">自行寄回</option><option value="pickup">上门取件</option></select></label>
          {submitError && <p role="alert">退货申请提交失败，请稍后重试。</p>}
          <button type="submit" disabled={lines.length === 0 || !reason.trim()} className="bg-[var(--sw-brand)] text-white font-bold rounded px-2.5 py-1 disabled:opacity-50">
            {submitting ? '正在提交…' : '提交退货申请'}
          </button>
        </fieldset>
      </form>}
    </section>
  );
}

function ReturnParcelDetails({ parcel, receipt, preview }: Readonly<{
  parcel: ReturnParcel; receipt: OrderAftersaleReceipt; preview: boolean;
}>) {
  const [tracking, setTracking] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trackingNumber = tracking.trim();
    if (!preview || !trackingNumber || busy) return;
    setBusy(true);
    setError(false);
    try {
      const response = await fetch('/__simulation/return-tracking', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnId: parcel.id, trackingNumber }),
      });
      if (!response.ok) throw new Error('RETURN_TRACKING_FAILED');
    } catch { setError(true); }
    finally { setBusy(false); }
  };
  return <div className="space-y-1">
    <strong>{parcelStatus[parcel.state] ?? returnStatus(receipt)}</strong>
    {parcel.trackingNumber && <p>退货运单号 {parcel.trackingNumber}</p>}
    {preview && parcel.state === 'authorized' && receipt.returnMethod === 'self_send' && <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => void submit(event)}>
      <label>退货运单号 <input value={tracking} onChange={(event) => setTracking(event.target.value)} required maxLength={128}
        disabled={busy} className="bg-white border border-gray-300 rounded px-2 py-1" /></label>
      <button type="submit" disabled={busy || !tracking.trim()} className="bg-[var(--sw-brand)] text-white font-bold rounded px-2.5 py-1 disabled:opacity-50">提交退货运单</button>
      {error && <p role="alert">运单号提交失败，请重试。</p>}
    </form>}
  </div>;
}
