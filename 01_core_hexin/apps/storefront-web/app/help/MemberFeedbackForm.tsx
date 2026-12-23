'use client';

import { createSecureId } from '@shop/sdk/context';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { storefrontAuthHref } from '../../src/config/storefrontAuth';
import {
  anonymousContext, canonicalCall, canonicalClient, rememberCanonicalSession, sessionContext,
} from '../../src/services/canonicalApiClient';
import { mapCanonicalSession } from '../../src/services/canonicalIdentityMapper';
import { record, text } from '../../src/services/canonicalShape';
import { ProductionApiError } from '../../src/services/productionApi.error';

type SessionState = 'checking' | 'guest' | 'member' | 'unavailable';

const fieldClass = 'block w-full rounded-lg border border-[var(--sw-border)] px-3 py-2';
const buttonClass = 'rounded-lg bg-[var(--sw-brand)] px-4 py-2 font-medium text-white disabled:opacity-50';

export function MemberFeedbackForm({ initialSubject = '' }: { initialSubject?: string } = {}) {
  const [session, setSession] = useState<SessionState>('checking');
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [subject, setSubject] = useState(initialSubject);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [receipt, setReceipt] = useState('');
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const submission = useRef<{ subject: string; message: string; key: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function readSession() {
      try {
        const response = await canonicalCall(() => canonicalClient().identity.sessionRead({}, anonymousContext()));
        if (cancelled) return;
        rememberCanonicalSession(mapCanonicalSession(response));
        setError('');
        setSession('member');
      } catch (cause) {
        if (!cancelled) setSession(signedOut(cause) ? 'guest' : 'unavailable');
      }
    }
    void readSession();
    return () => { cancelled = true; };
  }, [sessionAttempt]);

  function retrySession() {
    setSession('checking');
    setSessionAttempt((attempt) => attempt + 1);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (session !== 'member' || inFlight.current) return;
    const body = { subject: subject.trim(), message: message.trim() };
    if (!body.subject || !body.message) {
      setError('请填写反馈标题和内容。');
      return;
    }

    inFlight.current = true;
    setSending(true);
    setReceipt('');
    setError('');
    try {
      const previous = submission.current;
      const key = previous?.subject === body.subject && previous.message === body.message ? previous.key : createSecureId();
      submission.current = { ...body, key };
      const response = await canonicalCall(() => canonicalClient().support.casesCreate(
        { body }, sessionContext({ write: true, idempotencyKey: key, includeScope: false }),
      ));
      const ticket = record(response, 'support.cases.create');
      setReceipt(text(ticket.id, 'support.cases.create.id'));
      submission.current = null;
      setSubject('');
      setMessage('');
    } catch (cause) {
      if (signedOut(cause)) {
        setSession('guest');
        setError('登录已失效，请重新登录后再提交。');
      } else if (cause instanceof ProductionApiError && cause.code === 'CSRF_TOKEN_INVALID') {
        retrySession();
        setError('正在更新登录状态，内容已保留。');
      } else {
        setError('暂未收到提交回执，内容已保留，请重试。');
      }
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  }

  return (
    <section aria-labelledby="member-feedback" className="space-y-3">
      <h2 id="member-feedback" className="text-xl font-bold">会员留言</h2>
      {session === 'checking' && <p role="status">正在确认会员登录状态…</p>}
      {session === 'guest' && (
        <p>
          请先<a href={storefrontAuthHref()} target="_blank" rel="noopener noreferrer"
            className="mx-1 font-medium text-[var(--sw-brand)] underline underline-offset-4">登录商城（新窗口）</a>。
          登录后回到本页，点击「我已登录」。
          <button type="button" onClick={retrySession}
            className="ml-1 font-medium text-[var(--sw-brand)] underline underline-offset-4">我已登录</button>
        </p>
      )}
      {session === 'unavailable' && (
        <p>
          暂时无法确认会员登录状态。
          <button type="button" onClick={retrySession}
            className="ml-1 font-medium text-[var(--sw-brand)] underline underline-offset-4">重试</button>
        </p>
      )}
      {session === 'member' && (
        <form onSubmit={submit} className="space-y-4">
          <label className="block space-y-1">
            <span className="font-medium">反馈标题</span>
            <input className={fieldClass} value={subject} onChange={(event) => setSubject(event.target.value)}
              required maxLength={255} disabled={sending} />
          </label>
          <label className="block space-y-1">
            <span className="font-medium">反馈内容</span>
            <textarea className={fieldClass} value={message} onChange={(event) => setMessage(event.target.value)}
              required maxLength={4000} rows={5} disabled={sending} aria-describedby="member-feedback-hint" />
          </label>
          <p id="member-feedback-hint" className="text-sm">请描述遇到的问题和出现的页面。请勿填写密码或验证码。</p>
          <button type="submit" className={buttonClass} disabled={sending}>{sending ? '正在提交…' : '提交反馈'}</button>
        </form>
      )}
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {receipt && <p role="status" className="break-all">反馈已提交。工单编号 {receipt}</p>}
    </section>
  );
}

function signedOut(cause: unknown): boolean {
  return cause instanceof ProductionApiError
    && (cause.status === 401 || ['AUTHENTICATION_REQUIRED', 'IDENTITY_TARGET_MISMATCH', 'CSRF_TOKEN_MISSING'].includes(cause.code));
}
