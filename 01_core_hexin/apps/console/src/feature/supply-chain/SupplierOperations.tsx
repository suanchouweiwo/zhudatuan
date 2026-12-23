import { createFetchChannelSyncrunsRead, createFetchChannelSyncrunsStart } from '@shop/sdk/channel';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useConsoleContext } from '../../entity/session/ConsoleContext';
import { consoleCommand, consoleRequest } from '../../shared/api/Client';
import { appConfig } from '../../shared/config/AppConfig';

export const testSupplier = 'partner:zhudatuan:test-supplier';
const read = createFetchChannelSyncrunsRead(appConfig.apiBaseUrl);
const start = createFetchChannelSyncrunsStart(appConfig.apiBaseUrl);
type Stock = { id:string; title:string; sku:string; version:number; onhand:number; synced:string|null };
type Bill = { id:string; date:string; internal:number; supplier:number; returned:number; difference:number; delta:number; state:string };
type Leg = { id:string; number:string; status:string; accepted:string|null; tracking:string|null; fulfillment:string;
  after:string; gross:number; returned:number; eligible:boolean; statements:Bill[] };
const money = (n:number) => '¥' + (n / 100).toFixed(2);
const labels:Record<string,string> = { pending:'待接单', accepted:'已接单', processing:'处理中', completed:'已完成',
  returned:'已退货', delivered:'已签收', shipped:'已发货', none:'无', requested:'已申请', resolved:'已处理', unfulfilled:'待发货' };

