import type { FrontendProduct } from '../../adapters/frontendData';

export function inCollection(p: FrontendProduct, name: string) {
  switch (name) {
    case '福利卡专区': return p.allowedAccounts.includes('welfare');
    case '餐卡专区': return p.allowMealCard && ['cat_food','cat_life'].includes(p.categoryId);
    case '影音卡券': return ['cat_virtual','cat_movie'].includes(p.categoryId);
    case 'coffee':
    case '星巴克/咖啡': return /咖啡|星巴克|瑞幸/.test(p.title);
    case '米面粮油': return p.categoryId === 'cat_food';
    case '数码办公': return p.categoryId === 'cat_digital';
    case '附近门店': return p.itemType === 'nearby_store';
    case '中秋关怀': return p.allowedAccounts.includes('welfare') && (p.categoryId === 'cat_food' || /中秋|月饼/.test(p.title));
    case '金秋主打团': return ['cat_food','cat_appliance'].includes(p.categoryId);
    case '大武汉礼品': return /武汉|江城|热干面/.test(p.title);
    case '双喜临门':
    case '全员礼品':
    case '员工礼遇': return p.allowedAccounts.includes('welfare') && /礼|卡券|礼包/.test(p.title);
    case 'all':
    case 'cat_all': return true;
    default: return p.categoryId === name;
  }
}

const normalize = (s: string) => s.normalize('NFKC').toLowerCase().trim();
export function matchesQuery(p: FrontendProduct, query: string) {
  if (!query.trim()) return true;
  const text = normalize([p.skuId, p.title, p.subtitle, p.brand, p.categoryName, ...p.tags].join(' '));
  const groups: Record<string,string> = {
    餐卡:'餐卡专区', 福利卡:'福利卡专区', 卡券:'影音卡券', 虚拟卡券:'cat_virtual',
    办公设备:'cat_digital', 家电:'cat_appliance', 咖啡:'coffee', 粮油:'cat_food',
  };
  return normalize(query).split(/\s+/).every(term => text.includes(term) || inCollection(p, groups[term] ?? term));
}
