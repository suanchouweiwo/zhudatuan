import { useId, useRef, useState, type FormEvent } from 'react';
import type { UserProfile } from '../types';

export function MemberProfileDetails({ user, onSaveName }: {
  user: UserProfile;
  onSaveName?: (displayName: string) => Promise<void>;
}) {
  const details = [
    user.identityCode ? ['会员身份码', user.identityCode] : ['会员编号', user.id],
    ['登录手机号', user.accountSettingsPhone ?? user.phone],
    ['手机号验证', user.phoneVerified ? '已验证' : '待验证'],
    ['所属企业', user.enterpriseName],
    ['所属部门', user.department],
  ];

  return (
    <dl aria-label="当前会员资料" className="divide-y divide-slate-100 rounded-xl border border-slate-200 px-3 text-xs">
      <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 py-2.5">
        <dt className="font-semibold text-slate-600">会员名称</dt>
        <dd className="break-words text-slate-900">
          {onSaveName ? <MemberNameEditor key={user.id} name={user.name} onSave={onSaveName} /> : user.name || '暂未显示'}
        </dd>
      </div>
      {details.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 py-2.5">
          <dt className="font-semibold text-slate-600">{label}</dt>
          <dd className="break-words text-slate-900">{value || '暂未显示'}</dd>
        </div>
      ))}
    </dl>
  );
}

function MemberNameEditor({ name, onSave }: { name: string; onSave: (value: string) => Promise<void> }) {
  const inputId = useId();
  const pending = useRef(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = draft?.trim() ?? '';
    if (!trimmed || trimmed === name || pending.current) return;
    pending.current = true;
    setSaving(true);
    setError('');
    try {
      await onSave(trimmed);
      setDraft(null);
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error && /[\u3400-\u9fff]/u.test(cause.message)
        ? cause.message : '会员名称未保存，请重试');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  if (draft === null) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span>{name || '暂未显示'}</span>
        <button type="button" className="font-semibold text-[var(--sw-brand)]" onClick={() => {
          setSaved(false);
          setDraft(name);
        }}>修改会员名称</button>
        {saved && <span role="status">已保存</span>}
      </div>
    );
  }

  return (
    <form className="space-y-2" onSubmit={submit}>
      <label htmlFor={inputId} className="sr-only">会员名称</label>
      <input id={inputId} className="w-full rounded-md border border-slate-200 px-2 py-1.5"
        value={draft} onChange={(event) => setDraft(event.target.value)} required maxLength={64} disabled={saving} />
      <div className="flex gap-3">
        <button type="submit" className="font-semibold text-[var(--sw-brand)] disabled:opacity-50"
          disabled={saving || !draft.trim() || draft.trim() === name}>{saving ? '保存中…' : '保存'}</button>
        <button type="button" disabled={saving} onClick={() => { setDraft(null); setError(''); }}>取消</button>
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </form>
  );
}
