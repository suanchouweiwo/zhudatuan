import { InstanceConfig } from '../types/instance';

/**
 * 主打团 (L0 核心旗舰实例)
 * 继承 LK 业务中台标准规范
 */
export const ZHUTATUAN_L0_CONFIG: InstanceConfig = {
  instanceId: 'lk-inst-zhudatuan-l0',
  tier: 'L0',
  brandName: '主打团',
  brandTagline: '分布式新零售运营旗舰',
  domains: {
    portal: 'www.zhudatuan.com',
    console: 'console.zhudatuan.com',
    accounts: 'accounts.zhudatuan.com',
  },
  themeOverride: {
    deepBlue: '#143A8F',
    accentBlue: '#1F5EFF',
  },
  scopes: [
    { id: 'scope-all', name: '全平台总管辖', code: 'PLATFORM_ALL', isDefault: true },
    { id: 'scope-east', name: '华东主商城', code: 'MALL_EAST_CHINA' },
    { id: 'scope-south', name: '大湾区供应链节点', code: 'SUPPLY_GBA' },
    { id: 'scope-community', name: '全国社区团购分销群', code: 'COMMUNITY_GLOBAL' },
  ],
  enabledModules: [
    'dashboard',
    'analytics',
    'merchant-services',
    'mall-apps',
    'products',
    'supply-chain',
    'orders',
    'distribution',
    'channels',
    'coupons',
    'finance',
    'members',
    'org-permissions',
    'qualifications',
    'customer-service',
    'engineering',
    'design-manual',
  ],
  entityName: '主打团网络科技运营有限公司',
  version: 'LK-Core v4.2.0-L0.zhudatuan',
};

/**
 * 示例演示用 L1 下级分布式实例
 * 用于证明后台界面的可继承与复用能力
 */
export const DEMO_L1_ALLIANCE_CONFIG: InstanceConfig = {
  instanceId: 'lk-inst-union-l1',
  tier: 'L1',
  brandName: '主打团·城市合伙联盟',
  brandTagline: '城市节点赋能运营中心',
  domains: {
    portal: 'partner.zhudatuan.com',
    console: 'partner-console.zhudatuan.com',
    accounts: 'accounts.zhudatuan.com',
  },
  themeOverride: {
    deepBlue: '#1E293B',
    accentBlue: '#2563EB',
  },
  scopes: [
    { id: 'scope-l1-default', name: '城市节点联合体', code: 'CITY_UNION', isDefault: true },
    { id: 'scope-l1-north', name: '京津冀运营中心', code: 'NORTH_HUB' },
  ],
  enabledModules: [
    'dashboard',
    'analytics',
    'mall-apps',
    'products',
    'orders',
    'distribution',
    'finance',
    'members',
    'customer-service',
    'design-manual',
  ],
  entityName: '主打团城市节点联合运营公司',
  version: 'LK-Core v4.2.0-L1.partner',
};

export const AVAILABLE_INSTANCES: InstanceConfig[] = [
  ZHUTATUAN_L0_CONFIG,
  DEMO_L1_ALLIANCE_CONFIG,
];
