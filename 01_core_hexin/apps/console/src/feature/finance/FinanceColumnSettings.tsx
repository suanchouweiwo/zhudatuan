import type { FinanceColumnKey } from './ReconciliationTable';

const columns: readonly Readonly<{ key: FinanceColumnKey; label: string }>[] = Object.freeze([
  { key: 'channel', label: '渠道 / 数据源' },
  { key: 'scope', label: '所属范围' },
  { key: 'expected', label: '应对账' },
  { key: 'matched', label: '已匹配' },
  { key: 'differences', label: '差异' },
  { key: 'channelAmount', label: '渠道金额' },
  { key: 'ledgerAmount', label: '账本金额' },
  { key: 'differenceAmount', label: '差额' },
  { key: 'state', label: '状态' },
  { key: 'time', label: '完成 / 更新时间' },
]);

export function FinanceColumnSettings({
  books, open,
  visible,
  onToggle,
  onClose,
}: Readonly<{
  books?:boolean; open: boolean;
  visible: ReadonlySet<FinanceColumnKey>;
  onToggle: (key: FinanceColumnKey) => void;
  onClose: () => void;
}>) {
  if (!open) return null;
  return (
    <section id="financecolumnsettings" className="financecolumnsettings" aria-label="对账列表列设置">
      <header>
        <strong>列设置</strong>
        <button type="button" onClick={onClose}>
          完成
        </button>
      </header>
      <p>选择要显示的列。</p>
      <div>
        {columns.map((column) => (
          <label key={column.key}>
            <input type="checkbox" checked={visible.has(column.key)} onChange={() => onToggle(column.key)} />
            {books?({scope:'订单号',expected:'业务编号',time:'账期',channel:'渠道',differenceAmount:'币种',channelAmount:'金额',matched:'实收',ledgerAmount:'实退',state:'状态',differences:'核对结果'})[column.key]:column.label}
          </label>
        ))}
      </div>
    </section>
  );
}
