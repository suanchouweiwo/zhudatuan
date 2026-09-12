import { Button } from '@shop/design';
import type { ConsoleContext } from '../../entity/session/ConsoleSession';
import { formerOwnerLabel } from './OwnerTransferModel';
import type { OwnershipState } from './OwnerTransferSchema';

export function OwnerState({ ownership, context, isOwner, isTarget, notice, onCreate, onAccept, onCancel }: Readonly<{
  ownership: OwnershipState;
  context: ConsoleContext;
  isOwner: boolean;
  isTarget: boolean;
  notice?: string | undefined;
  onCreate: () => void;
  onAccept: () => void;
  onCancel: () => void;
}>) {
  void context;
  if (ownership.state === 'bootstrap_pending' || ownership.owner === null) {
    return <Boundary title="首任 Owner 尚未建立" message="请先完成平台 Owner 初始化。" danger />;
  }
  const pending = ownership.pending;
  const pendingActive = pending?.state === 'pending_acceptance';
  return <div className="ownertransferbody">
    {notice === undefined ? null : <p className="ownertransfernotice" role="status">{notice}</p>}
    <div className="ownertransfergrid">
      <article className="ownercard ownercardcurrent"><span>当前唯一 Owner</span><strong>{ownership.owner.displayName}</strong>
        <small>{ownership.owner.membership}</small><dl><div><dt>Ownership Version</dt><dd>{ownership.version}</dd></div>
          <div><dt>当前会话</dt><dd>{isOwner ? 'Owner 本人' : '非 Owner'}</dd></div></dl></article>
      <article className="ownercard"><span>转让状态</span><strong>{pending === null ? '未发起转让' : '等待接任人确认'}</strong>
        {pending === null ? <p>Owner 席位稳定。</p>
          : <p>接任人：{pending.targetDisplayName}<br />旧 Owner：{formerOwnerLabel(pending.formerOwnerMode)}</p>}</article>
    </div>
    {pending === null && isOwner ? <div className="ownertransferactions"><Button tone="danger"
      onPress={onCreate} isDisabled={ownership.candidates.length === 0}>发起 Owner 转让</Button></div> : null}
    {pendingActive && isTarget ? <div className="ownertransferactions"><Button tone="primary"
      onPress={onAccept}>确认接任 Owner</Button></div> : null}
    {pendingActive && isOwner ? <div className="ownertransferactions"><Button tone="danger"
      onPress={onCancel}>取消待确认转让</Button></div> : null}
    {pending === null && isOwner && ownership.candidates.length === 0
      ? <Boundary title="没有可选接任人" message="当前租户内没有其他有效后台成员。" /> : null}
  </div>;
}

export function Boundary({ title, message, danger = false }: Readonly<{ title: string; message: string; danger?: boolean }>) {
  return <section className={`ownertransferboundary${danger ? ' ownertransferboundarydanger' : ''}`} role={danger ? 'alert' : 'note'}>
    <strong>{title}</strong><p>{message}</p>
  </section>;
}
