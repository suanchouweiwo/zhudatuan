import { Button, Dialog } from '@shop/design';
import { useState } from 'react';
import type { ConsoleScope } from '../../entity/session/ConsoleSession';
import type { CreatedMall, MallCreateDraft } from './MallCreateCommand';
import { initialMallOpeningDraft, MallCreateJourney, mallCoreDraft, type MallOpeningDraft } from './MallCreateJourney';

export type MallCreatePhase = 'form' | 'creating' | 'success';
const MALL_CODE_PATTERN = /^[A-Z][A-Z0-9_]{2,31}$/;
const MALL_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{2,47}$/;

export function MallCreateDialog({
  open,
  phase,
  enterprises,
  preferredEnterpriseId,
  available,
  error,
  result,
  onSubmit,
  onClose,
}: Readonly<{
  open: boolean;
  phase: MallCreatePhase;
  enterprises: readonly ConsoleScope[];
  preferredEnterpriseId: string | undefined;
  available: boolean;
  error: string | undefined;
  result: CreatedMall | undefined;
  onSubmit: (draft: MallCreateDraft) => void;
  onClose: () => void;
}>) {
  const [draft, setDraft] = useState(() => initialMallOpeningDraft(preferredEnterpriseId ?? enterprises[0]?.id ?? ''));
  const busy = phase === 'creating';

  const valid = draft.enterpriseId !== '' && draft.name.trim().length > 0
    && MALL_CODE_PATTERN.test(draft.code)
    && MALL_SLUG_PATTERN.test(draft.publicSlug);
  const updateDraft = (field: keyof MallOpeningDraft, value: string) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };

  return <Dialog open={open} title={dialogTitle(phase)} eyebrow="zhudatuan 主打团 · 商城管理"
    dismissable={!busy} onClose={onClose}>
    {phase === 'success' && result !== undefined
      ? <Success result={result} onClose={onClose} />
      : <MallCreateJourney draft={draft} enterprises={enterprises} available={available} busy={busy} valid={valid}
          error={error} onChange={updateDraft} onSubmit={() => onSubmit(mallCoreDraft(draft))} onClose={onClose} />}
  </Dialog>;
}

function Success({ result, onClose }: Readonly<{ result: CreatedMall; onClose: () => void }>) {
  return <section className="command">
    <p className="notice" role="status">商城已创建，商城清单正在刷新。</p>
    <dl className="commercefacts">
      <div><dt>商城名称</dt><dd>{result.name}</dd></div>
      <div><dt>商城代码</dt><dd>{result.code}</dd></div>
      <div><dt>商城 ID</dt><dd>{result.mallId}</dd></div>
      <div><dt>访问标识</dt><dd>{result.publicSlug}</dd></div>
      <div><dt>商品池</dt><dd>{result.poolId}</dd></div>
      <div><dt>发布状态</dt><dd>草稿，等待店铺装修</dd></div>
    </dl>
    <footer><Button tone="primary" onPress={onClose}>完成</Button></footer>
  </section>;
}

function dialogTitle(phase: MallCreatePhase): string {
  if (phase === 'success') return '商城创建完成';
  return '创建商城';
}
