/**
 * 主打团 (Zhudatuan) 业务原型模拟数据集
 * 严格声明：以下均为原型交互演示数据，结构与字段定义继承自 LK 核心业务规范
 */

export interface MemberRecord {
  id: string;
  memberNo: string;
  name: string;
  phone: string;
  tier: '普通会员' | '银牌店长' | '金牌团长' | '核心联创';
  inviterName: string;
  inviterPhone: string;
  nodeBranch: string;
  totalSpent: number;
  orderCount: number;
  balance: number;
  points: number;
  status: '正常' | '已冻结' | '待审核';
  joinedAt: string;
  lastActive: string;
}

export interface ProductRecord {
  id: string;
  spuCode: string;
  title: string;
  category: string;
  brand: string;
  coverImage: string;
  basePrice: number;
  marketPrice: number;
  totalStock: number;
  virtualStock: number;
  salesVolume: number;
  status: '在售' | '已下架' | '预售中' | '缺货预警';
  skus: {
    skuId: string;
    spec: string;
    price: number;
    stock: number;
    barcode: string;
  }[];
  updatedAt: string;
}

export interface OrderRecord {
  id: string;
  orderNo: string;
  createdAt: string;
  memberName: string;
  memberPhone: string;
  channel: string;
  totalAmount: number;
  payAmount: number;
  discountAmount: number;
  payMethod: '微信支付' | '支付宝' | '余额钱包' | '银行对公';
  status: '待付款' | '待发货' | '已发货' | '已完成' | '售后处理中';
  shippingAddress: string;
  expressCompany?: string;
  trackingNo?: string;
  items: {
    productName: string;
    spec: string;
    price: number;
    quantity: number;
    subtotal: number;
  }[];
  timeline: {
    time: string;
    title: string;
    description: string;
    operator: string;
  }[];
}

export interface FinanceSettlement {
  id: string;
  batchNo: string;
  period: string;
  merchantOrNode: string;
  orderCount: number;
  grossAmount: number;
  commissionFee: number;
  netSettlement: number;
  status: '已结算' | '待对账' | '存在差异' | '已冻结';
  discrepancyAmount?: number;
  auditor: string;
  updatedAt: string;
}

export const MOCK_MEMBERS: MemberRecord[] = [
  {
    id: 'mem-1001',
    memberNo: 'ZDT-M-882109',
    name: '林雅薇',
    phone: '138****9281',
    tier: '核心联创',
    inviterName: '平台直推 (总部核心)',
    inviterPhone: '186****0001',
    nodeBranch: '华东主商城 / 杭州旗舰节点',
    totalSpent: 128450.0,
    orderCount: 184,
    balance: 14250.0,
    points: 8200,
    status: '正常',
    joinedAt: '2025-03-12',
    lastActive: '10分钟前',
  },
  {
    id: 'mem-1002',
    memberNo: 'ZDT-M-882110',
    name: '陈志远',
    phone: '139****1124',
    tier: '金牌团长',
    inviterName: '林雅薇',
    inviterPhone: '138****9281',
    nodeBranch: '华东主商城 / 宁波分拨中心',
    totalSpent: 45200.0,
    orderCount: 62,
    balance: 3820.5,
    points: 4100,
    status: '正常',
    joinedAt: '2025-06-20',
    lastActive: '1小时前',
  },
  {
    id: 'mem-1003',
    memberNo: 'ZDT-M-882111',
    name: '王雪玲',
    phone: '150****6789',
    tier: '银牌店长',
    inviterName: '陈志远',
    inviterPhone: '139****1124',
    nodeBranch: '华东主商城 / 绍兴柯桥专营',
    totalSpent: 16800.0,
    orderCount: 29,
    balance: 520.0,
    points: 1250,
    status: '正常',
    joinedAt: '2025-11-04',
    lastActive: '昨天 18:30',
  },
  {
    id: 'mem-1004',
    memberNo: 'ZDT-M-882112',
    name: '张建国',
    phone: '188****3451',
    tier: '普通会员',
    inviterName: '王雪玲',
    inviterPhone: '150****6789',
    nodeBranch: '全国社区团购分销群',
    totalSpent: 1280.0,
    orderCount: 4,
    balance: 0.0,
    points: 128,
    status: '待审核',
    joinedAt: '2026-02-18',
    lastActive: '3天前',
  },
  {
    id: 'mem-1005',
    memberNo: 'ZDT-M-882113',
    name: '周丽娜',
    phone: '137****8902',
    tier: '金牌团长',
    inviterName: '林雅薇',
    inviterPhone: '138****9281',
    nodeBranch: '大湾区供应链节点',
    totalSpent: 62100.0,
    orderCount: 88,
    balance: 9140.0,
    points: 5900,
    status: '正常',
    joinedAt: '2025-08-15',
    lastActive: '5分钟前',
  },
  {
    id: 'mem-1006',
    memberNo: 'ZDT-M-882114',
    name: '赵子豪',
    phone: '185****4432',
    tier: '普通会员',
    inviterName: '周丽娜',
    inviterPhone: '137****8902',
    nodeBranch: '华东主商城 / 苏州节点',
    totalSpent: 0.0,
    orderCount: 0,
    balance: 0.0,
    points: 50,
    status: '已冻结',
    joinedAt: '2026-03-01',
    lastActive: '半个月前',
  },
];