export function SupplierOperations({ inventory, refresh }: { inventory:boolean; refresh:()=>void }) {
  const { scope, session } = useConsoleContext();
  const [filter,setFilter] = useState('');
  const [selected,setSelected] = useState('');
  const [quantity,setQuantity] = useState('');
  const action = inventory ? 'inventory' : 'orders';
  const query = useQuery({
    queryKey:['supplier',scope.id,session.membership,session.accessVersion,action],
    queryFn:async ({signal}) => {
      const result = await read({query:{action,supplier:testSupplier}},consoleRequest(scope,signal,session.accessVersion)) as unknown as {items:(Stock|Leg)[]};
      return result.items;
    }, retry:false, refetchOnWindowFocus:false,
  });
  const save = useMutation({
    mutationFn:async (row:Stock|Leg) => {
      const data = 'sku' in row ? {action:'stock',version:row.version,quantity:Number(quantity)} : {action:'settle'};
      return await start({body:{...data,supplier:testSupplier,key:row.id}},consoleCommand(scope,{
        accessVersion:session.accessVersion,...(session.csrf ? {csrfToken:session.csrf} : {}),
      })) as unknown as { onhand?:number; id?:string; state?:string; delta?:number };
    },
    onSuccess:async () => { setQuantity(''); await query.refetch(); if (inventory) refresh(); },
  });
  const term = filter.trim();
  const matches = (query.data ?? []).filter(row => 'sku' in row
    ? row.title.includes(term) : row.number.includes(term) || row.tracking?.includes(term));
  const rows = inventory && !matches.length
    ? (query.data ?? []).filter(row => 'sku' in row && row.sku.includes(term)) : matches;
  const item = rows.find(row=>row.id===selected) ?? rows[0];
  const canWrite = session.capabilities.includes('channel.syncruns.start') &&
    session.capabilities.includes(inventory?'inventory.imports.create':'finance.settlements.decide');
  function reset() { setQuantity(''); save.reset(); }
  return <>
    <div className="supplysearch"><span aria-hidden="true">⌕</span>
      <input aria-label="筛选供应记录" placeholder={inventory?'搜索商品名称或 SKU':'搜索订单号或运单号'} value={filter}
        disabled={save.isPending} onChange={e=>{setFilter(e.target.value);setSelected('');reset();}} />
      <button className="supplyrefresh" disabled={query.isFetching || save.isPending} onClick={()=>{reset();void query.refetch();}}>刷新记录</button>
    </div>
    {query.isError ? <p role="alert">读取失败，请刷新记录。</p> : !item ? <p>{query.isPending?'正在读取…':'没有匹配记录'}</p> :
    <div className="supplyfacts"><section>
      <h2>{inventory?'测试供应商库存':'供应商履约与对账'} · {rows.length} 条</h2>
      <div className="ordershipmentform">
        <select aria-label="选择供应记录" value={item.id} disabled={save.isPending} onChange={e=>{setSelected(e.target.value);reset();}}>
          {rows.map(row=><option key={row.id} value={row.id}>{'sku' in row?row.title:row.number}</option>)}
        </select>
      </div>
      {'sku' in item ? <dl>
        <div><dt>在库数量</dt><dd>{item.onhand} 件</dd></div>
        <div><dt>最近同步</dt><dd>{item.synced?new Date(item.synced).toLocaleString():'暂无记录'}</dd></div>
      </dl> : <>
        <dl>
          <div><dt>供应商接单</dt><dd>{item.accepted?'已自动接单':labels[item.status]??item.status}</dd></div>
          <div><dt>履约状态</dt><dd>{labels[item.fulfillment]??item.fulfillment}</dd></div>
          <div><dt>发货运单</dt><dd>{item.tracking??'未发货'}</dd></div>
          <div><dt>售后</dt><dd>{labels[item.after]??item.after}</dd></div>
          <div><dt>供货金额</dt><dd>{money(item.gross)}</dd></div>
          <div><dt>退货扣减</dt><dd>{money(item.returned)}</dd></div>
        </dl>
        <h2>对账单 · {item.statements.length} 条</h2>
        {item.statements.map(b=><article key={b.id}>
          <p>{new Date(b.date).toLocaleString()} · {b.state==='settled'?'已模拟结算':'存在差异，未结算'}</p>
          <p>{b.id}</p>
          <dl><div><dt>供应商净额</dt><dd>{money(b.supplier)}</dd></div>
          <div><dt>商城净额</dt><dd>{money(b.internal)}</dd></div>
          <div><dt>退货扣减</dt><dd>{money(b.returned)}</dd></div>
          <div><dt>差额</dt><dd>{money(b.difference)}</dd></div>
          <div><dt>本次结算变动</dt><dd>{money(b.delta)}</dd></div></dl>
        </article>)}
      </>}
    </section><aside>
      {'sku' in item ? <>
        <h2>库存同步</h2><p>输入供应商当前在库总数。可用库存会扣除安全库存和有效占用。</p>
        <div className="supplysearch"><input type="number" min="0" aria-label="供应商在库总数" value={quantity}
          disabled={save.isPending} onChange={e=>{setQuantity(e.target.value);save.reset();}} /></div>
        <button className="supplyrefresh" disabled={!canWrite||save.isPending||query.isFetching||!/^\d+$/.test(quantity)||Number(quantity)>2147483647}
          onClick={()=>save.mutate(item)}>同步库存</button>
      </> : <>
        <h2>模拟结算</h2><p>仅核对测试供应商账款，不发生实际转账。相同账单重复操作沿用原回执。</p>
        {!item.eligible && <p>等待签收和售后处理完成。</p>}
        <button className="supplyrefresh" disabled={!canWrite||!item.eligible||save.isPending||query.isFetching}
          onClick={()=>save.mutate(item)}>对账并模拟结算</button>
      </>}
      {save.isPending && <p role="status">正在处理…</p>}
      {save.isError && <p role="alert">操作未确认，请刷新记录并核对库存占用或订单状态。</p>}
      {save.data && <p role="status">{inventory?'已同步库存 '+save.data.onhand+' 件':save.data.state==='settled'?'模拟结算回执 '+save.data.id:'对账存在差异，未结算'}</p>}
    </aside></div>}
  </>;
}
