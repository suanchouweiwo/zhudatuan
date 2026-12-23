import { createFetchIdentityPasswordVerify } from '@shop/sdk/identity';
import { createFetchOrderAftersalesApprove, createFetchOrderAftersalesReject } from '@shop/sdk/order';
import { createIdempotencyKey } from '@shop/sdk/context';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Button } from 'react-aria-components';
import { useConsoleContext } from '../../entity/session/ConsoleContext';
import { completeStepUpAndReadSession, requestStepUp, type StepUpChallenge } from '../../entity/session/StepUpCommand';
import { consoleCommand } from '../../shared/api/Client';
import { safeQueryError } from '../../shared/api/QueryState';
import { appConfig } from '../../shared/config/AppConfig';
import { PasswordVerificationSchema } from '../access/OwnerTransferSchema';
import { orderDetailKey } from './OrderDetailQuery';
import type { OrderAftersale, OrderRecord } from './OrderSchema';

const verifyPassword = createFetchIdentityPasswordVerify(appConfig.apiBaseUrl);
const approveAftersale = createFetchOrderAftersalesApprove(appConfig.apiBaseUrl);
const rejectAftersale = createFetchOrderAftersalesReject(appConfig.apiBaseUrl);

export function OrderAftersaleReview({ order, cases, onReviewed }: Readonly<{
  order: OrderRecord;
  cases: readonly OrderAftersale[];
  onReviewed: () => void;
}>) {
  const context = useConsoleContext();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState(cases[0]?.id ?? '');
  const [decision, setDecision] = useState<'approve' | 'reject'>(
    context.session.capabilities.includes('order.aftersales.approve') ? 'approve' : 'reject'
  );
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [challenge, setChallenge] = useState<StepUpChallenge>();
  const request = useRef<{ input: string; key: string } | undefined>(undefined);
  const selectedCase = cases.find(item => item.id === selected);
  const passwordMethod = context.session.governance?.level === 'administrator'
    && !context.session.governance.exactOwner && (context.scope.kind === 'mall' || context.scope.kind === 'tenant');
  const allowed = context.session.capabilities.includes(`order.aftersales.${decision}`);

  const sendCode = useMutation({ mutationFn: () => requestStepUp(context.session), onSuccess: setChallenge });
  const review = useMutation({
    mutationFn: async () => {
      if (!selectedCase || selectedCase.version === undefined || !allowed || !reason.trim()) throw new Error('AFTERSALE_REVIEW_INPUT_INVALID');
      let session = context.session;
      if (passwordMethod) {
        const receipt = await verifyPassword({ body: { password } }, consoleCommand(undefined, {
          accessVersion: session.accessVersion,
          ...(session.csrf === undefined ? {} : { csrfToken: session.csrf }),
        }));
        PasswordVerificationSchema.parse(receipt);
      } else {
        if (!challenge) throw new Error('STEPUP_REQUIRED');
        session = await completeStepUpAndReadSession(session, challenge.id, code);
      }
      const input = JSON.stringify([selected, decision, reason.trim(), selectedCase.version]);
      if (request.current?.input !== input) request.current = { input, key: createIdempotencyKey() };
      const command = decision === 'approve' ? approveAftersale : rejectAftersale;
      await command({ path: { aftersaleid: selected }, body: { reason: reason.trim() } }, consoleCommand(context.scope, {
        accessVersion: session.accessVersion,
        expectedVersion: selectedCase.version,
        idempotencyKey: request.current.key,
        ...(session.csrf === undefined ? {} : { csrfToken: session.csrf }),
      }));
    },
    onSuccess: async () => {
      setPassword('');
      setCode('');
      await queryClient.invalidateQueries({ queryKey: orderDetailKey(context, order.id).slice(0, 5) });
      onReviewed();
    },
  });
  const busy = review.isPending || sendCode.isPending;
  const error = review.error ?? sendCode.error;
  return (
    <form className="orderpreviewdialog ordershipmentform" onSubmit={event => {
      event.preventDefault();
      if (!busy) review.mutate();
    }}>
      <label>售后申请<select value={selected} onChange={event => setSelected(event.target.value)} disabled={busy}>
        {cases.map(item => <option key={item.id} value={item.id}>{item.reason}</option>)}
      </select></label>
      <label>处理方式<select value={decision} onChange={event => setDecision(event.target.value as 'approve' | 'reject')} disabled={busy}>
        {context.session.capabilities.includes('order.aftersales.approve') ? <option value="approve">审核通过</option> : null}
        {context.session.capabilities.includes('order.aftersales.reject') ? <option value="reject">驳回申请</option> : null}
      </select></label>
      <label>处理原因<input value={reason} onChange={event => setReason(event.target.value)} maxLength={1000} required disabled={busy} /></label>
      {passwordMethod ? <label>当前账号密码<input type="password" autoComplete="current-password" value={password}
        onChange={event => setPassword(event.target.value)} maxLength={128} required disabled={busy} /></label> : <>
        <Button type="button" isDisabled={busy} onPress={() => sendCode.mutate()}>发送验证码</Button>
        {challenge ? <label>短信验证码<input value={code} inputMode="numeric" autoComplete="one-time-code"
          onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} maxLength={6} required disabled={busy} /></label> : null}
      </>}
      {error ? <p role="alert">售后操作失败 · {safeQueryError(error)}</p> : null}
      <div className="orderpreviewdialogactions">
        <Button type="submit" isDisabled={busy || !allowed || !reason.trim() || (passwordMethod ? !password : !challenge || code.length !== 6)}>
          {busy ? '正在提交…' : '确认处理'}
        </Button>
      </div>
    </form>
  );
}
