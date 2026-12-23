import React from 'react';
import { useMall, type LaptopPage } from '../../context/MallContext';
import { MemberFeedbackForm } from '../../../app/help/MemberFeedbackForm';

export const ServiceNavigation = React.createContext((topic: string) => {
  window.location.assign('/?service=' + encodeURIComponent(topic));
});

const topics: Record<string,[string,string,string?,string?]> = {
  about: ['商城简介','主打团为企业员工提供福利选品、合并结算、配送跟踪及售后服务。试用商品由测试供应商提供，模拟支付不扣款。','浏览全部商品','all'],
  benefits: ['企业福利解决方案','企业确定额度、发放范围和适用商品。可在此提交人数、预算和配送需求。','查看福利商品','福利卡专区'],
  architecture: ['系统 Canvas 架构图','会员选品 → 购物车 → 订单中心 → 供应商履约 → 配送签收 → 退换与对账','查询订单','orders'],
  supply: ['供应商入驻标准','请填写企业名称、商品规格、供货报价、可供库存、配送区域及退换条件，提交运营人员对接。'],
  distribution: ['分销服务商政策','请提交服务区域、合作模式与服务商编号。佣金及结算周期按双方协议确定，模拟订单不计佣金。'],
  welfare: ['福利卡充值与规则','额度由所属企业发放，充值或期限问题可提交咨询。实际抵扣以结算页为准。','选购福利商品','福利卡专区'],
  meal: ['餐卡使用规则与补差','餐卡专区展示支持餐卡的食品及餐饮服务。购物车可核对抵扣与差额，当前不支持真实补款。','进入餐卡专区','餐卡专区'],
  vouchers: ['电子卡券与核销指南','在订单中核对卡券购买记录。试用期不发放真实券码，不支持线下核销。','选购卡券','cat_virtual'],
  balance: ['账户交易日志查询','查看当前会员的福利卡和餐卡收支记录。','核对订单','orders'],
  invoices: ['发票开具（企业/个人）','请注明订单号、开票类型与抬头，提交开票咨询。模拟交易无法开票。','查找订单','orders'],
  delivery: ['配送时效与运费说明','结算时核对地址与运费。发货后可按订单查看物流和运单。测试运单不产生真实配送。','查看物流','orders'],
  returns: ['退换货流程与申请','在订单中选择商品并填写售后原因，按审核结果寄回并保留运单。','选择售后订单','orders'],
  lost: ['虚拟卡券挂失与补发','请提交订单号、领取时间与异常情况，由运营人员核实。请勿填写卡密。','查看购买记录','orders'],
  stores: ['线下门店核销维权','暂无开放核销的门店。核销争议请提交门店、订单号与发生时间。','查看订单','orders'],
  privacy: ['隐私保护与合规承诺','会员资料用于身份验证、交易履约和售后。请勿在留言中提交验证码或卡密。可在账号设置管理本人信息或提交隐私请求。','管理账号','account-security'],
  feedback: ['客服中心','提交问题后请保留反馈编号。'],
  utilities: ['生活缴费','水电燃气缴费尚未接入。可提交所在城市和缴费项目需求，请勿提供户号。'],
  points: ['积分兑换','当前未开放积分兑换。可查询现有福利余额或提交兑换需求。','查看会员账户','member'],
  'flash-sale': ['秒杀特惠','当前没有进行中的秒杀活动。','查看在售商品','all'],
};

export function ShopService({ topic, select, browse }: {
  topic: string; select: (tab: LaptopPage) => void; browse: (id:string) => void;
}) {
  const { sessionStatus, user, accountLogs } = useMall();
  const [title, detail, action, target] = topics[topic] ?? topics.feedback;
  const member = sessionStatus === 'authenticated';
  const ledger = ['welfare','meal','balance'].includes(topic);
  const entries = accountLogs.filter(row => topic === 'balance' || row.accountType === topic);
  return <section className="mx-auto my-6 max-w-3xl space-y-4 rounded-lg border border-gray-200 bg-white p-6 text-sm">
    <h1 className="text-xl font-bold">{title}</h1>
    <p>{detail}</p>
    {ledger && (member ? <>
      <p>福利卡 ¥{user.welfareBalance.toFixed(2)} · 餐卡 ¥{user.mealBalance.toFixed(2)}</p>
      {entries.length ? entries.map(row => <p key={row.id}>{row.time} · {row.accountType === 'meal' ? '餐卡' : '福利卡'} · {row.title} {row.amount.toFixed(2)} 元 · 余额 {row.balanceAfter.toFixed(2)} 元 {row.orderNo}</p>) : <p>当前没有可显示的交易记录</p>}
    </> : <button onClick={() => select('member')}>登录查看余额和流水</button>)}
    {target && <button className="rounded-lg bg-[var(--sw-brand)] px-4 py-2 text-white" onClick={() =>
      ['orders','member','account-security'].includes(target) ? select(target as LaptopPage) : browse(target)}>{action}</button>}
    {topic === 'vouchers' && <button className="ml-4" onClick={() => select('orders')}>我的卡券订单</button>}
    <MemberFeedbackForm initialSubject={title} />
  </section>;
}
