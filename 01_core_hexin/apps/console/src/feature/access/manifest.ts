import type { ConsoleModuleManifest } from '../../entity/navigation/ConsoleModuleManifest';

export const accessModule = {
  id: 'access',
  status: 'enabled',
  navigation: { placement: 'main', group: 'organization', order: 100, label: '成员管理', icon: 'members' },
  routes: [
    {
      id: 'access.index',
      path: 'settings/access',
      kind: 'redirect',
      redirectTo: '../members',
      operations: [],
      presentation: { title: '成员管理', summary: '成员、员工号和组织身份' },
    },
    {
      id: 'access.members',
      path: 'settings/members',
      kind: 'entry',
      lazy: () => import('../member/MemberRoute'),
      operations: ['member.members.read', 'access.center.read', 'access.ownership.read', 'member.invitations.read', 'identity.invitations.create', 'identity.members.reset'],
      presentation: { title: '成员管理', summary: '成员、员工号和入会状态' },
    },
    {
      id: 'access.member-import',
      path: 'imports/member/:jobId',
      kind: 'technical',
      lazy: () => import('../importing/ImportRoute'),
      operations: ['member.imports.read'],
      presentation: { title: '导入结果', summary: '导入进度、错误行和服务端报告' },
    },
  ],
} as const satisfies ConsoleModuleManifest<'access'>;
