import { Badge, MasterDetail, Surface, WorkspaceHero } from '@shop/design';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useConsoleContext } from '../../entity/session/ConsoleContext';
import {
  normalizeConsoleCopy,
  scopeDisplayName,
  scopeIdentifierLabel,
  scopeKindLabel,
} from '../../entity/session/ScopePresentation';
import { accessKey, readAccess } from '../access/AccessQuery';
import {
  formatDateTime,
  partitionAssignedRoles,
  profileStatusOf,
  scopeTrailOf,
} from './ProfileModel';
import './profile.css';
import './profile-access.css';
import './profile-responsive.css';

export function Component() {
  const context = useConsoleContext();
  const canReadAssignments = true;
  const accessQuery = useQuery({
    queryKey: accessKey(context),
    queryFn: ({ signal }) => readAccess(context, undefined, signal),
    enabled: canReadAssignments,
  });
  const membership = accessQuery.data?.items.find(({ id }) => id === context.session.membership);
  const roles = partitionAssignedRoles(membership?.roles ?? [], context.scope.kind, accessQuery.data?.roles ?? []);
  const profileStatus = profileStatusOf(context.profile.status);
  const scopeTrail = scopeTrailOf(context);
  const assignmentState = roleAssignmentState(canReadAssignments, accessQuery.isPending, accessQuery.isError, membership !== undefined);
  const phone = phoneLabel(context.session.security?.phoneMasked, context.profile.mobile_bound);
  const businessIdentity = assignmentState.ready
    ? roles.business.map(({ label }) => label).join(' + ') || '未分配业务身份'
    : assignmentState.label;
  const governanceIdentity = assignmentState.ready
    ? roles.governance.map(({ label }) => label).join(' + ')
    : '';

  const profileMaster = <div className="profilestack">
    {context.profileState === 'unavailable' ? (
      <Surface className="profiledegradednotice" depth="low" padding="compact" role="status">
        <strong>个人资料暂不可用</strong>
        <span>工作空间和业务功能仍可继续使用，请稍后刷新重试。</span>
      </Surface>
    ) : null}
    <Surface className="profilepanel profilebasicpanel" depth="low" padding="spacious" role="region" aria-labelledby="profilebasictitle">
      <SectionHeading eyebrow="ACCOUNT" title="基本资料" description="账户归属个人，与工作身份分开管理。" id="profilebasictitle" />
      <div className="profileidentity">
        <span className="profileavatar" aria-hidden="true">{avatarLetter(context.profile.display_name)}</span>
        <h3>{normalizeConsoleCopy(context.profile.display_name)}</h3>
        <Badge tone={profileStatus.tone}>{profileStatus.label}</Badge>
      </div>
      <dl className="profilefacts">
        <Fact label="员工号" value={context.profile.employee_no ?? '未设置'} />
        <Fact label="脱敏手机号" value={phone} />
        <Fact label="加入时间" value={formatDateTime(context.profile.joined_at)} />
        <Fact label="本地密码" value={credentialLabel(context.session.security?.hasLocalCredential)} />
        <Fact label="认证强度" value={`AAL${context.session.assurance.level}`} />
        <Fact label="会话同步" value={formatDateTime(context.session.syncedAt)} />
      </dl>
    </Surface>

    <Surface className="profilepanel profileworkspacepanel" depth="low" padding="spacious" role="region" aria-labelledby="profileworkspacetitle">
      <SectionHeading eyebrow="WORKSPACE" title="当前工作空间" description="切换后，菜单与数据按授权范围重新计算。" id="profileworkspacetitle" />
      <div className="profilecurrentscope">
        <span aria-hidden="true">{scopeAvatar(context.scope.kind)}</span>
        <div><strong>{scopeDisplayName(context.scope)}</strong><small>{scopeKindLabel(context.scope.kind)} · 可切换 {context.scopes.length} 个范围</small></div>
      </div>
      <dl className="profileworkspacefacts">
        <Fact label="当前范围" value={`${scopeKindLabel(context.scope.kind)} · ${scopeDisplayName(context.scope)}`} />
        <Fact label="组织路径" value={scopeTrail.map(({ name }) => name).join(' → ') || '未返回'} />
        <Fact label="路径层数" value={`${scopeTrail.length} 层`} />
      </dl>
    </Surface>
  </div>;

  const profileDetail = <Surface className="profilepanel profileauthoritypanel" depth="low" padding="spacious" role="region" aria-labelledby="profileauthoritytitle">
    <SectionHeading eyebrow="IDENTITY & SCOPE" title="我的身份与工作范围" description="展示当前组织身份和数据范围。" id="profileauthoritytitle" />

    <div className="profileidentitysummary">
      <div className="profilegovernancecard">
        <span>治理级别</span>
        <RoleList roles={roles.governance} empty={assignmentState.ready ? '未分配治理级别' : assignmentState.description} />
        <small>用于表达组织治理关系。</small>
      </div>
      <div className="profilebusinesscard">
        <span>自定义业务身份</span>
        <RoleList roles={roles.business} empty={assignmentState.ready ? '暂未分配自定义业务身份' : assignmentState.description} />
        <small>身份名称只用于组织分工。</small>
      </div>
    </div>

    <div className="profileeffectivescope">
      <p>当前生效范围</p>
      <ol aria-label="当前组织路径">
        {scopeTrail.map((node, index) => <li key={node.key}>
          <span>{node.kind}</span><strong>{node.name}</strong>
          {index === scopeTrail.length - 1 ? null : <i aria-hidden="true">→</i>}
        </li>)}
      </ol>
      <small>业务数据限定在当前工作范围内。</small>
    </div>

    <div className="profilegrants">
      <h3>工作范围</h3>
      {membership === undefined ? <EmptyCopy>{assignmentState.description}</EmptyCopy> : membership.scopes.length === 0
        ? <EmptyCopy>当前身份没有单独返回工作范围。</EmptyCopy>
        : <ul>{membership.scopes.map((grant) => <li key={grant.id}>
          <Badge tone={grant.effect === 'allow' ? 'info' : 'danger'}>{grant.effect === 'allow' ? '允许' : '禁止'}</Badge>
          <span>{scopeKindLabel(grant.kind)} · {scopeIdentifierLabel(grant.kind, grant.scope)}</span>
          <small>{grant.expires === null ? '持续生效' : `至 ${formatDateTime(grant.expires)}`}</small>
        </li>)}</ul>}
    </div>

    <div className="profileformula">
      <div><span>当前工作身份</span><strong>{normalizeConsoleCopy(context.profile.display_name)} · {businessIdentity} · {scopeDisplayName(context.scope)}</strong></div>
      <p>组织身份用于协作，数据仍按 {context.scopes.length} 个可切换范围隔离。</p>
    </div>
  </Surface>;

  return (
    <section className="profileworkspace" aria-label="个人信息工作台">
      <WorkspaceHero className="profilepagehero" eyebrow="PERSONAL CENTER · ACCOUNT & ACCESS" title="个人信息"
        description="管理账户资料，并了解当前组织身份与工作范围。"
        meta={governanceIdentity === '' ? undefined : (
          <div className="profileprimaryidentity" role="status" aria-label={`当前治理身份：${governanceIdentity}`}>
            <span>当前治理身份</span>
            <strong>{governanceIdentity}</strong>
          </div>
        )} />

      <Surface className="profileinfobanner" depth="flat" padding="default" radius="large">
        <span className="profileinfoicon" aria-hidden="true">i</span>
        <div><strong>身份名称由组织自由定义</strong><p>身份用于表达分工，不再生成额外的页面或操作门禁。</p></div>
      </Surface>

      <MasterDetail className="profilemasterdetail" master={profileMaster} detail={profileDetail}
        masterLabel="基本资料与当前工作空间" detailLabel="身份与工作范围" />
    </section>
  );
}

