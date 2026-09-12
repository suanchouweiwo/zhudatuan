import { Button } from '@shop/design';
import { ApiError } from '@shop/sdk';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { ConsoleContext } from '../../entity/session/ConsoleSession';
import { AcceptedDialog, TransferDialog } from './OwnerTransferDialog';
import { configuration, type TransferFlow } from './OwnerTransferModel';
import { acceptTransfer, cancelTransfer, createTransfer, ownershipKey, readOwnership } from './OwnerTransferQuery';
import { Boundary, OwnerState } from './OwnerTransferState';

export function OwnerTransferPanel({ context }: Readonly<{ context: ConsoleContext }>) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ownershipKey(context),
    queryFn: ({ signal }) => readOwnership(context, signal),
    staleTime: 10_000,
  });
  const [flow, setFlow] = useState<TransferFlow>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [accepted, setAccepted] = useState(false);
  const ownership = query.data;
  const isOwner = ownership?.owner?.membership === context.session.membership;
  const isTarget = ownership?.pending?.targetMembership === context.session.membership;

  const openCreate = () => {
    const candidate = ownership?.candidates[0];
    const role = ownership?.formerOwnerRoles[0];
    if (candidate === undefined) return;
    setNotice(undefined);
    setFlow({
      action: 'create', targetMembership: candidate.membership,
      formerOwnerMode: role === undefined ? 'remove_admin' : 'retain_admin',
      formerOwnerRole: role?.id ?? '', reason: '',
    });
  };
  const openPending = (action: 'accept' | 'cancel') => {
    const pending = ownership?.pending;
    if (pending === undefined || pending === null) return;
    setNotice(undefined);
    setFlow({
      action, targetMembership: pending.targetMembership, formerOwnerMode: pending.formerOwnerMode,
      formerOwnerRole: pending.formerOwnerRole ?? '', reason: '',
    });
  };

  const execute = async () => {
    if (flow === undefined || ownership === undefined) return;
    setBusy(true);
    setFlow((current) => current === undefined ? current : { ...current, error: undefined });
    try {
      if (flow.action === 'create') {
        await createTransfer(context, configuration(flow), ownership.version);
        setNotice('Owner 转让已发起，接任人现在可以直接确认。');
      } else {
        const pending = ownership.pending;
        if (pending === null) throw new Error('OWNER_TRANSFER_PENDING_MISSING');
        if (flow.action === 'accept') {
          await acceptTransfer(context, pending.id, pending.version);
          queryClient.clear();
          setAccepted(true);
        } else {
          await cancelTransfer(context, pending.id, pending.version, flow.reason);
          setNotice('Owner 转让已取消，当前 Owner 保持不变。');
        }
      }
      setFlow(undefined);
      if (flow.action !== 'accept') await queryClient.invalidateQueries({ queryKey: ['console'] });
    } catch (cause) {
      if (isConflict(cause)) {
        setFlow(undefined);
        setNotice('Owner 状态已变化，页面已刷新。');
        await query.refetch();
      } else {
        setFlow((current) => current === undefined ? current : { ...current, error: commandError(cause) });
      }
    } finally {
      setBusy(false);
    }
  };

  return <section className="ownertransferpanel" aria-labelledby="ownertransferheading">
    <header className="ownertransferheader">
      <div><p>PLATFORM OWNERSHIP</p><h2 id="ownertransferheading">平台 Owner</h2>
        <span>平台始终保持唯一 Owner；交换在同一数据库事务内完成。</span></div>
      <Button onPress={() => { void query.refetch(); }} isDisabled={query.isFetching}>刷新状态</Button>
    </header>
    {query.isPending ? <p className="ownertransferloading" role="status">正在读取 Owner 状态…</p>
      : query.isError ? <Boundary title="无法读取 Owner 状态" message={commandError(query.error)} danger />
        : ownership === undefined ? <Boundary title="响应不可用" message="未取得 Owner 状态。" danger />
          : <OwnerState ownership={ownership} context={context} isOwner={isOwner} isTarget={isTarget}
            notice={notice} onCreate={openCreate} onAccept={() => openPending('accept')} onCancel={() => openPending('cancel')} />}
    <TransferDialog flow={flow} ownership={ownership} busy={busy}
      onClose={() => { if (!busy) setFlow(undefined); }} onChange={setFlow} onExecute={() => { void execute(); }} />
    <AcceptedDialog open={accepted} />
  </section>;
}

function isConflict(cause: unknown): boolean {
  return cause instanceof ApiError && (cause.status === 409 || cause.status === 412);
}
function commandError(cause: unknown): string {
  if (cause instanceof ApiError) return `${cause.code} · 请求 ${cause.requestId}`;
  return cause instanceof Error ? cause.message : 'OWNER_TRANSFER_REQUEST_FAILED';
}
