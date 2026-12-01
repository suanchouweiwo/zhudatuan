import { useEffect, useRef, useState } from 'react';
import { loadProductionApi } from '../../services/productionApiLoader';
import type { ApiShipment, ShipmentEvent } from '../../services/productionApi.types';

const stages: ReadonlyArray<{ id: ShipmentEvent['stage']; label: string }> = [
  { id: 'shipped', label: '已发货' },
  { id: 'picked_up', label: '已揽收' },
  { id: 'in_transit', label: '运输中' },
  { id: 'out_for_delivery', label: '派送中' },
  { id: 'delivered', label: '已签收' },
];
const trackingTime = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Shanghai',
});

export function ShipmentDetails({ orderId, onReceived }: { orderId: string; onReceived: (id: string) => void }) {
  const [shipments, setShipments] = useState<ApiShipment[]>();
  const [error, setError] = useState(false);
  const onReceivedRef = useRef(onReceived);
  onReceivedRef.current = onReceived;

  useEffect(() => {
    let active = true;
    let loading = false;
    let complete = false;
    const refresh = async () => {
      if (document.visibilityState === 'hidden' || loading || complete) return;
      loading = true;
      try {
        const order = await (await loadProductionApi()).readOrder(orderId);
        if (!active) return;
        setShipments(order.shipments ?? []);
        setError(false);
        if (order.shipmentReceived) {
          complete = true;
          onReceivedRef.current(orderId);
        }
      } catch {
        if (active) setError(true);
      } finally {
        loading = false;
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 15_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [orderId]);

  return (
    <section aria-label="物流状态" className="space-y-2 border-t border-blue-100 bg-blue-50/60 px-3 py-2.5 text-[11px] text-gray-700">
      <h2 className="font-bold text-gray-900">物流状态</h2>
      {error && <p role="status">物流暂时无法更新。</p>}
      {!shipments && !error && <p role="status">正在读取物流…</p>}
      {shipments?.length === 0 && <p>暂无物流记录。</p>}
      {shipments?.map(({ id, tracking, carrier, events }) => {
        const currentIndex = stages.findIndex((stage) => stage.id === events[0]?.stage);
        const origin = events.find(({ stage, location }) => stage === 'shipped' && location)?.location;
        const destination = events.find(({ stage, location }) => stage === 'delivered' && location)?.location
          ?? events.find(({ stage, location }) => stage === 'out_for_delivery' && location)?.location;
        return (
          <div key={id} className="space-y-1">
            {carrier && <p>承运方：{carrier}</p>}
            <p>{tracking ? `运单号：${tracking}` : '运单号暂未同步。'}</p>
            {origin && destination && <p>运输路线：{origin} → {destination}</p>}
            <ol aria-label="物流进度" className="grid grid-cols-5 gap-1 pt-3">
              {stages.map(({ id: stage, label }, index) => (
                <li key={stage} aria-current={index === currentIndex ? 'step' : undefined}
                  className="relative flex flex-col items-center gap-1 text-center">
                  {index < stages.length - 1 && (
                    <span aria-hidden="true" className={`absolute left-1/2 top-1.5 h-0.5 w-full ${index < currentIndex ? 'bg-[var(--sw-brand)]' : 'bg-gray-200'}`} />
                  )}
                  <span aria-hidden="true" className={`relative h-3 w-3 rounded-full ${index <= currentIndex ? 'bg-[var(--sw-brand)]' : 'bg-gray-300'} ${index === currentIndex ? 'ring-4 ring-blue-100' : ''}`} />
                  <span className={index === currentIndex ? 'font-bold text-[var(--sw-brand-dark)]' : 'text-gray-600'}>{label}</span>
                  {index === currentIndex && <span className="font-bold text-[var(--sw-brand-dark)]">当前</span>}
                </li>
              ))}
            </ol>
            {events.length > 0 && (
              <ol aria-label="物流轨迹" className="space-y-2 border-t border-blue-100 pt-3">
                {events.map(({ id: eventId, stage, occurredAt, location, description }) => (
                  <li key={eventId ?? `${stage}:${occurredAt}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <time dateTime={occurredAt} className="tabular-nums text-gray-500">{trackingTime.format(new Date(occurredAt))}</time>
                    <span className="font-bold text-gray-900">{stages.find(({ id }) => id === stage)?.label}</span>
                    {location && <span className="font-medium text-gray-800">{location}</span>}
                    {description && <span>{description}</span>}
                  </li>
                ))}
              </ol>
            )}
          </div>
        );
      })}
    </section>
  );
}
