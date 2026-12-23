import type { Metadata } from 'next';
import { MemberFeedbackForm } from './MemberFeedbackForm';

export const metadata: Metadata = {
  title: '主打团使用指南',
  description: '主打团商城会员和管理员操作说明，以及试用反馈的处理进度。',
  alternates: { canonical: '/help' },
  openGraph: { title: '主打团使用指南', url: '/help' },
};

const trialFeedback = [
  ['注册提示回跳授权过期，验证码页面显示的企业名称不符', '请从首页「登录 / 注册」进入主打团会员渠道。已有账号会提示直接登录或找回密码。短信登录后已能返回商城。短信签名目前仍为「湖北嘉邦建设」，待更换。新手机号首次注册回跳待验收。'],
  ['管理员无法注册，也未收到账号', '本次试用的独立商城管理员账号已开通，已确认可登录后台。请使用对接人提供的账号。'],
  ['会员身份不明确，资料无法修改', '进入「我的会员」查看会员编号或身份码。点击「修改会员名称」，填写后保存。更换手机号请进入账号设置。'],
  ['首页部分入口点击无响应', '商品、搜索、分类、购物车、订单及会员入口可用。客服中心进入会员留言。电影票暂无在售商品。手机首页可直接进入餐卡和影音卡券专区。补差金额请在购物车核对。真实补款、生活缴费、秒杀、积分兑换和门店核销尚未开放。'],
  ['分类筛选不生效，部分搜索结果不匹配', '商品列表会继续加载后续分页。首页所选分类会带到商品列表，详情按选中的商品显示分类和规格。新搜索会重置旧筛选条件，支持全角数字。'],
  ['看到自己未提交的订单，且无法查看详情', '首页订单追踪已改为读取当前会员的订单。进入订单中心点击订单号可单独查看该单，再次点击返回列表。已处理完的售后显示「售后已完成」。'],
  ['下单验证码收不到、超时或无效', '请使用最新验证码，过期后重新获取。已实测真实短信登录、模拟下单及「账号设置」中与支付共用的手机验证。短信登录后本次下单未再次要求验证码，新会员首次下单弹窗待验收。'],
  ['页脚部分链接无法跳转', '订单查询和合并结算分别进入订单中心和购物车，其余入口分别打开对应服务、账户记录或会员咨询表单。'],
] as const;

