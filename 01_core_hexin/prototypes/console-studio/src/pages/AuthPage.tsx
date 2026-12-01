import React, { useState } from 'react';
import { ShieldCheck, UserCheck, KeyRound, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { BrandLogo } from '../design-system/components/BrandLogo';
import { Button } from '../design-system/components/Button';
import { Input } from '../design-system/components/Input';
import { InstanceConfig } from '../types/instance';

interface AuthPageProps {
  instance: InstanceConfig;
  onLoginSuccess: (user: { name: string; role: string; email: string }) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ instance, onLoginSuccess }) => {
  const [tab, setTab] = useState<'login' | 'invite' | 'forgot'>('login');
  const [account, setAccount] = useState('lihouyi7586@gmail.com');
  const [password, setPassword] = useState('Admin@2026');
  const [inviteCode, setInviteCode] = useState('LK-ZDT-CORE-8899');
  const [errorField, setErrorField] = useState<{ field?: string; msg?: string }>({});
  const [isLoading, setIsLoading] = useState(false);
  const [selectedRole, setSelectedRole] = useState('运营总监 (核心管理)');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorField({});

    if (!account.trim()) {
      setErrorField({ field: 'account', msg: '请输入管理员账号或授权邮箱' });
      return;
    }
    if (!password.trim()) {
      setErrorField({ field: 'password', msg: '请输入登录口令' });
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      onLoginSuccess({
        name: '李后翼',
        role: selectedRole,
        email: account,
      });
    }, 600);
  };

  return (
    <div className="min-h-screen bg-[var(--console-canvas)] flex flex-col justify-center items-center p-4">
      {/* 顶部域名拓扑提示 */}
      <div className="mb-6 flex items-center gap-2 text-xs text-[var(--console-text-muted)] font-mono">
        <span className="w-2 h-2 rounded-full bg-[var(--console-success)]" />
        <span>认证中心: {instance.domains.accounts}</span>
        <span>·</span>
        <span>目标控制台: {instance.domains.console}</span>
      </div>

      <div className="w-full max-w-md bg-[var(--console-surface)] border border-[var(--console-border-strong)] rounded-[2px] shadow-lg overflow-hidden">
        {/* 顶部品牌锁定条 */}
        <div className="border-t-3 border-t-[var(--console-brand)] px-8 pt-8 pb-6 border-b border-[var(--console-border)] bg-[var(--console-canvas)] flex flex-col items-center text-center">
          <BrandLogo brandName={instance.brandName} tier={instance.tier} size="lg" />
          <p className="text-xs text-[var(--console-text-secondary)] mt-3 font-medium">{instance.brandTagline}</p>
          <div className="inline-flex items-center gap-1.5 mt-1 text-[11px] text-[var(--console-brand)] bg-[var(--console-selected)] border border-[var(--console-selected-border)] px-2 py-0.5 rounded-[2px]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>LK 业务核心标准化 L0 运营控制台认证</span>
          </div>
        </div>

        {/* 模式页签 */}
        <div className="flex border-b border-[var(--console-border)] text-xs font-medium text-[var(--console-text-muted)]">
          <button
            onClick={() => {
              setTab('login');
              setErrorField({});
            }}
            className={`flex-1 py-3 text-center cursor-pointer transition-colors relative ${
              tab === 'login'
                ? 'text-[var(--console-brand)] font-semibold bg-[var(--console-surface)]'
                : 'bg-[var(--console-canvas)] hover:text-[var(--console-text)]'
            }`}
          >
            <span>管理员凭据登录</span>
            {tab === 'login' && <div className="absolute bottom-0 inset-x-0 h-0.5 bg-[var(--console-accent)]" />}
          </button>
          <button
            onClick={() => {
              setTab('invite');
              setErrorField({});
            }}
            className={`flex-1 py-3 text-center cursor-pointer transition-colors relative ${
              tab === 'invite'
                ? 'text-[var(--console-brand)] font-semibold bg-[var(--console-surface)]'
                : 'bg-[var(--console-canvas)] hover:text-[var(--console-text)]'
            }`}
          >
            <span>特邀受邀入驻</span>
            {tab === 'invite' && <div className="absolute bottom-0 inset-x-0 h-0.5 bg-[var(--console-accent)]" />}
          </button>
          <button
            onClick={() => {
              setTab('forgot');
              setErrorField({});
            }}
            className={`flex-1 py-3 text-center cursor-pointer transition-colors relative ${
              tab === 'forgot'
                ? 'text-[var(--console-brand)] font-semibold bg-[var(--console-surface)]'
                : 'bg-[var(--console-canvas)] hover:text-[var(--console-text)]'
            }`}
          >
            <span>重置口令</span>
            {tab === 'forgot' && <div className="absolute bottom-0 inset-x-0 h-0.5 bg-[var(--console-accent)]" />}
          </button>
        </div>

        {/* 表单主体 */}
        <div className="p-8">
          {tab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <Input
                  label="管理员账号 / 企业邮箱"
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                  placeholder="name@zhudatuan.com"
                  error={errorField.field === 'account' ? errorField.msg : undefined}
                />
              </div>

              <div>
                <Input
                  type="password"
                  label="安全登录口令"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  error={errorField.field === 'password' ? errorField.msg : undefined}
                />
              </div>

              {/* 预设管理身份选择 */}
              <div className="pt-1">
                <label className="text-xs font-medium text-[var(--console-text-secondary)] block mb-1.5">
                  登入身份与权限上下文
                </label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    '运营总监 (核心管理)',
                    '华东大区负责人',
                    '财务对账主管',
                    '供应链仓管专员',
                  ].map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setSelectedRole(role)}
                      className={`px-2 py-1.5 border text-left rounded-[2px] transition-colors cursor-pointer ${
                        selectedRole === role
                          ? 'border-[var(--console-accent)] bg-[var(--console-selected)] text-[var(--console-brand)] font-semibold'
                          : 'border-[var(--console-border-strong)] bg-[var(--console-surface)] text-[var(--console-text-secondary)] hover:bg-[var(--console-canvas)]'
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  className="w-full justify-center"
                  isLoading={isLoading}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  验证凭据并进入主打团后台
                </Button>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[var(--console-text-muted)] pt-2 border-t border-[var(--console-border)]">
                <span>单点登录 (SSO) 安全链路已启用</span>
                <span className="font-mono text-[var(--console-brand)]">LK-AUTH-2026</span>
              </div>
            </form>
          )}

          {tab === 'invite' && (
            <div className="space-y-4">
              <p className="text-xs text-[var(--console-text-secondary)]">
                新商户或下级 L1 分布式节点入驻时，请输入总部颁发的特邀核验密钥：
              </p>
              <Input
                label="总部邀请授权码"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="LK-XXXX-XXXX-XXXX"
              />
              <Input label="受邀主体全称" placeholder="例如：主打团华东运营分中心" />
              <Button
                variant="primary"
                size="md"
                className="w-full justify-center"
                onClick={() => {
                  setTab('login');
                }}
              >
                校验授权并绑定管理员
              </Button>
            </div>
          )}

          {tab === 'forgot' && (
            <div className="space-y-4">
              <p className="text-xs text-[var(--console-text-secondary)]">
                安全口令重置请求将发送至您在 LK 核心节点登记的密保手机或邮箱：
              </p>
              <Input label="已登记的手机号 / 邮箱" placeholder="138****0000" />
              <div className="flex gap-2">
                <Input label="动态验证码" placeholder="6位数字" className="flex-1" />
                <div className="pt-5.5">
                  <Button variant="secondary" size="md">
                    获取验证码
                  </Button>
                </div>
              </div>
              <Button
                variant="primary"
                size="md"
                className="w-full justify-center"
                onClick={() => setTab('login')}
              >
                重置并返回登录
              </Button>
            </div>
          )}
        </div>

        {/* 底部版权与标准声明 */}
        <div className="px-8 py-3 bg-[var(--console-canvas)] border-t border-[var(--console-border)] text-center text-[11px] text-[var(--console-text-muted)]">
          <span>© 2026 {instance.entityName} · 统一运营管理架构</span>
        </div>
      </div>
    </div>
  );
};
