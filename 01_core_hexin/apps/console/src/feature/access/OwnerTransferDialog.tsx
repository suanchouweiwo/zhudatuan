import { Button, Dialog } from '@shop/design';
import type { Dispatch, SetStateAction } from 'react';
import { appConfig } from '../../shared/config/AppConfig';
import { flowReady, formerOwnerLabel, type TransferFlow } from './OwnerTransferModel';
import type { OwnershipState } from './OwnerTransferSchema';
import { Boundary } from './OwnerTransferState';

export function TransferDialog({ flow, ownership, busy, onClose, onChange, onExecute }: Readonly<{
  flow: TransferFlow | undefined;
  ownership: OwnershipState | undefined;
  busy: boolean;
  onClose: () => void;
  onChange: Dispatch<SetStateAction<TransferFlow | undefined>>;
  onExecute: () => void;
}>) {
  const title = flow?.action === 'accept' ? '确认接任 Owner' : flow?.action === 'cancel' ? '取消 Owner 转让' : '发起 Owner 转让';
  const target = ownership?.candidates.find(({ membership }) => membership === flow?.targetMembership);
  const targetName = target?.displayName ?? ownership?.pending?.targetDisplayName ?? flow?.targetMembership ?? '';
  return <Dialog open={flow !== undefined} title={title} eyebrow="CONFIRM → EXECUTE" onClose={onClose} dismissable={!busy}>
    {flow === undefined || ownership === undefined ? <p>未取得 Owner 状态。</p> : <div className="ownertransferdialog">
      {flow.error === undefined ? null : <p className="ownertransfererror" role="alert">{flow.error}</p>}
      <TransferConfiguration flow={flow} ownership={ownership} targetName={targetName} busy={busy}
        onChange={onChange} onExecute={onExecute} />
    </div>}
  </Dialog>;
}

function TransferConfiguration({ flow, ownership, targetName, busy, onChange, onExecute }: Readonly<{
  flow: TransferFlow;
  ownership: OwnershipState;
  targetName: string;
  busy: boolean;
  onChange: Dispatch<SetStateAction<TransferFlow | undefined>>;
  onExecute: () => void;
}>) {
  const update = (change: Partial<TransferFlow>) => onChange((current) =>
    current === undefined ? current : { ...current, ...change, error: undefined });
  const label = flow.action === 'accept' ? '确认接任 Owner' : flow.action === 'cancel' ? '确认取消转让' : '发起 Owner 转让';
  return <div className="ownertransfercommand">
    {flow.action === 'create' ? <>
      <label>接任管理员<select value={flow.targetMembership}
        onChange={(event) => update({ targetMembership: event.target.value })}>
        {ownership.candidates.map((candidate) => <option key={candidate.membership} value={candidate.membership}>
          {candidate.displayName} · {candidate.roles.join('、') || '管理员'}
        </option>)}
      </select></label>
      <fieldset><legend>原 Owner 转让后的后台身份</legend>
        <label><input type="radio" name="formerOwnerMode" checked={flow.formerOwnerMode === 'retain_admin'}
          disabled={ownership.formerOwnerRoles.length === 0}
          onChange={() => update({ formerOwnerMode: 'retain_admin', formerOwnerRole: ownership.formerOwnerRoles[0]?.id ?? '' })} />保留管理员身份</label>
        <label><input type="radio" name="formerOwnerMode" checked={flow.formerOwnerMode === 'remove_admin'}
          onChange={() => update({ formerOwnerMode: 'remove_admin', formerOwnerRole: '' })} />移除后台管理员身份</label>
      </fieldset>
      {flow.formerOwnerMode === 'retain_admin' ? <label>原 Owner 后续角色
        <select value={flow.formerOwnerRole} onChange={(event) => update({ formerOwnerRole: event.target.value })}>
          {ownership.formerOwnerRoles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
        </select>
      </label> : null}
    </> : flow.action === 'cancel' ? <label>取消说明（可选）
      <textarea value={flow.reason} rows={3} maxLength={500}
        onChange={(event) => update({ reason: event.target.value })} />
    </label> : <p>接任人：{targetName}</p>}
    <Boundary title="立即执行" message={flow.action === 'accept'
      ? '确认后将在一个事务内交换唯一 Owner，并刷新双方登录状态。'
      : flow.action === 'cancel' ? '确认后立即取消当前待接任记录。'
        : `确认后立即向 ${targetName} 发起 Owner 转让，不再要求短信、二次验证或操作凭证。`} danger={flow.action !== 'accept'} />
    <p>原 Owner 后续身份：{formerOwnerLabel(flow.formerOwnerMode)}</p>
    <footer><Button tone={flow.action === 'accept' ? 'primary' : 'danger'}
      isDisabled={busy || !flowReady(flow, ownership)} onPress={onExecute}>
      {busy ? '正在执行…' : label}
    </Button></footer>
  </div>;
}

export function AcceptedDialog({ open }: Readonly<{ open: boolean }>) {
  const login = appConfig.identityEntryUrl;
  return <Dialog open={open} title="Owner 已交换" eyebrow="ATOMIC COMMIT COMPLETE"
    onClose={() => window.location.assign(login)} dismissable={false}>
    <div className="ownertransferreceipt" role="status"><strong>唯一 Owner 席位已完成交换</strong>
      <p>角色、数据范围与双方登录状态已在同一事务内更新。请重新登录。</p>
      <Button tone="primary" onPress={() => window.location.assign(login)}>重新登录 Console</Button>
    </div>
  </Dialog>;
}
