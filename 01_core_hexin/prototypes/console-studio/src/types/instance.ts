/**
 * LK 核心实例配置模型 (Instance Configuration Types)
 * 用于支持多实例 (L0 / L1) 动态加载品牌标识、名称、独立域名和业务范围
 */

export type InstanceTier = 'L0' | 'L1';

export interface BusinessScope {
  id: string;
  name: string;
  code: string;
  isDefault?: boolean;
}

export interface InstanceConfig {
  /** 唯一实例识别码 */
  instanceId: string;
  /** 实例层级：L0 核心旗舰 或 L1 分布式下级实例 */
  tier: InstanceTier;
  /** 品牌名称（如：主打团） */
  brandName: string;
  /** 品牌副标 / 标识 */
  brandTagline: string;
  /** 品牌域名拓扑 */
  domains: {
    portal: string;
    console: string;
    accounts: string;
  };
  /** 品牌主题覆盖项（可选，默认继承主打团色彩） */
  themeOverride?: {
    deepBlue?: string;
    accentBlue?: string;
  };
  /** 可用业务范围 (如全平台、华东主商城、华南节点、海外自营) */
  scopes: BusinessScope[];
  /** 启用的业务模块编码 */
  enabledModules: string[];
  /** 运营商主体资质简述 */
  entityName: string;
  /** 系统运行版本 */
  version: string;
}