export const MOCK_PRODUCTS: ProductRecord[] = [
  {
    id: 'prod-001',
    spuCode: 'SPU-ZDT-2026-01',
    title: '【主打严选】安吉特级高山白茶 2026春茶明前特贡礼盒装 250g',
    category: '茗茶滋补 / 绿茶',
    brand: '主打严选',
    coverImage: 'tea_box',
    basePrice: 388.0,
    marketPrice: 598.0,
    totalStock: 1420,
    virtualStock: 2000,
    salesVolume: 3580,
    status: '在售',
    skus: [
      { skuId: 'SKU-001-A', spec: '经典木盒 250g (配手提袋)', price: 388.0, stock: 920, barcode: '69720491001' },
      { skuId: 'SKU-001-B', spec: '臻品紫砂罐 500g 典藏版', price: 688.0, stock: 500, barcode: '69720491002' },
    ],
    updatedAt: '2026-04-01 14:20',
  },
  {
    id: 'prod-002',
    spuCode: 'SPU-ZDT-2026-02',
    title: '【主打农产生态】长白山头道椴树原蜜 纯天然成熟蜜 1000g*2瓶',
    category: '生鲜食品 / 滋补蜂品',
    brand: '主打农产',
    coverImage: 'honey_jar',
    basePrice: 129.0,
    marketPrice: 198.0,
    totalStock: 68,
    virtualStock: 500,
    salesVolume: 8920,
    status: '缺货预警',
    skus: [
      { skuId: 'SKU-002-A', spec: '家庭特惠装 1000g*2', price: 129.0, stock: 68, barcode: '69720491003' },
    ],
    updatedAt: '2026-03-28 09:15',
  },
  {
    id: 'prod-003',
    spuCode: 'SPU-ZDT-2026-03',
    title: '【主打家居】新疆阿克苏长绒棉 60支贡缎高密四件套 (亲肤防滑)',
    category: '家居家纺 / 床上用品',
    brand: '主打生活',
    coverImage: 'bedding_set',
    basePrice: 269.0,
    marketPrice: 429.0,
    totalStock: 520,
    virtualStock: 800,
    salesVolume: 1240,
    status: '在售',
    skus: [
      { skuId: 'SKU-003-A', spec: '云水蓝 1.8m床标准款', price: 269.0, stock: 310, barcode: '69720491004' },
      { skuId: 'SKU-003-B', spec: '燕麦灰 2.0m床加大款', price: 299.0, stock: 210, barcode: '69720491005' },
    ],
    updatedAt: '2026-03-15 17:40',
  },
  {
    id: 'prod-004',
    spuCode: 'SPU-ZDT-2026-04',
    title: '【主打智选】便携式智能负离子高速吹风机 11万转超静音',
    category: '个护家电 / 头部美发',
    brand: '主打智选',
    coverImage: 'hair_dryer',
    basePrice: 199.0,
    marketPrice: 399.0,
    totalStock: 0,
    virtualStock: 100,
    salesVolume: 610,
    status: '已下架',
    skus: [
      { skuId: 'SKU-004-A', spec: '珍珠白 (配磁吸风嘴*2)', price: 199.0, stock: 0, barcode: '69720491006' },
    ],
    updatedAt: '2026-02-10 11:00',
  },
];

