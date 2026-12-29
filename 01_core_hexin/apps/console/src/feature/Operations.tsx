import { Button, Dialog } from '@shop/design';
import { createFetchIdentityPasswordVerify } from '@shop/sdk/identity';
import { createFetchVoucherProgramsManage, createFetchVoucherCardlibrariesCreate, createFetchVoucherReservesRequest,
  createFetchVoucherReservesDecide, createFetchVoucherBatchesIssue, createFetchVoucherBatchesRetry,
  createFetchVoucherStatusBatch, createFetchVoucherCardlibrariesAllocate } from '@shop/sdk/voucher';
import { createFetchQualificationPoliciesManage, createFetchQualificationDecisionsPreview } from '@shop/sdk/qualification';
import { createFetchNotificationTemplatesManage, createFetchNotificationAnnouncementsManage } from '@shop/sdk/notification';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useConsoleContext } from '../entity/session/ConsoleContext';
import { consoleCommand, consoleRequest } from '../shared/api/Client';
import { appConfig } from '../shared/config/AppConfig';
import { PasswordVerificationSchema } from './access/OwnerTransferSchema';
import { readVouchers } from './voucher/VoucherQuery';
import { createFetchVoucherProgramsRead } from '@shop/sdk/voucher';
import { createFetchNotificationTemplatesRead, createFetchNotificationAnnouncementsRead } from '@shop/sdk/notification';
import { createFetchQualificationCenterRead } from '@shop/sdk/qualification';
import { requestStepUp, completeStepUpAndReadSession } from '../entity/session/StepUpCommand';

const api = appConfig.apiBaseUrl;
const actions = {
  employeeCard:['员工卡片管理','voucher.programs.manage'],monthly:['企业月度对账','voucher.programs.read'], payroll:['企业开户与员工导入','voucher.programs.manage'], linkStaff:['绑定员工会员','voucher.programs.manage'], staffBook:['企业福利对账','voucher.programs.read'],
  programs:['卡券方案','voucher.programs.manage'], libraries:['卡号库','voucher.cardlibraries.create'],
  reserves:['备券申请','voucher.reserves.request'], decide:['备券审批','voucher.reserves.decide'],
  batches:['发行批次','voucher.batches.issue'], retry:['重试发行','voucher.batches.retry'],
  allocate:['卡号分配','voucher.cardlibraries.allocate'], status:['卡券状态','voucher.status.batch'],
  templates:['通知模板','notification.templates.manage'], announcements:['公告','notification.announcements.manage'],
  policy:['资格策略','qualification.policies.manage'], preview:['资格试算','qualification.decisions.preview'],
} as const;
type Mode = keyof typeof actions;
type Row = Record<string,any>;
const pick = (name:string,label:string,options:Record<string,string>,initial?:string) =>
  <label className="inlinefield">{label}<select required={name!=='reserve'} name={name} defaultValue={initial}>{Object.entries(options).map(([key,value])=><option key={key} value={key}>{value}</option>)}</select></label>;
const field = (name:string,label:string,value='',type='text',required=true) =>
  <label className="inlinefield">{label}<input type={type} name={name} defaultValue={value} required={required} min={type==='number'?1:undefined} /></label>;

export function Operations({initial,close,refresh}:{initial:Mode;close:()=>void;refresh:()=>void}) {
  const {session,scope}=useConsoleContext();
  const enterprise = scope.kind==='enterprise' && scope.id.startsWith('enterprise:pilot:mall-zhudatuan:');
  const [mode,setMode]=useState<Mode>(enterprise && initial==='programs'?'staffBook':initial);
  const modes:Mode[]=initial==='policy'?['policy','preview']:initial==='templates'||initial==='announcements'?[initial]:
    enterprise?['staffBook','monthly','linkStaff','employeeCard']:['programs','libraries','reserves','decide','batches','retry','allocate','status',...(scope.id==='mall-zhudatuan'?['payroll','linkStaff','staffBook','monthly','employeeCard'] as const:[])];
  return <Dialog open title={actions[mode][0]} eyebrow="主打团" onClose={close}>
    {modes.length>1 && <label className="inlinefield">操作<select value={mode} onChange={e=>setMode(e.target.value as Mode)}>
      {modes.filter(k=>session.capabilities.includes(actions[k][1])).map(k=><option key={k} value={k}>{actions[k][0]}</option>)}</select></label>}
    {session.capabilities.includes(actions[mode][1]) ? <Editor key={mode} mode={mode} refresh={refresh} close={close}/> : <p>当前账号无此操作权限</p>}
  </Dialog>;
}

