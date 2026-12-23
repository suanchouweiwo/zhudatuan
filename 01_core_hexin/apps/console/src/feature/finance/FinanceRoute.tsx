import { Books, useBooks } from './Books';
import { FinanceAuthorityTab } from './FinanceAuthorityTabs';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useConsoleContext } from '../../entity/session/ConsoleContext';
import { safeQueryError } from '../../shared/api/QueryState';
import { formatMinor } from '../../shared/ui/Format';
import { scopePath } from '../../shared/url/ScopePath';
import { orderDetailKey, readOrderDetail } from '../order/OrderDetailQuery';
import { orderNumberLabel, paymentLabel } from '../order/OrderPresentation';
import { FinanceColumnSettings } from './FinanceColumnSettings';
import { FinanceFilters, emptyFinanceFilter } from './FinanceFilters';
import { FinanceHeader, type FinanceHeaderAction } from './FinanceHeader';
import { FinanceIcon } from './FinanceIcon';
import { FINANCE_PREFETCH_STALE_TIME_MS } from './FinancePrefetch';
import { financeKey, readFinance } from './FinanceQuery';
import { FinanceTabs } from './FinanceTabs';
import { FinancePagination, ReconciliationTable, defaultFinanceColumns, type FinanceColumnKey } from './ReconciliationTable';
import { ReconciliationDrawer } from './ReconciliationDrawer';
import { financeReconciliationKey, isFinancePreviewContext, readFinanceReconciliations } from './FinanceWorkspaceQuery';
import { FinanceTabSchema, type FinanceFilter, type FinanceTab } from './FinanceWorkspaceSchema';
import './FinanceWorkspace.css';
import './FinanceFilters.css';
import './FinanceTable.css';
import './FinanceDrawer.css';
import './FinanceReview.css';
import './FinanceResponsive.css';


const previewOnlyKeys = ['q', 'reconPeriod', 'channel', 'mall', 'status', 'difference'] as const;