export default function HelpPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-12">
      <article className="space-y-9 rounded-2xl border border-[var(--sw-border)] bg-white px-5 py-8 text-base leading-7 sm:px-10 sm:py-10">
        <header className="space-y-4 border-b border-[var(--sw-border)] pb-6">
          <a href="/" className="inline-block font-medium text-[var(--sw-brand)] underline underline-offset-4">返回商城</a>
          <h1 className="text-3xl leading-tight font-bold sm:text-4xl">主打团使用指南</h1>
          <p>欢迎使用主打团商城。本指南介绍会员注册、购物和订单查询，以及管理员如何进入运营后台。试用中遇到的问题和当前进度也会在这里更新。</p>
        </header>

        <section aria-labelledby="member-guide" className="space-y-3">
          <h2 id="member-guide" className="text-xl font-bold">会员怎么用</h2>
          <ol className="list-decimal space-y-3 pl-6">
            <li>
              <strong>注册与登录。</strong>从主打团商城进入登录页。已有会员账号可用注册手机号登录。新用户选择「注册会员」，按页面提示填写手机号、设置密码。如果看到「登录回跳授权已过期」，请回到商城首页重新进入注册。若再次出现，或页面显示的企业名称与主打团不符，请记录提示文字和发生时间，反馈给试用对接人。
            </li>
            <li>
              <strong>查看会员身份和资料。</strong>登录后，从首页会员卡进入「我的会员」，查看当前账号和会员资料。资料页提供编辑入口的项目，可按页面提示更新。必填资料无法填写、保存失败，或会员卡留白时，请反馈你所在的页面和提示文字。
            </li>
            <li>
              <strong>找商品与下单。</strong>可在商城顶部输入商品名称搜索，也可以进入分类页浏览。选好商品后加入购物车，在结算页核对商品、数量、收货地址和应付金额。如果结算要求验证手机号，请使用本次页面发出的最新验证码。提交后如结果不明，可先打开订单中心查看，避免重复下单。
            </li>
            <li>
              <strong>查看订单。</strong>登录后进入「订单中心」，打开对应订单查看明细和状态。若发现自己没有提交过的订单，或订单无法打开，请把订单编号反馈给试用对接人，先核对归属再进行付款或其他操作。
            </li>
          </ol>
        </section>

        <section aria-labelledby="admin-guide" className="space-y-3">
          <h2 id="admin-guide" className="text-xl font-bold">管理员怎么用</h2>
          <p>管理员通过运营方发放的邀请或已开通的管理员账号进入后台。收到邀请后，按邀请页提示完成账号开通，再通过运营后台入口登录。已有管理员账号可直接登录。进入后台后，先核对当前商城和管理身份，再使用已开通的管理功能。尚未收到邀请或账号，请联系试用对接人安排开通。</p>
        </section>

        <section aria-labelledby="order-acceptance-guide" className="space-y-3">
          <div className="-mx-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-md bg-blue-50 px-3 py-2">
            <h2 id="order-acceptance-guide" className="text-xl font-bold">验收步骤</h2>
            <p className="ml-auto text-right">更新日期 <time dateTime="2026-12-23">2026年12月23日</time></p>
          </div>
          <p><strong>已完成功能。</strong>测试订单可跳过微信支付，后台可登记测试运单，会员可在商城查物流并确认收货。收货成功后，当前列表里的订单卡片直接显示「已完成」。</p>
          <h3 className="font-semibold">如何使用</h3>
          <p>请使用一笔新的测试订单，记录订单号。会员和后台管理员全程核对同一个订单号。</p>
          <ol className="list-decimal space-y-3 pl-6">
            <li>
              <strong>会员下单。</strong>用测试会员账号登录商城，将名称以「t」开头的测试商品加入购物车，核对商品和金额后提交。遇到短信验证时，按页面提示输入本次收到的验证码。
            </li>
            <li>
              <strong>核对模拟付款。</strong>测试商品订单请查看模拟付款回执，实收为 ¥0.00。旧测试订单如仍待付款，可在「继续付款」中选择「跳过微信支付」。
            </li>
            <li>
              <strong>后台登记测试发货。</strong>管理员在「订单管理系统」按订单号打开原单，点击「确认发货」，录入以「TEST-」开头的测试运单号，再提交确认。本步骤只登记测试运单，无需实际寄件。
            </li>
            <li>
              <strong>商城查物流并确认收货。</strong>会员在「我的订单 → 待发货 / 运输中」找到原单，点击「查看物流状态」，核对测试运单号。点击「确认收货」后，当前筛选和订单卡片保留，卡片直接显示「已完成」，无需刷新。
            </li>
            <li>
              <strong>核对验收结果。</strong>后台订单应显示「已完成」。财务按同一订单号核对应收和实收。例如订单金额为 ¥340.00，应收 ¥340.00，实收 ¥0.00。
            </li>
          </ol>
          <h3 className="font-semibold">第二批 · 供应链（已上线）</h3>
          <p>使用商城管理员账号进入「供应链管理」，选择「主打团测试供应商」。当前关联 500 件测试商品，库存由管理员手动同步，模拟结算不会实际转账。</p>
          <ol className="list-decimal space-y-3 pl-6">
            <li><strong>同步库存。</strong>打开「库存同步」，按商品名称或 SKU 搜索并选中商品。填写供应商当前在库总数，点击「同步库存」，核对在库数量和最近同步时间。请填总数，不填增减量。可用库存还会扣除安全库存和有效占用。</li>
            <li><strong>查询履约。</strong>会员完成模拟付款后，测试供应商自动接单。管理员按上方步骤登记发货，再到「履约与对账」按订单号或运单号查询，核对接单、发货、签收和售后状态。</li>
            <li><strong>对账并模拟结算。</strong>会员签收且没有待处理售后时，选中订单，核对供货金额和退货扣减，点击「对账并模拟结算」。查看对账单中的供应商净额、商城净额、差额和回执。存在差异时不结算，账款未变时重复操作沿用原回执。</li>
            <li><strong>核对退货后的账单。</strong>已结算订单完成退货退款后，重新对账并模拟结算，查看本次结算变动和历史账单。例如，原供货金额为 ¥307.00，退货扣减 ¥159.00，双方净额均为 ¥148.00，差额为 ¥0.00。</li>
          </ol>
        </section>

        <section aria-labelledby="shopping-guide" className="space-y-4">
          <h2 id="shopping-guide" className="text-xl font-bold">商城服务指南</h2>
          {[
            ['about','商城简介','主打团提供企业福利商品选购、订单查询和售后服务。试用商品关联测试供应商，模拟交易不扣款。'],
            ['benefits','企业福利与服务','福利额度和适用范围由所属企业确定。可在「我的会员」查看余额，具体抵扣金额请在结算页核对。'],
            ['utilities','生活缴费','暂未接入水电燃气缴费。请通过当地缴费渠道办理，商城不会收取缴费款。'],
            ['flash-sale','秒杀特惠','目前没有开放秒杀活动。普通商品可通过首页「全部分类」选购，价格以结算页为准。'],
            ['difference','补差差额','购物车的「结算汇总与福利卡扣减」会显示需补差额。试用期间暂不支持在线支付差额。'],
            ['points','积分兑换','积分兑换暂未开放。福利卡和餐卡余额可在「我的会员」查看。'],
            ['architecture','系统 Canvas 架构','会员从商城下单，运营人员在后台处理订单，供应商按供货关系履约。可用同一订单号核对物流、售后和账务。'],
            ['supply','供应商入驻','请向运营对接人提供商品规格、供货报价、库存、发货与退货地址，确认供货和结算条款。'],
            ['distribution','分销服务商','合作范围、佣金和结算周期请向运营对接人确认。试用订单不产生实际佣金。'],
            ['welfare','福利卡','在「我的会员」查看可用余额。额度发放、充值与使用期限请联系企业福利负责人。'],
            ['meal','餐卡','在「我的会员」查看餐卡余额，适用商品和抵扣金额请核对结算页。'],
            ['vouchers','电子卡券与核销','可从首页「虚拟卡券」浏览。试用商品不会发放可实际消费的券码。'],
            ['balance','账户交易查询','在「我的订单」按订单号核对扣减和退款。查询完整账户流水可在下方留言并注明交易日期。'],
            ['invoices','开具发票','请向运营人员提供订单号和开票类型。模拟付款不产生实际开票金额。'],
            ['delivery','配送与运费','收货地址和费用请在提交订单前核对。发货后进入「我的订单」查看运单。测试运单不产生真实配送。'],
            ['returns','退换货','在手机商城打开对应订单，提交售后原因并选择商品。审核通过后按商家确认的地址寄回，保留运单，收货质检后查看售后进度。'],
            ['lost','卡券挂失与补发','请保留领取记录，通过下方留言提供订单号和异常时间，请勿公开卡密。'],
            ['stores','门店核销','试用期间暂未开放线下核销。遇到核销争议，请在下方留言注明门店、订单号和发生时间。'],
            ['privacy','隐私保护','请仅在本人账号中查看会员和订单信息。反馈问题时请遮挡收货信息、验证码、卡密及支付凭证。']
          ].map(([id, title, description]) => (
            <div key={id} id={id} className="space-y-1">
              <h3 className="font-semibold">{title}</h3>
              <p>{description}</p>
            </div>
          ))}
        </section>

        <div id="feedback"><MemberFeedbackForm /></div>

        <section aria-labelledby="trial-feedback" className="space-y-4">
          <h2 id="trial-feedback" className="text-xl font-bold">试用反馈与处理进度</h2>
          <ol className="list-decimal space-y-4 pl-6">
            {trialFeedback.map(([issue, progress]) => (
              <li key={issue} className="border-b border-[var(--sw-border)] pb-4">
                <h3 className="font-semibold">{issue}</h3>
                <p className="mt-1">{progress}</p>
              </li>
            ))}
          </ol>
          <p>反馈时请提供发生时间、页面名称和提示文字。有订单问题时可附订单编号，请勿附上密码或验证码。</p>
        </section>
      </article>
    </main>
  );
}