function Editor({mode,refresh,close}:{mode:Mode;refresh:()=>void;close:()=>void}) {
  const ctx=useConsoleContext(), client=useQueryClient();
  const {scope,session}=ctx;
  const [id,select]=useState('');
  const [challenge,setChallenge]=useState('');
  const elevated=!['programs','reserves','preview','payroll','staffBook','monthly'].includes(mode);
  const usePassword=session.governance?.level==='administrator' && !session.governance.exactOwner && ((scope.kind==='mall' && scope.id==='mall-zhudatuan') || (scope.kind==='tenant' && scope.id==='tenant-zhudatuan'));
  const send=useMutation({mutationFn:()=>requestStepUp(session),onSuccess:v=>setChallenge(v.id)});
  const source=useQuery({queryKey:['operations',scope.id,session.membership,session.accessVersion,mode],retry:false,refetchOnWindowFocus:false,
    queryFn:async({signal})=>{
      const req=consoleRequest(scope,signal,session.accessVersion);
      const rows=async (fn:any)=>{
        const list:Row[]=[];let cursor;
        do {const result=await fn({query:{limit:50,...(cursor?{cursor}:{})}},req);list.push(...result.items);cursor=result.nextCursor;}while(cursor);
        return list;
      };
      const vouchers=async (view:'libraries'|'reserves'|'batches')=>{
        const list:Row[]=[];let cursor;
        do {const result=await readVouchers(ctx,view,cursor,signal);list.push(...result.items);cursor=result.nextCursor;}while(cursor);
        return list;
      };
      const records=mode==='policy'?await rows(createFetchQualificationCenterRead(api)):
        mode==='announcements'?await rows(createFetchNotificationAnnouncementsRead(api)):
        mode==='templates'?await rows(createFetchNotificationTemplatesRead(api)):
        mode==='decide'?(await vouchers('reserves')).filter(r=>r.state==='submitted' && r.requestedBy!==session.actor):
        mode==='retry'?(await vouchers('batches')).filter(r=>r.state==='failed'):
        ['programs','payroll','batches','reserves','linkStaff','staffBook','monthly','employeeCard'].includes(mode)?
          (await rows(createFetchVoucherProgramsRead(api))).filter(r=>['payroll','linkStaff','staffBook','monthly','employeeCard'].includes(mode)?r.pilot:mode!=='programs'||!r.pilot):[];
      const pools=['allocate','batches'].includes(mode)?await vouchers('libraries'):[];
      const approvals=mode==='batches'?(await vouchers('reserves')).filter(r=>r.state==='approved'):[];
      return {records,pools,approvals};
    }});
  const row=source.data?.records.find(r=>r.id===id);
  const groups=new Map<string,{label:string,staff:string[][]}>();
  if(mode==='payroll'){
    for(const plan of source.data?.records??[])for(const row of plan.pilot?.rows??[]){
      const [code,company,department,no,name]=row;
      if(row[11]==='departed')continue;
      for(const [key,label] of [[JSON.stringify([code,department]),company+' · '+department],[JSON.stringify([code,department,no]),code+' · '+department+' · '+no+' · '+name]] as const){
        const group=groups.get(key)??{label,staff:[] as string[][]};
        if(!group.staff.some(r=>r[3]===no))group.staff.push([code,company,department,no,name]);
        groups.set(key,group);
      }
    }
  }
  const [recipient,setRecipient]=useState('');
  const save=useMutation({retry:false,mutationFn:async (data:FormData)=>{
    const val=(key:string)=>String(data.get(key)??'').trim();
    const json=(key:string)=>JSON.parse(val(key)||'{}');
    const opts={accessVersion:session.accessVersion,...(session.csrf?{csrfToken:session.csrf}:{})};
    let active=session;
    if(elevated && usePassword) PasswordVerificationSchema.parse(await createFetchIdentityPasswordVerify(api)({body:{password:String(data.get('password'))}},consoleCommand(undefined,opts)));
    else if(elevated) active=await completeStepUpAndReadSession(session,challenge,val('code'));
    const req=consoleCommand(scope,{...opts,...(active.csrf?{csrfToken:active.csrf}:{}),...(row?.version!=null && ['programs','announcements'].includes(mode)?{expectedVersion:Number(row.version)}:{})});
    const name=val('name'),count=Number(val('count')),reason=val('reason'),cardpool=val('pool');
    const key=id||crypto.randomUUID();
    switch(mode){
      case 'payroll':{
        const file=data.get('staff') as File;
        const lines=recipient?[]:(await file.text()).trim().split(/\r?\n/);
        if(!recipient && lines.shift()!=='企业编码,企业名称,部门,工号,姓名')throw Error('请按提示使用 UTF-8 CSV 表头');
        const roster=recipient?(groups.get(recipient)?.staff??[]):lines.map(line=>line.split(',').map(cell=>cell.trim()));
        if(!roster.length||roster.some(r=>r.length!==5||r.some(c=>!c)))throw Error('员工信息不完整');
        return createFetchVoucherProgramsManage(api)({path:{programid:key},body:{action:'importEmployees',name,valueMinor:Math.round(Number(val('amount'))*100),validityDays:Number(val('days')),status:'active',approvalRequired:true,reason:val('kind'),evidence:roster}},req);
      }
      case 'employeeCard':{
        const staff=row?.pilot?.rows.find((r:any[])=>r[12]===val('serial'));
        if(!staff)throw Error('请先选择员工卡');
        return createFetchVoucherProgramsManage(api)({path:{programid:id},body:{action:'employeeCard',scope:staff[0],name:staff[3],member:staff[12],status:val('operation'),reason}},req);
      }
      case 'linkStaff':return createFetchVoucherProgramsManage(api)({path:{programid:id},body:{action:'bindEmployee',scope:val('company'),name:val('employee'),member:val('member')}},req);
      case 'programs':return createFetchVoucherProgramsManage(api)({path:{programid:key},body:{name,valueMinor:Math.round(Number(val('amount'))*100),validityDays:Number(val('days')),status:val('status'),approvalRequired:val('approval')==='yes'}},req);
      case 'libraries':return createFetchVoucherCardlibrariesCreate(api)({body:{prefix:val('prefix'),mode:'generated'}},req);
      case 'allocate':return createFetchVoucherCardlibrariesAllocate(api)({path:{libraryid:cardpool},body:{scope:val('target'),count}},req);
      case 'reserves':return createFetchVoucherReservesRequest(api)({body:{program:id,count,reason}},req);
      case 'decide':return createFetchVoucherReservesDecide(api)({path:{reserveid:id},body:{decision:val('decision'),reason}},req);
      case 'batches':return createFetchVoucherBatchesIssue(api)({body:{program:id,count,cardpool,...(val('reserve')?{reserve:val('reserve')}:{})}},req);
      case 'retry':return createFetchVoucherBatchesRetry(api)({path:{batchid:id},body:{reason}},req);
      case 'status':return createFetchVoucherStatusBatch(api)({body:{ids:val('ids').split(/[,，\s]+/),reason,action:val('action'),...(val('expires')?{expiresAt:new Date(val('expires')).toISOString()}:{})}},req);
      case 'policy':return createFetchQualificationPoliciesManage(api)({path:{policyid:key},body:{name,rule:json('rule')}},req);
      case 'preview':return createFetchQualificationDecisionsPreview(api)({body:{member:val('member'),resource:val('resource')}},req);
      case 'templates':return createFetchNotificationTemplatesManage(api)({path:{templateid:key},body:{channel:val('channel'),eventType:val('event'),version:Number(val('version')),variables:json('variables'),providerTemplate:val('provider')||null,subject:name,body:val('body'),status:val('status')}},req);
      case 'announcements':return createFetchNotificationAnnouncementsManage(api)({path:{announcementid:key},body:{title:name,body:val('body'),audience:json('audience'),startsAt:new Date(val('start')).toISOString(),endsAt:val('end')?new Date(val('end')).toISOString():null,state:val('state')}},req);
    }
  },onSuccess:async()=>{await client.invalidateQueries({predicate:q=>q.queryKey.some(k=>typeof k==='string'&&/^(voucher|qualification|notification)\./.test(k))});await source.refetch();refresh();}});
  const editable=['programs','policy','announcements','templates'].includes(mode);
  const options=(records:Row[])=>Object.fromEntries(records.map(r=>[r.id,(r.name||r.code_prefix||r.title||r.subject||r.event_type||r.id)+' · '+(r.detail||r.status||r.state||r.id)]));
  if(source.isPending)return <p>读取中…</p>;
  if(!source.data)return <p role="alert">无法加载操作数据，请重新打开</p>;
  if(save.isSuccess)return <div className="featurestack"><p role="status">{mode==='preview'?'资格试算结果':mode==='libraries'?'卡号库已创建，列表已刷新':'已提交，列表已刷新'}</p>
    {mode==='preview'?<pre>{JSON.stringify(save.data,null,2)}</pre>:<p>{String((save.data as Row)?.id??'')} {String((save.data as Row)?.state??(save.data as Row)?.status??'')}</p>}<Button onPress={close}>完成</Button></div>;
  if(mode==='staffBook'||mode==='monthly')return <div className="featurestack">
    <label className="inlinefield">方案<select value={id} onChange={e=>select(e.target.value)}><option value="">请选择</option>{source.data.records.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
    {row?.pilot&&(mode==='monthly'?<MonthlyBook key={id} portfolio={row.pilot}/>:<StaffBook portfolio={row.pilot}/>)}
    <Button onPress={close}>完成</Button></div>;
  const date=(s:string)=>{const d=new Date(s||Date.now());return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)};
  return <form className="featurestack" onSubmit={e=>{e.preventDefault();save.mutate(new FormData(e.currentTarget))}}>
    {(editable||['reserves','decide','batches','retry','linkStaff','employeeCard'].includes(mode))&&<label className="inlinefield">记录<select required={!editable} value={id} onChange={e=>{select(e.target.value);save.reset()}}>
      <option value="">{editable?'新建':source.data.records.length?'请选择':mode==='decide'?'暂无其他人提交的待审批申请':mode==='retry'?'暂无失败批次':'暂无可选记录'}</option>{Object.entries(options(source.data.records.filter(r=>!['reserves','batches'].includes(mode)||r.status==='active'))).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>}
    <div className="featurestack" key={id}>
      {mode==='payroll'&&<>
        <p>仅供测试。上传 UTF-8 CSV，第一行为 企业编码,企业名称,部门,工号,姓名。首次导入建立企业和部门，重复使用相同编码与工号可为同一名册配置另一种卡。发行须双人审批。</p>
        {field('name','方案名称')}{pick('kind','卡种',{welfare:'福利卡',meal:'餐卡'})}
        {field('amount','每人额度（元）','','number')}{field('days','有效天数','90','number')}
        <label className="inlinefield">员工名册<select value={recipient} onChange={e=>setRecipient(e.target.value)}><option value="">上传 CSV</option>{[...groups].map(([key,g])=><option key={key} value={key}>{g.label} · {g.staff.length} 人</option>)}</select></label>
        {!recipient&&<label className="inlinefield">员工名册<input type="file" name="staff" accept=".csv" required/></label>}
      </>}
      {mode==='employeeCard'&&<>
       <label className="inlinefield">员工卡<select name="serial" required key={id}><option value="">请选择</option>{row?.pilot?.rows.map((r:any[])=><option key={r[12]} value={r[12]}>{r[0]} · {r[2]} · {r[3]} · {r[4]} · {({normal:'正常',frozen:'冻结',lost:'挂失',expired:'过期',departed:'离职冻结'} as Record<string,string>)[r[11]]} · {r[12]?.slice(-8)}</option>)}</select></label>
       {pick('operation','办理事项',{freeze:'冻结',thaw:'解冻',lost:'挂失',replace:'补发电子卡号',expire:'测试到期',depart:'离职冻结全部卡',reinstate:'复职并按原状态恢复'})}
       {field('reason','办理原因')}
       <p>补发更换测试电子卡号并保留余额；离职会冻结该员工全部测试卡，余额不回收。复职保留原有冻结、挂失和过期状态，原状态不明的卡仍冻结。测试到期立即生效。</p>
      </>}
      {mode==='linkStaff'&&<>{field('company','企业编码')}{field('employee','工号')}{field('member','商城会员编号')}</>}
      {row?.pilot&&<StaffBook portfolio={row.pilot}/>}
      {editable&&field('name','名称',row?.name??row?.title??row?.subject)}
      {mode==='programs'&&<>
        <label className="inlinefield">面值（元）<input required name="amount" type="number" min="0.01" step="0.01" defaultValue={row?Number(row.value_minor)/100:''}/></label>
        {field('days','有效天数',row?.default_valid_days??'30','number')}
        {pick('status','状态',{draft:'草稿',active:'启用',paused:'暂停',retired:'退役'},row?.status)}
        {pick('approval','发行审批',{yes:'需要审批',no:'无需审批'},row?.approval_required===false?'no':'yes')}
      </>}
      {mode==='libraries'&&field('prefix','卡号前缀')}
      {mode==='allocate'&&field('target','下级范围编号')}
      {['allocate','batches'].includes(mode)&&pick('pool','卡号库',options(source.data.pools))}
      {mode==='batches'&&pick('reserve','备券申请',{'':'无需审批的方案可留空',...options(source.data.approvals.filter(r=>r.programId===id))})}
      {['reserves','batches','allocate'].includes(mode)&&field('count','数量',String(row?.pilot?.count??1),'number')}
      {mode==='decide'&&pick('decision','审批意见',{approved:'通过',rejected:'驳回'})}
      {mode==='status'&&<>{field('ids','卡券编号（逗号分隔）')}{pick('action','操作类型',{activate:'启用',disable:'停用',extend:'延期',void:'作废'})}{field('expires','延期至','','datetime-local',false)}</>}
      {['reserves','decide','retry','status'].includes(mode)&&field('reason','原因')}
      {mode==='policy'&&<label>资格规则 JSON<textarea required name="rule" defaultValue={JSON.stringify(row?.rule??{})}/></label>}
      {mode==='preview'&&<>{field('member','会员编号')}{field('resource','资源编号')}</>}
      {mode==='templates'&&<>{field('event','事件类型',row?.event_type)}{field('version','版本',row?.version??'1','number')}
        {pick('channel','渠道',{inapp:'站内',sms:'短信',email:'邮件',wechat:'微信'},row?.channel)}
        {field('variables','变量 JSON',JSON.stringify(row?.variable_schema??{}))}{field('provider','服务商模板',row?.provider_template,'text',false)}
        {pick('status','状态',{draft:'草稿',active:'启用',retired:'退役'},row?.status)}</>}
      {mode==='announcements'&&<><label className="inlinefield">受众 JSON<input name="audience" required placeholder='{"kind":"members","members":["会员编号"]}' defaultValue={row?JSON.stringify(row.audience):''}/></label>{field('start','开始',date(row?.starts_at),'datetime-local')}{field('end','结束',row?.ends_at?date(row.ends_at):'','datetime-local',false)}{pick('state','状态',{draft:'草稿',published:'发布',retired:'退役'},row?.state)}</>}
      {['announcements','templates'].includes(mode)&&<label>正文<textarea name="body" required defaultValue={row?.body??''}/></label>}
    </div>
    {elevated&&(usePassword?<label className="inlinefield">当前管理员登录密码<input type="password" autoComplete="current-password" required name="password" /></label>:<><Button onPress={()=>send.mutate()}>获取验证码</Button>{field('code','验证码')}{send.isError&&<p>验证码发送失败</p>}</>)}
    {save.isError&&<p role="alert">{save.error instanceof SyntaxError?'请检查 JSON 格式':(({CREDENTIAL_INVALID:'当前管理员登录密码验证失败，请重新输入当前账号的登录密码。',NOTIFICATION_AUDIENCE_INVALID:'请指定会员受众，或用 {"kind":"all"} 表示全体。',VOUCHER_DECISION_CONFLICT_OR_SEPARATION:'本人提交的申请需另一人审批，或该申请已处理。',VOUCHER_APPROVED_RESERVE_REQUIRED:'请选择该方案已审批且与发行数量一致的申请。',CARD_LIBRARY_ALLOCATION_SCOPE_INVALID:'请填写当前范围下属的组织编号。',NOTIFICATION_TEMPLATE_IMMUTABLE_OR_TRANSITION_INVALID:'现有模板只能变更状态。修改内容请新建下一版本。'} as Record<string,string>)[(save.error as any).code]??String((save.error as any).code??save.error.message).slice(0,130))}</p>}
    <button className="financeprimarybutton" type="submit" disabled={save.isPending}>{mode==='preview'?'试算':mode==='policy'?'发布策略':'提交'}</button>
  </form>;
}

function StaffBook({portfolio:p}:{portfolio:Row}){
  const money=(n:number)=>(n/100).toFixed(2);
  const companies=new Map<string,number[]>();
  const rows=p.rows.map((r:any[])=>{
    const amounts=r.slice(6,11).map(Number);
    const sums=companies.get(r[1])??[0,0,0,0,0,0];
    sums[0]++;amounts.forEach((n,i)=>sums[i+1]+=n);companies.set(r[1],sums);
    return [...r.slice(0,5),r[5]?'已绑定':'待绑定',...amounts.map(money)];
  });
  const download=()=>{
    const quote=(v:unknown)=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
    const csv=['企业编码,企业名称,部门,工号,姓名,会员,预算,发放,抵扣,退回,余额',...rows.map((r:unknown[])=>r.map(quote).join(','))].join('\r\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));a.download=p.kind+'-员工对账.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  return <div className="featurestack">
    <p>{p.kind==='meal'?'餐卡':'福利卡'} · {p.companies} 家企业 · {p.departments} 个部门 · {p.count} 人 · 已发 {p.issued} 张 · 已绑定到账 {p.bound} 张</p>
    <p>预算 ¥{money(p.budget)} · 发放 ¥{money(p.grant)} · 抵扣 ¥{money(p.spent)} · 退回 ¥{money(p.returned)} · 余额 ¥{money(p.balance)} · 差额 ¥{money(p.difference)}</p>
    {[...companies].map(([name,a])=><p key={name}>{name} · {a[0]} 人 · 预算 ¥{money(a[1])} · 发放 ¥{money(a[2])} · 抵扣 ¥{money(a[3])} · 退回 ¥{money(a[4])} · 余额 ¥{money(a[5])}</p>)}
    <button type="button" onClick={download}>导出员工明细 CSV</button>
  </div>
}

function MonthlyBook({portfolio:p}:{portfolio:Row}){
  const [month,setMonth]=useState(()=>new Date(Date.now()+8*3600000).toISOString().slice(0,7));
  const [company,setCompany]=useState('');
  const companies=new Map<string,string>();
  const totals=[0,0,0,0,0,0];
  const money=(n:number)=>(n/100).toFixed(2);
  const state:Record<string,string>={normal:'正常',lost:'挂失',frozen:'冻结',expired:'过期',departed:'离职冻结'};
  const rows=p.rows.flatMap((r:any[])=>{
    companies.set(r[0],r[1]);if(company&&company!==r[0])return [];
    const a=[0,0,0,0,0,0];
    for(const [date,op,value] of r[13]??[]){
      if(date>month)continue;
      a[4]+=Number(value);
      if(date<month)a[0]+=Number(value);
      else if(op==='grant')a[1]+=Number(value);
      else if(op==='spend')a[2]-=Number(value);
      else if(op==='return')a[3]+=Number(value);
    }
    const latest=new Date(Date.now()+8*3600000).toISOString().slice(0,7);
    if(month===latest)a[4]=Number(r[10]);
    a[5]=a[0]+a[1]-a[2]+a[3]-a[4];
    a.forEach((n,i)=>totals[i]+=n);
    return [[month,...r.slice(0,5),...a.map(money),state[r[11]],r[12]?.slice(-8),r[14]]];
  });
  const download=()=>{
    const quote=(v:unknown)=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
    const csv=['月份,企业编码,企业名称,部门,工号,姓名,期初,发放,抵扣,退回,期末,差额,当前状态,当前电子卡尾号,变更次数',...rows.map((r:unknown[])=>r.map(quote).join(','))].join('\r\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));a.download=month+'-'+company+'-'+p.kind+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  return <div className="featurestack">
   <label className="inlinefield">月份<input type="month" name="period" value={month} onChange={e=>setMonth(e.target.value)}/></label>
   <label className="inlinefield">企业<select name="org" value={company} onChange={e=>setCompany(e.target.value)}><option value="">全部企业</option>{[...companies].map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label>
   <p>{month} · {p.kind==='meal'?'餐卡':'福利卡'} · {rows.length} 人 · 期初 ¥{money(totals[0])} · 发放 ¥{money(totals[1])} · 抵扣 ¥{money(totals[2])} · 退回 ¥{money(totals[3])} · 期末 ¥{money(totals[4])} · 差额 ¥{money(totals[5])}</p>
   <p>按北京时间统计，期末含冻结与过期留存金额。本月截至查询时。</p>
   <button type="button" disabled={!month} onClick={download}>导出月度明细 CSV</button>
  </div>
}