export function Component() {
  const context = useConsoleContext();
  const [search, setSearch] = useSearchParams();
  const [selectedRows, setSelectedRows] = useState<ReadonlySet<string>>(new Set());
  const [visibleColumns, setVisibleColumns] = useState<ReadonlySet<FinanceColumnKey>>(defaultFinanceColumns);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [headerAction, setHeaderAction] = useState<FinanceHeaderAction>();
  const scopeKey = `${context.scope.kind}:${context.scope.id}`;
  const previousScope = useRef(scopeKey);
  const previewContext = isFinancePreviewContext(context);
  const tab = readTab(search);
  const filter = readFilter(search, previewContext);
  const limit = readLimit(search.get('limit'));
  const cursor = search.get('cursor') ?? undefined;
  const queryInput = { ...filter, limit, ...(cursor === undefined ? {} : { cursor }) };
  const query = useQuery({
    queryKey: financeReconciliationKey(context, queryInput),
    queryFn: ({ signal }) => readFinanceReconciliations(context, queryInput, signal),
    enabled: tab === 'payments',
    staleTime: FINANCE_PREFETCH_STALE_TIME_MS,
  });
  const overviewQuery = useQuery({
    queryKey: financeKey(context),
    queryFn: ({ signal }) => readFinance(context, signal),
    staleTime: FINANCE_PREFETCH_STALE_TIME_MS,
  });
  const books=useBooks();
  const [reconciled,setReconciled]=useState('');
  const page = query.data;
  const previewEnabled = previewContext && page?.preview?.source === 'local-preview';
  const overviewPreview = previewContext && overviewQuery.data?.preview?.source === 'local-preview' ? overviewQuery.data.preview : undefined;
  const watermark=overviewQuery.data?.items[0]?.watermark;
  const statusSummary = overviewPreview ?? (previewEnabled ? page?.preview : books.data ? {
    asOf:new Date(books.dataUpdatedAt).toISOString(),accountingDate:watermark?.slice(0,10)??'暂无入账',
    lastReconciledAt:reconciled,pendingDifferenceCount:books.data.payments.filter(r=>/不符|不平/.test(r.difference)).length,
    pendingReviewCount:books.data.payments.filter(r=>r.difference==='待核实').length,
  }:undefined);
  const selectedId = search.get('selected') ?? undefined;
  const selectedRow = page?.items.find((row) => row.id === selectedId);

  useEffect(() => {
    const scopeChanged = previousScope.current !== scopeKey;
    previousScope.current = scopeKey;
    const hasPreviewOnly = previewOnlyKeys.some((key) => search.has(key));
    if (!scopeChanged && (previewContext || !hasPreviewOnly)) return;
    const next = new URLSearchParams(search);
    if (scopeChanged) {
      next.delete('cursor');
      next.delete('selected');
    }
    if (!previewContext) previewOnlyKeys.forEach((key) => next.delete(key));
    setSearch(next, { replace: true });
  }, [previewContext, scopeKey, search, setSearch]);

  const updateSearch = (mutate: (next: URLSearchParams) => void, replace = false) => {
    setSearch(
      (current) => {
        const next = new URLSearchParams(current);
        mutate(next);
        return next;
      },
      { replace }
    );
  };
  const applyFilters = (value: FinanceFilter) =>
    updateSearch((next) => {
      setValue(next, 'q', value.q);
      setValue(next, 'reconPeriod', value.period);
      setValue(next, 'channel', value.channel);
      setValue(next, 'mall', value.mall);
      setValue(next, 'status', value.status);
      setValue(next, 'difference', value.difference);
      next.delete('cursor');
      next.delete('selected');
    });
  const setCursor = (value?: string) =>
    updateSearch((next) => {
      setValue(next, 'cursor', value ?? '');
      next.delete('selected');
    });
  const setLimit = (value: number) =>
    updateSearch((next) => {
      if (value === 50) next.delete('limit');
      else next.set('limit', String(value));
      next.delete('cursor');
      next.delete('selected');
    });
  const openRow = (id: string) => updateSearch((next) => next.set('selected', id));
  const closeDrawer = () => updateSearch((next) => next.delete('selected'));
  const toggleRow = (id: string) =>
    setSelectedRows((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = () =>
    setSelectedRows((current) => {
      if (page === undefined) return current;
      const next = new Set(current);
      const allSelected = page.items.every((row) => next.has(row.id));
      page.items.forEach((row) => {
        if (allSelected) next.delete(row.id);
        else next.add(row.id);
      });
      return next;
    });
  const toggleColumn = (key: FinanceColumnKey) =>
    setVisibleColumns((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <section className="financeworkspace" aria-labelledby="financeworkspacetitle">
      <span id="financeworkspacetitle" className="sr-only">
        财务与对账系统
      </span>
      <FinanceHeader
        summary={statusSummary}
        previewEnabled={previewContext}
        fetching={query.isFetching || overviewQuery.isFetching || books.isFetching}
        action={headerAction}
        onAction={action=>{if(action==='start')void books.refetch().then(r=>{if(r.isSuccess)setReconciled(new Date(r.dataUpdatedAt).toISOString())}); setHeaderAction(action)}}
        onCloseAction={() => setHeaderAction(undefined)}
        onRefresh={() => {
          void query.refetch();
          void overviewQuery.refetch();
          void books.refetch();
        }}
      />
      <FinanceTabs context={context} active={tab} />
      {tab==='rules'||tab==='audit'?<FinanceAuthorityTab context={context} tab={tab} queryInput={{limit,...(cursor?{cursor}:{})}} previewContext={previewContext} onLimit={setLimit} onCursor={setCursor}/>:null}
      {(tab==='payments'||tab==='refunds'||headerAction)&&<>
        <Books visible={visibleColumns} key={tab} query={books} refunds={tab==='refunds'} action={headerAction} close={()=>setHeaderAction(undefined)} columns={columnsOpen} toggle={()=>setColumnsOpen(!columnsOpen)}/>
        <FinanceColumnSettings books={!previewEnabled} open={columnsOpen} visible={visibleColumns} onToggle={toggleColumn} onClose={() => setColumnsOpen(false)} />
      </>}
      {tab!=='payments'?null:(
        <>
          {query.isPending ? (
            <div className="financequerystate" role="status">
              正在读取对账权威快照…
            </div>
          ) : null}
          {query.isError ? (
            <div className="financequerystate iserror" role="alert">
              <strong>对账数据读取失败</strong>
              <p>{safeQueryError(query.error)}</p>
              <button
                type="button"
                onClick={() => {
                  void query.refetch();
                }}
              >
                重试
              </button>
            </div>
          ) : null}
          {page !== undefined && page.items.length === 0 ? (
            <div className="financequerystate" role="status">
              当前服务端筛选没有对账记录。
            </div>
          ) : null}
          {page === undefined || page.items.length === 0 ? null : (
            <>
              <ReconciliationTable page={page} previewEnabled={previewEnabled} visible={visibleColumns} selected={selectedRows} onToggle={toggleRow} onToggleAll={toggleAll} onOpen={openRow} />
              <FinancePagination page={page} previewEnabled={previewEnabled} limit={limit} onLimit={setLimit} onCursor={setCursor} />
            </>
          )}
        </>
      )}
      <ReconciliationDrawer row={selectedRow} previewEnabled={previewEnabled} onClose={closeDrawer} />
    </section>
  );
}

function readTab(search: URLSearchParams): FinanceTab {
  const parsed = FinanceTabSchema.safeParse(search.get('tab') ?? 'payments');
  return parsed.success ? parsed.data : 'payments';
}
function readFilter(search: URLSearchParams, preview: boolean): FinanceFilter {
  if (!preview) return emptyFinanceFilter;
  return { q: search.get('q') ?? '', period: search.get('reconPeriod') ?? '', channel: search.get('channel') ?? '', mall: search.get('mall') ?? '', status: search.get('status') ?? '', difference: search.get('difference') ?? '' };
}
function readLimit(value: string | null): number {
  const parsed = Number(value ?? 50);
  return [20, 50].includes(parsed) ? parsed : 50;
}
function setValue(search: URLSearchParams, key: string, value: string) {
  if (value === '') search.delete(key);
  else search.set(key, value);
}
