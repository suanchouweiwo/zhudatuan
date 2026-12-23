import { Button, Dialog } from '@shop/design';
import { FinanceIcon } from './FinanceIcon';

export type FinanceHeaderAction = 'export' | 'start';

export function FinanceHeader({
  summary,
  previewEnabled,
  fetching,
  action,
  onAction,
  onCloseAction,
  onRefresh,
}: Readonly<{
  summary: FinanceStatusSummary | undefined;
  previewEnabled: boolean;
  fetching: boolean;
  action: FinanceHeaderAction | undefined;
  onAction: (action: FinanceHeaderAction) => void;
  onCloseAction: () => void;
  onRefresh: () => void;
}>) {
  const preview = summary;
  return (
    <>
      <header className="financepageheader">
        <div>
          <p>FINANCE CONTROL</p>
          <h1>财务与对账系统</h1>
          <span>核对支付、退款、渠道账单与账本记录，确保每笔账款可追溯、可复核</span>
        </div>
        <div className="financepageactions" aria-describedby="financeactionboundary">
          <button type="button"  onClick={() => onAction('export')}>
            <FinanceIcon name="download" />
            导出对账单
          </button>
          <button className="financeprimarybutton" type="button"  onClick={() => onAction('start')}>
            <FinanceIcon name="plus" />
            发起对账
          </button>
        </div>
      </header>
      <section className="financestatusrail" aria-label="财务状态摘要">
        <dl>
          <div>
            <dt>账务日</dt>
            <dd>{preview?.accountingDate ?? '服务端未提供'}</dd>
          </div>
          <div>
            <dt>最近对账</dt>
            <dd>{formatTime(preview?.lastReconciledAt)}</dd>
          </div>
          <div className="financewarningmetric">
            <dt>差异待处理</dt>
            <dd>{preview === undefined ? '—' : `${preview.pendingDifferenceCount} 项`}</dd>
          </div>
          <div>
            <dt>等待复核</dt>
            <dd>{preview === undefined ? '—' : `${preview.pendingReviewCount} 项`}</dd>
          </div>
        </dl>
        <div>
          <span>数据截止 {formatTime(preview?.asOf)}</span>
          <button type="button" onClick={onRefresh} disabled={fetching} aria-label={fetching ? '正在刷新财务数据' : '刷新财务数据'}>
            <FinanceIcon name="refresh" />
          </button>
        </div>
      </section>
      <p id="financeactionboundary" className="sr-only">
        按当前商城筛选范围核对订单与账本。
      </p>

    </>
  );
}

export interface FinanceStatusSummary {
  readonly asOf: string;
  readonly accountingDate: string;
  readonly lastReconciledAt: string;
  readonly pendingDifferenceCount: number;
  readonly pendingReviewCount: number;
}

function formatTime(value: string | undefined): string {
  if (!value) return '暂无记录';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
}
