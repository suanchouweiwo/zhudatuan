import type { FinanceColumnKey } from './ReconciliationTable';
import { readOrderDetail } from '../order/OrderDetailQuery';
import { Button, Dialog } from '@shop/design';
import { createFetchOrderOrdersRead } from '@shop/sdk/order';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { useConsoleContext } from '../../entity/session/ConsoleContext';
import { consoleRequest } from '../../shared/api/Client';
import { appConfig } from '../../shared/config/AppConfig';
import { scopePath } from '../../shared/url/ScopePath';
import { OrderPageSchema } from '../order/OrderSchema';
import { orderNumberLabel, paymentLabel } from '../order/OrderPresentation';
import { FinanceFilters, emptyFinanceFilter } from './FinanceFilters';
import type { FinanceHeaderAction } from './FinanceHeader';

const read=createFetchOrderOrdersRead(appConfig.apiBaseUrl);
const money=(n:number)=> (n/100).toFixed(2);
const keys:FinanceColumnKey[]=['scope','expected','time','channel','differenceAmount','channelAmount','matched','ledgerAmount','state','differences'];
const labels=['订单号','业务编号','账期','渠道','币种','金额','实收','实退','状态','核对结果'];
type Line={id:string;order:string;reference:string;period:string;channel:string;currency:string;amount:number;paid:number;returned:number;status:string;difference:string;mall:string};
function values(r:Line){return [r.order,r.reference,r.period,r.channel,r.currency,money(r.amount),money(r.paid),money(r.returned),r.status,r.difference]}
function download(rows:Line[],refunds:boolean){
  const csv=[labels,...rows.map(values)].map(row=>row.map(v=>'"'+(/^[=+@-]/.test(v)?"'":'')+v.replaceAll('"','""')+'"').join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=(refunds?'退款':'支付')+'对账明细-'+new Date().toISOString().slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
export function useBooks(){
  const ctx=useConsoleContext();
  return useQuery({queryKey:['books',ctx.session.membership,ctx.session.accessVersion,ctx.scope.kind,ctx.scope.id],retry:false,refetchOnWindowFocus:false,
    enabled:ctx.session.capabilities.includes('order.orders.read'),
    queryFn:async({signal})=>{
      const payments:Line[]=[],refunds:Line[]=[];
      let cursor:string|undefined;
      do{
        const page=OrderPageSchema.parse(await read({query:{limit:50,...(cursor?{cursor}:{})}},consoleRequest(ctx.scope,signal,ctx.session.accessVersion)));
        for(let i=0;i<page.items.length;i+=5){
          const details=await Promise.all(page.items.slice(i,i+5).map(item=>readOrderDetail(ctx,item.id,signal)));
          for(const o of details){
          if(!o)throw new Error('订单详情读取失败');
          const p=o.payment_fact,s=o.simulation_receipt;
          const paid=p?.capturedMinor??0,returned=p?.refundedMinor??0;
          const imbalance=o.finance_facts?.some(j=>j.state==='posted' && j.entries.reduce((n,e)=>n+(e.side==='debit'?1:-1)*e.amountMinor,0)!==0);
          const complete=p?.refunds.filter(r=>['succeeded','refunded','completed','success'].includes(r.state)).reduce((n,r)=>n+r.amountMinor,0)??0;
          const diff=imbalance?'借贷不平':s?(s.amountMinor===o.total_minor?'模拟交易':'模拟金额不符'):
            returned>paid||complete!==returned?'退款金额不符':p?.capturedMinor!=null?(paid===o.total_minor?'金额一致':'收款金额不符'):
            o.payment_state==='unpaid'?'待付款':'待核实';
          const split=(w=0,m=0)=>[w?'福利卡 ¥'+money(w):'',m?'餐卡 ¥'+money(m):''].filter(Boolean).join(' / ');
          const line={id:o.id,order:orderNumberLabel(o),reference:s?.receiptNumber??p?.paymentId??p?.intentId??'—',period:o.created_at.slice(0,10),
            channel:s?'模拟付款':p?'支付记录':o.payment_deferred_at?'延期支付':'未收款',currency:o.currency,amount:o.total_minor,paid,returned,
            status:s?(s.pilotWelfareMinor||s.pilotMealMinor?'模拟抵扣 · '+split(s.pilotWelfareMinor,s.pilotMealMinor):s.trialMinor?'模拟支付 · 福利抵扣 ¥'+money(Number(s.trialMinor)):'模拟支付'):paymentLabel(o.payment_state),difference:diff,mall:ctx.scope.name??ctx.scope.id};
          payments.push(line);
          for(const r of p?.refunds??[]) refunds.push({...line,reference:r.id,status:r.state,amount:r.amountMinor,returned:["succeeded","refunded","completed","success"].includes(r.state)?r.amountMinor:0,currency:r.currency});
          for(const a of o.aftersales??[]) if(a.simulationRefund){const r=a.simulationRefund;refunds.push({...line,reference:r.receiptNumber,status:r.pilotWelfareMinor||r.pilotMealMinor?'原券退回 · '+split(r.pilotWelfareMinor,r.pilotMealMinor):r.trialMinor?"模拟退款 · 原券退回 ¥"+money(Number(r.trialMinor)):"模拟退款",amount:r.amountMinor,returned:0,difference:r.amountMinor<=line.amount?"模拟交易":"退款金额不符"});}
          if(!o.aftersales?.some(a=>a.simulationRefund)&&!p?.refunds.length && (returned||o.payment_state.includes('refund')||o.aftersale_state!=='none'))refunds.push({...line,status:returned?line.status:'暂无资金退款记录'});
        }
        }
        cursor=page.nextCursor;
      }while(cursor);
      return {payments,refunds};
    }});
}
export function Books({query,refunds,action,close,columns,toggle,visible}:{visible:ReadonlySet<FinanceColumnKey>;query:ReturnType<typeof useBooks>;refunds:boolean;action:FinanceHeaderAction|undefined;close:()=>void;columns:boolean;toggle:()=>void}){
  const ctx=useConsoleContext();
  const [filter,apply]=useState(emptyFinanceFilter);
  const all=query.data?.[refunds?'refunds':'payments']??[];
  const facet=(key:keyof Line)=>[...new Set(all.map(r=>String(r[key])))].map(value=>({value,label:value,count:all.filter(r=>r[key]===value).length}));
  const rows=all.filter(r=>values(r).join(' ').toLowerCase().includes(filter.q.trim().toLowerCase())&&
    (['period','channel','mall','status','difference'] as const).every(k=>!filter[k]||filter[k]===r[k]||(k==='status'&&(filter.status==='difference'?/不平|不符/.test(r.difference):filter.status==='pending-review'&&r.difference==='待核实'))));
  const mismatch=rows.filter(r=>/不符|不平|待核实/.test(r.difference));
  return <>
    <div className="financetoolbararea"><FinanceFilters value={filter} previewEnabled facets={{periods:facet('period'),channels:facet('channel'),malls:facet('mall'),statuses:facet('status'),differenceTypes:facet('difference')}} columnsOpen={columns} onApply={apply} onColumns={toggle}/></div>
    <section className="financetablewrap"><h2>{refunds?'退款与售后核对':'订单收款核对'} · {rows.length} 条</h2>
      <p>按订单创建日核对商城记录。模拟支付及模拟退款的票面金额仅列入金额栏，不计入实收、实退。{refunds?'退款行按申请列示，状态以退款记录为准。':''}</p>
      {query.isError?<p role="alert">订单账目读取失败</p>:!query.data?<p>正在读取订单或缺少订单权限</p>:
      rows.length?<table><thead><tr>{labels.map((v,i)=>visible.has(keys[i])&&<th key={v}>{v}</th>)}</tr></thead>
        <tbody>{rows.map(r=><tr key={r.id+r.reference}>{visible.has(keys[0])&&<td><Link to={scopePath(ctx.scope,'orders')+'?selected='+encodeURIComponent(r.id)+'&tab=payment'}>{r.order}</Link></td>}
          {values(r).slice(1).map((v,i)=>visible.has(keys[i+1])&&<td key={i}>{v}</td>)}</tr>)}</tbody></table>:<p>暂无匹配记录</p>}
    </section>
    <Dialog open={!!action} onClose={close} title={action==='export'?'导出对账单':'发起对账'} eyebrow="财务与对账系统">
      {query.isFetching?<p>正在核对账目…</p>:<p>当前筛选 {rows.length} 条，待核实 {mismatch.length} 条。按商城订单、支付回执、退款及借贷分录核对，不含外部渠道账单。</p>}
      {mismatch.map(r=><p key={r.id+r.reference}>{r.order} · {r.difference}</p>)}
      {query.isError&&<p role="alert">读取失败，未完成核对</p>}
      {action==='export'?<Button isDisabled={query.isFetching||query.isError||!rows.length||!ctx.session.capabilities.includes('finance.statements.export')} onPress={()=>{download(rows,refunds);close()}}>下载明细 CSV</Button>:<Button onPress={close}>完成</Button>}
    </Dialog>
  </>;
}