export const MOCK_ORDERS: OrderRecord[] = [
  {
    id: 'ord-10001',
    orderNo: 'LK-ORD-20260404-9021',
    createdAt: '2026-04-04 10:24:18',
    memberName: '林雅薇',
    memberPhone: '138****9281',
    channel: '微信小程序主商城',
    totalAmount: 776.0,
    payAmount: 736.0,
    discountAmount: 40.0,
    payMethod: '微信支付',
    status: '待发货',
    shippingAddress: '浙江省杭州市滨江区网商路699号 阿里中心B座801室',
    items: [
      {
        productName: '【主打严选】安吉特级高山白茶 2026春茶明前特贡礼盒装 250g',
        spec: '经典木盒 250g (配手提袋)',
        price: 388.0,
        quantity: 2,
        subtotal: 776.0,
      },
    ],
    timeline: [
      { time: '2026-04-04 10:24:18', title: '订单创建', description: '买家通过微信小程序提交订单', operator: '系统' },
      { time: '2026-04-04 10:25:02', title: '支付成功', description: '微信支付流水 WXP2026040410250001 扣款成功 ￥736.00', operator: '微信支付网关' },
      { time: '2026-04-04 10:26:00', title: '自动推单分拣', description: '推单至[华东中央一号仓]等待打包出库', operator: 'LK 路由分配引擎' },
    ],
  },
  {
    id: 'ord-10002',
    orderNo: 'LK-ORD-20260404-8932',
    createdAt: '2026-04-04 09:12:40',
    memberName: '陈志远',
    memberPhone: '139****1124',
    channel: '抖音电商矩阵分发',
    totalAmount: 269.0,
    payAmount: 249.0,
    discountAmount: 20.0,
    payMethod: '支付宝',
    status: '已发货',
    shippingAddress: '浙江省宁波市鄞州区首南街道泰康中路388号',
    expressCompany: '顺丰速运',
    trackingNo: 'SF140889201992',
    items: [
      {
        productName: '【主打家居】新疆阿克苏长绒棉 60支贡缎高密四件套 (亲肤防滑)',
        spec: '云水蓝 1.8m床标准款',
        price: 269.0,
        quantity: 1,
        subtotal: 269.0,
      },
    ],
    timeline: [
      { time: '2026-04-04 09:12:40', title: '订单创建', description: '抖音渠道回传订单', operator: '抖音开放平台' },
      { time: '2026-04-04 09:13:10', title: '支付确认', description: '支付宝完成担保支付 ￥249.00', operator: '支付宝' },
      { time: '2026-04-04 11:30:15', title: '仓储打包发货', description: '顺丰运单号 SF140889201992 已揽收', operator: '华东仓配管员' },
    ],
  },
  {
    id: 'ord-10003',
    orderNo: 'LK-ORD-20260403-7721',
    createdAt: '2026-04-03 16:45:10',
    memberName: '周丽娜',
    memberPhone: '137****8902',
    channel: '线下智慧大屏自提',
    totalAmount: 129.0,
    payAmount: 129.0,
    discountAmount: 0.0,
    payMethod: '余额钱包',
    status: '已完成',
    shippingAddress: '广东省深圳市南山区粤海街道高新南一道 (自提柜A-12)',
    items: [
      {
        productName: '【主打农产生态】长白山头道椴树原蜜 纯天然成熟蜜 1000g*2瓶',
        spec: '家庭特惠装 1000g*2',
        price: 129.0,
        quantity: 1,
        subtotal: 129.0,
      },
    ],
    timeline: [
      { time: '2026-04-03 16:45:10', title: '自提码生成', description: '买家核销码 892011 生成', operator: '门店系统' },
      { time: '2026-04-03 17:10:00', title: '核销完成', description: '粤海智慧网点店长扫码核销', operator: '店员操作' },
    ],
  },
  {
    id: 'ord-10004',
    orderNo: 'LK-ORD-20260402-6102',
    createdAt: '2026-04-02 21:05:00',
    memberName: '赵子豪',
    memberPhone: '185****4432',
    channel: '快手小店直播间',
    totalAmount: 388.0,
    payAmount: 388.0,
    discountAmount: 0.0,
    payMethod: '微信支付',
    status: '售后处理中',
    shippingAddress: '江苏省苏州市工业园区星湖街328号',
    items: [
      {
        productName: '【主打严选】安吉特级高山白茶 2026春茶明前特贡礼盒装 250g',
        spec: '经典木盒 250g (配手提袋)',
        price: 388.0,
        quantity: 1,
        subtotal: 388.0,
      },
    ],
    timeline: [
      { time: '2026-04-02 21:05:00', title: '订单付款', description: '买家完成支付', operator: '系统' },
      { time: '2026-04-03 08:30:00', title: '发起仅退款申请', description: '原因：包装规格选错，申请重拍', operator: '买家' },
      { time: '2026-04-03 09:00:00', title: '售后客服介入', description: '待财务退款原路冲正', operator: '客服工号802' },
    ],
  },
];

export const MOCK_FINANCE: FinanceSettlement[] = [
  {
    id: 'fin-01',
    batchNo: 'SETTLE-202603-W4',
    period: '2026-03-24 ~ 2026-03-31',
    merchantOrNode: '华东主商城 / 宁波分拨中心',
    orderCount: 1420,
    grossAmount: 486200.0,
    commissionFee: 24310.0,
    netSettlement: 461890.0,
    status: '已结算',
    auditor: '财务审核组-张会计',
    updatedAt: '2026-04-01 11:30',
  },
  {
    id: 'fin-02',
    batchNo: 'SETTLE-202604-W1',
    period: '2026-04-01 ~ 2026-04-04',
    merchantOrNode: '大湾区供应链节点',
    orderCount: 680,
    grossAmount: 218400.0,
    commissionFee: 10920.0,
    netSettlement: 207480.0,
    status: '待对账',
    auditor: '待分配',
    updatedAt: '2026-04-04 08:00',
  },
  {
    id: 'fin-03',
    batchNo: 'SETTLE-202603-DIFF',
    period: '2026-03-15 ~ 2026-03-22',
    merchantOrNode: '抖音电商直营分店',
    orderCount: 310,
    grossAmount: 98500.0,
    commissionFee: 5910.0,
    netSettlement: 92590.0,
    status: '存在差异',
    discrepancyAmount: -1280.0,
    auditor: '财务主管-周经理',
    updatedAt: '2026-03-25 15:40',
  },
];