function SectionHeading({ description, eyebrow, id, title, trailing }: Readonly<{
  description: string;
  eyebrow: string;
  id: string;
  title: string;
  trailing?: ReactNode;
}>) {
  return <div className="profilesectionheading"><div><p>{eyebrow}</p><h2 id={id}>{title}</h2><span>{description}</span></div>{trailing}</div>;
}

function Fact({ label, value }: Readonly<{ label: string; value: string }>) {
  return <div className="profilefact"><dt>{label}</dt><dd>{value}</dd></div>;
}

function RoleList({ empty, roles }: Readonly<{
  empty: string;
  roles: readonly Readonly<{ id: string; label: string }>[];
}>) {
  return roles.length === 0 ? <EmptyCopy>{empty}</EmptyCopy> : <div className="profilechips">
    {roles.map((role) => <Badge key={role.id} tone="info">{role.label}</Badge>)}
  </div>;
}

function EmptyCopy({ children }: Readonly<{ children: ReactNode }>) {
  return <p className="profileempty">{children}</p>;
}

function roleAssignmentState(canRead: boolean, pending: boolean, failed: boolean, found: boolean) {
  if (!canRead) return { ready: false, label: '未授权读取', description: '当前会话未授权读取身份分配。', tone: 'neutral' as const };
  if (pending) return { ready: false, label: '正在读取', description: '正在读取当前身份分配。', tone: 'neutral' as const };
  if (failed) return { ready: false, label: '读取失败', description: '身份分配暂时无法读取，请稍后重试。', tone: 'warning' as const };
  if (!found) return { ready: false, label: '未找到', description: '当前会员未出现在此范围的身份列表中。', tone: 'warning' as const };
  return { ready: true, label: '已同步', description: '来自成员与组织目录。', tone: 'success' as const };
}

function phoneLabel(masked: string | null | undefined, bound: boolean | undefined): string {
  if (masked !== null && masked !== undefined) return masked;
  if (bound === true) return '已绑定，号码未返回';
  if (bound === false) return '未绑定';
  return '未返回';
}

function credentialLabel(hasLocalCredential: boolean | undefined): string {
  if (hasLocalCredential === true) return '已设置';
  if (hasLocalCredential === false) return '未设置';
  return '未返回';
}

function scopeAvatar(kind: string): string {
  const labels: Readonly<Record<string, string>> = { platform: '平', distributor: '分', tenant: '商', enterprise: '集', mall: '城' };
  return labels[kind] ?? '域';
}

function avatarLetter(displayName: string): string {
  return displayName.match(/[A-Za-z]/)?.[0]?.toUpperCase() ?? (displayName.trim().slice(0, 1) || '主');
}
