# LK 项目全貌与推进记录

更新日期：2026 年 10 月 4 日。供 Ethan 和后续接手会话理解项目背景、找到已有成果和继续工作。本文是项目事实与历史索引，不新增规则、测试要求或发布门禁。

## 最新本机位置与继承决定（2026-10-04）

第六步已一次通过现有 Runner 1.7 的 GitHub Hosted 精确发布 auth-web、console、identity-api、storefront、web-api 至 L0，五目标 current 均为 Source `15772cdc397b074e704187baa86cb66ef032016a`，previous 保留；Control 为 `82baa3a5961e5f74b774cf6363b14b63d0669539`。[运行 37208995382](https://github.com/suanchouweiwo/zhudatuan/actions/runs/37208995382)返回成功，cache=built、exactScope=true，派发到返回约 151 秒，testsMs/typecheckMs=0，没有测试或扫描。

四个公开站入口 HTTP 200，根域跳 www、标题全为主打团，公开 console/identity runtime 同正式 Source，Console 构建 clean。商城、identity-api、web-api 进程 active，SERVICE_VERSION 和各自 current/node-runtime 的 manifest/identity 路径对应；商城主 Host 为 www.zhudatuan.com。中央两 runtime 链接随 Console/auth-web 的 current 切换，目标环境与回滚已接通；共享 manifest、其它目标环境及数据库、Secret、账号、Owner、端口未改。前五步的旧 SHA、dirty 预览与未推送结论属于下方当时记录，不代表当前线上版本。本轮只发布五目标，完整真实登录交易、本机独立全栈、小程序、其它业务和 AutoNode 策略仍无全部完成结论。

Ethan 再次明确：所有可继承核心，包括标准、服务、依赖、前端，归桌面 `L-kernel`；桌面 `L0 主打团` 继承它。完整开发工作区、共用 Git 历史和 Windows 独立运行时均归桌面核心：历史实体目录为 `.git`，运行时为 `04_tools/runtime/windows`。当前源码仍为 `codex/lk-login-core`，HEAD `c6ae9fab574e47807b7e06a8f8c8a789f5664af6`，保留未提交修改和修复后的依赖连接；Google Studio 后台位于 `01_core_hexin/prototypes/console-studio`。

原 `C:/dev/zdt-next` 移入 `.codex-temp/legacy-worktrees/zdt-next`，保留 `codex/L-kernel`、HEAD `6b74c668cae56f09e9792da76006fd94362eb15c` 及本地修改；原发布工作树移入 `.codex-temp/delivery-control`，保留 detached HEAD `e62ad5f5182799caf456561e7309ed44dc9b615c`。原 `C:/dev/lk-login-core` 连接保存在 `.codex-temp/dev-migration/old-path-links/lk-login-core`。这些保留工作树共用桌面核心的 Git 历史，未整分支覆盖或合并。`C:/dev` 中的其他项目保持原位置；上一轮目录迁移当时没有重复构建、运行测试或部署生产。

主打团 L0 已建立独立实例目录，Console、登录前端、商城与已接入服务的配置、构建通过 `LK_INSTANCE_ROOT` 读取实例 `sfl-node-registry.declaration.json`。前端环境沿实例环境目录；根 `node-manifest.json` 保留给未切换消费者，Console、登录前端与商城已不再读取。实际服务运行环境、服务器 runtime 与完整登录链路仍待后续接通；位置和职责见 `CORE-INSTANCE.md`。下文旧本机路径只描述此前快照，不覆盖本段。

第一步配置整理已在 L0 目录抽出 `sfl-node-registry.declaration.json`：沿用现有格式，只保留主打团节点及其品牌、域名、组织、登录目标与资源绑定声明，不复制旧 L1。所有声明字段保留原值；4 份服务公开环境样例已归实例目录，确认过时的来源域名与商城 host 映射改为主打团，历史 FUFU 分发兼容键保留但样例不启用该目标。现有节点生成器新增可选 `--instance-root` 输入并已生成一份声明投影。第一步当时未构建应用、运行测试或发布，正式后台等消费者尚未切读新实例源；未修改数据库、账号、Owner、实际服务环境或资源。

第二步已将 Console 本机启动与正式构建统一接入独立实例声明，正式构建成功输出到 `L0 主打团/dist/console`，其 `console-build.json` 仅含主打团 L0。API、登录入口与作用域由该节点 binding 生成；后台外壳品牌文字、页面标题及正式 HTML 元信息、应用名称从同份声明读取，M 图形和实现仍留核心。L0 只保留配置、入口与产物。第二步当时第三步等后续接入口尚未完成，没有部署、线上更新或完整登录链路成功的结论。

第三步已完成登录前端与后端的配置、构建接入：复用核心身份投影函数、现有节点生成入口和服务 builder/workspace resolver，从独立 L0 声明投影身份域、组织、targets 与服务节点注册表，默认不指定实例时仍沿原来源。生成器额外输出 `dist/config/identity-node-projection.json`；auth-web、identity-api 与 web-api 目标构建成功，产物位于 L0 的 `dist/auth-web` 与 `dist/services/<target>`，没有运行完整 Commerce 全量构建。登录前端正式 API/回跳沿实例域名，开发仅适配账号入口 `127.0.0.1:3002`，现有回跳检查逻辑保留；最终 auth 配置只含主打团 L0，HTML 与应用名称使用主打团。

新增 L0 登录与服务薄入口及 `env/identity-api.env.example`，没有复制实现或创建人工静态 `identity-runtime.json`。当前没有完整独立身份服务实际环境文件；旧 legacy 通用环境缺少对象存储和完整节点参数，未移用为可运行环境。本轮没有启动真实身份服务或登录开发入口，没有修改数据库、账号或 Owner，没有执行测试、部署或更新线上。第三步的实际运行、完整账号登录和服务器 runtime 绑定仍待后续接线。

第四步商城已接同份声明投影的消费 API、会员身份入口、Host/应用映射、页面元信息和 WebManifest；默认状态、顶栏、设备切换、平板与页脚平台品牌使用共享 M 与实例文字，会员企业切换保持独立。L0 新增 `启动商城.cmd`（3000）、`构建商城.cmd`、`生成小程序参数.cmd`。vinext 在核心固定 dist 临时构建，再由原 production runtime builder 打包归入 L0 的 `dist/storefront-web`；本轮 Console 目标构建一次并成功，商城构建、运行包打包与实例归档也成功。商城 server 产物含 L0 manifest、无旧 L1 manifest，client 使用 L0 的 API 与 accounts 配置，server 保留标准 www 入口；这些是本地产物观察，不是已启动或上线结论。

新增 `env/storefront.env.example` 后公开样例共六份。商城样例只记录既有运行时的 production、membership、127.0.0.1 与 3000；内嵌兼容公开 API 的商城 slug 和 Supabase 实际资源仍未提供。身份注册表、Host 与应用的 `NEXT_PUBLIC` 映射从实例编译，原 SFL runtime 覆盖能力仍保留，不据公开样例宣称完整运行环境已安装。

小程序现有三字段参数已实际生成至 `dist/config/miniapp-environment.json`：`https://api.zhudatuan.com`、`mall-zhudatuan`、`0.0.0`。当前独立微信客户端只有 9 个骨架文件，无 app.json、页面、微信项目配置、可用 AppID、编译上传入口，参数生成不是完整小程序构建或上线。后台创建向导以任务返回的 `task.result.access_entries` 为准，仅说明系统分配短 hN 入口编号；后端 `AutoNodeControlClient` 固定 hbbtzn 的策略尚未参数化，现声明没有策略字段，本步未修改策略或另建 Schema。第四步当时第六步部署未完成；正式五目标发布见本段最新回执。

第五步已在现有 Runner 的构建与输入物化中接入可选 `LK_INSTANCE_ROOT`，L0 的 `整理发布输入.cmd` 复用既有节点生成器，已生成 console/identity runtime、公开输入快照和五目标 `dist/release-preview`，本机装配已一次成功完成，共含五目标与 7 项配置。装配仅复用已构建的 console、auth-web、storefront、identity-api、web-api，未重复构建、打包、上传或部署；小程序和其余未构建服务缺项保留。默认声明投影继续是声明证据，runtime 的源码、build_id、build_count、摘要与实际 Console dirty 构建一致，作用域为 platform，完整四目标身份投影保留，不表示服务器安装。

本步确认 `.codex-temp/delivery-control` 的 HEAD `e62ad5f5182799caf456561e7309ed44dc9b615c` 与当前远程默认 `zdt-next` 一致，实际为 Runner 1.7，文件名保留 1.6；控制工作树已编辑但未提交或推送。核心 HEAD 仍为 `c6ae9fab574e47807b7e06a8f8c8a789f5664af6` 且 dirty。实例声明与公开 `.env.local` 已快照至核心 `02_platform_pingtai/config/release-inputs/zhudatuan-l0`，需随未来业务 Source SHA 进入原构建及缓存，不用桌面绝对路径发布。数据库、Secret 与端口未填写或改动，仍沿目标机配置。第六步需把本地代码、公开配置投入既有发布流程并安装现有 runtime 落点；旧 candidate/legacy recovery 不属于本步普通路线。

控制树既有 dispatcher 已接通可选 `ZDT_INSTANCE_PATH` 到原 workflow 的 `instance_path`，传入仓库相对目录 `02_platform_pingtai/config/release-inputs/zhudatuan-l0`；原执行与 Hosted fallback 共用同一派发，不传值时保留原行为。快照环境仅含 4 个公开键，未被 Git 忽略。当前尚无包含本步代码和快照的正式 Source SHA，远程控制面尚未合入，目标机 runtime 尚未安装，本机 dirty 预览不是线上版本。

**当前主线是 LK → zhudatuan 继承 LK → 形成 Ethan 的 L0。项目名称是 LK，zhudatuan 是继承 LK 而生出的 L0 实例。** 当前 L0 标准网站为 www.zhudatuan.com，对外名称为主打团。fufu.wang 及前期相关尝试已经结束，只作为历史解释，不属于当前项目，也不列入待恢复事项。旧材料里的 hbbtzn、H6 和其他节点安排同样只作为演进背景；本次没有把它们重新列为现行任务。

本次整理得到的主要结论：项目已经积累了既有商城的多个业务板块、SFL 节点模型、部分 LK 共用规则、Arch 接线和发布系统。现在最容易导致误判的地方，是这些成果分布在不同分支、不同机器和不同年代的文档中。**2026 年 10 月 4 日 07:31 左右，正式域名已切到新 L0，五个 HTTPS 入口均返回 200。** “继承 LK”的产品定位明确，但不能由此推导每个旧业务板块都已完成内核化。此前域名未切换的观察保留在历史快照中。

## 开源学习与 UI 升级同步推进（2026-10-04）

Ethan 在查看 Medusa、ERPNext、Vendure、ABP 与 Keycloak 的官方界面后，提出将学习步骤与主打团 UI 升级一同推进。本次先产出可切换的界面方向预览，没有替换生产页面。预览保留已有 M 图形、主打团名称及蓝色品牌，提供“清爽工作台”和“紧凑运营台”两种布局；每种布局包含生意看板、会员列表和登录入口。全部交易数字与会员名单明确标注为示例，不是实时经营数据。

Ethan 随后明确纠正推进顺序：已有整套 VI 标准，升级时应先把整体标准一次完整整理，避免只改一两个组件后失去统一性。新的顺序为：核对旧标准与实际引用；完整形成下一版品牌、设计变量、组件状态、页面模板、跨端规则和继承方式；再按同一版本迁移登录、控制台、会员、商品、订单及财务等页面。标准整体规划，页面实现可以分批；不把页面数量当作标准完成度。这一决定不新增开发或发布门禁，也不自动改变根 LAW 登记。

本次只读核对确认：VI 入口指向 `current/ZHU-VI-1.5`，该版本主要提供品牌资产、Logo、字体、色彩、留白及产品图标；原 VI 1.1/1.2/1.3 还积累了完整 UI 基础、组件和中文排版。当前 Console 引用 `packages/design` 的 v1.3.0 变量（普通圆角为 0）；Auth 与 Storefront 引用 `packages/design-system` 的 v1.0.0 变量（圆角 8/12/16/24）；Web 和小程序生成器只读取前者。VI 1.5 品牌变量与部分页面局部覆盖也独立存在。1.5 README 与文字规范仍保留 MORVIA、zhudatuan 字标的旧定义，实际品牌资产生成器与部分变量已改主打团，应按 Ethan 最新决定收口。以上是源码观察，不是本次生产版本重新核对。

刚才两种预览仅是布局候选，不能据此将其圆角、字体、颜色和控件尺寸认定为正式新标准。后续整套交付应包含一份总手册、一套共用设计变量、完整组件及状态展示、各类页面模板、跨端资产与旧新迁移映射；复用现有设计包及生成工具，避免为每个应用重建独立体系。现有字体、标志几何与直角语言等是否升级，应在整体设计稿中明确保留或改变，不能随单页临时决定。

Medusa 用于研究表单与数据列表细节（https://docs.medusajs.com/ui/components/input、https://docs.medusajs.com/ui/components/data-table）；Vendure 用于研究可扩展的后台页框及组件（https://vendure.io/blog/introducing-the-react-admin-dashboard）；ERPNext 用于研究仪表盘、快捷入口与分组链接的工作区组织（https://docs.frappe.io/erpnext/workspace）。ABP 主题可作为视觉参考，已展示的 LeptonX 包含商业版视觉功能；Keycloak 用于身份入口与身份管理参考。尚未决定迁入它们的完整产品或替换 LK 业务核心。

共用 UI 延续已有 `01_core_hexin/packages/design` 等包；实例侧提供品牌与可用模块等现有配置。不要把 React 界面反向塞入 LK 的纯业务实现。Windows 可编辑预览位于 `C:\Users\Ethan\.codex\visualizations\2026\10\03\01a10388-a4a1-7893-abaa-b6a154b2ff83\zhudatuan-ui-study.html`。本次没有新增测试、安全审查、构建或生产部署；其他会话对会员系统的功能评估继续独立进行。

## 登录系统首次接入 LK 共用核心（2026-10-04）

Ethan 明确选择登录系统作为“把已有业务模块统一接到 LK、明确核心与实例边界”的第一项。长期方向是 LK 提供完整共用业务核心，L0 加载核心和实例配置后部署；后续 L0 产生 L1 或复用另一 L0 也使用同一套实现。本次完成登录与会话票据主线，不把整个身份模块或全部旧业务宣布为已经内核化。

共用入口为 `@shop/l-kernel/login`。现有身份归一化、密码验证实现、state／nonce／PKCE、回跳签名与会话有效期计算已迁入 LK，旧路径转发到唯一实现。`LoginSystem` 编排密码或短信验证、会员身份选择、会话创建、短信凭据消费、登录意图消费、会话事件与票据签发；原 HTTP 登录创建操作实际调用它。`PgLoginStore` 绑定原数据库事务，保留原 SQL、短信事实及事件写入。域名、Realm、组织与应用绑定、数据库、KMS、短信和实例签名密钥属于实例与适配层；LK 登录核心不固化 zhudatuan、L0 或 Owner。

本次没有改变密码格式、短信消费顺序、会员选择响应、Cookie 或原登录票据协议；账号、凭据、角色、Owner 和手机绑定数据未因迁移重新初始化或复制。注册邀请、手机绑定、密码重置与微信身份的完整编排仍在现有身份模块，已迁共用实现通过旧入口复用 LK；后续继续按这一边界接入。

Mac 离线期间，保留旧 Windows 副本及其本地改动，从最新 LK 业务提交 b383651e 建立 Windows 工作树 `C:\dev\lk-login-core`。代码与登录边界说明集中提交并推送至 `codex/L-kernel`，Source SHA 为 **c6ae9fab574e47807b7e06a8f8c8a789f5664af6**。复用现有最新发布控制面 e62ad5f5 的 Runner 1.7，仅构建和发布 identity-api；没有新增或运行测试、安全审查、扫描或发布路线。

首次发布构建成功，但身份服务启动时因 `IDENTITY_NODE_MANIFEST_RUNTIME_DRIFT` 退出，回滚的旧 b72 也未恢复。实际原因是主入口配置已为 www，而 `identity.realmentry` 的 L0 storefront 记录仍为根域；旧 b72 的回跳投影也与现行 www 数据不一致。只将这一条实例入口记录同步为 `www.zhudatuan.com`，没有删除现有检查或改 Owner。随后复用同一构建产物重试，见 [GitHub 运行 37184829360](https://github.com/suanchouweiwo/zhudatuan/actions/runs/37184829360)：cacheStatus=reused，identity-api 的实际 current 为 c6ae9fab、服务 active/running，回执 HEALTHY。其他服务不因这项发布自动升级。

用现有 ethan 账号从正式管理员登录页提交后，浏览器实际进入 `/scopes/platform/organization-platform-root/cockpit`，显示 Ethan、生意看板与组织范围，截图保存为桌面入口的 `lk-login-core-live-2026-10-04.png`。这证明当前密码登录、会话票据换取和后台读取链路可用；短信外部接入或其他登录方式没有因源码共用化获得运行完成证明。控制台前端仍为 1150c58，identity-api 为 c6ae9fab，两者版本分别记录。

后续实例初始化还需统一现有身份入口投影口径：registry 的 entry binding 含根域和 www，当前 scoped startup projection 仅取主 storefront 入口。本次保留原范围，只同步实际主入口，没有扩展为第二入口或重写初始化。背景记录已保存到两份 Windows 目录；Mac 本次离线，未宣称同步到其本地文件。

## 主打团正式名称与 www 标准地址（2026-10-04 08:55）

Ethan 最新明确：只要属于 zhudatuan L0 的页面，面向用户的名称统一为 **主打团**；Logo 使用已有 M 图形＋主打团中文字标，停止展示 MORVIA、zhudatuan、智慧翼、宏泰甄选和福福网等旧平台品牌。项目名称仍为 LK，内部 node:zhudatuan:l0、mall-zhudatuan、应用与运行路径不改；独立其他节点的真实企业名称不因本次更改而被改写。标准公开网站为 **https://www.zhudatuan.com**，zhudatuan.com 保留路径与查询串、以 308 自动转至 www；账号、后台与 API 沿用各自子域名。

商城、统一身份、后台、共享设计包、页面标题、安装名称、分享图、中文 Logo、支付描述与小程序源码中的对应名称已统一。当前 VI 1.5 生成器也已更新，后续生成不会恢复英文旧字标；M 图形与 M 图标复用。截图中的首页切换器取 currentMall.enterpriseName，访客刷新曾允许旧公共商城名称覆盖节点品牌；现在访客展示使用当前域名的主打团节点名称，同时保留数据库组织 ID 和已登录会员的真实企业信息。

复用既有 Runner 1.7，一次发布四个受影响目标（storefront、auth-web、console、purchase-api）到 zhudatuan-l0。四项实际 current 均为 **1150c58adecd47a65f4caae8e350d1b5eeda7d77**；商城和支付服务 active/running。发布见 [GitHub 运行 37166102998](https://github.com/suanchouweiwo/zhudatuan/actions/runs/37166102998)，端到端约 123 秒。回执 testsMs=0、typecheckMs=0；本次没有运行测试、安全审查或扫描，没有新增发布路线。独立微信小程序仅更新源码，未向微信平台提交发布。

L0 声明与两份 identity 运行配置的 displayName/brandName/mallName 已改为主打团/主打团/主打团商城，storefrontOrigin 与会员登录返回地址改为 https://www.zhudatuan.com。既有 Caddy 添加根域跳转，并将相同行为保存到原网关生成器；没有修改账号密码、管理员权限或会员归属。

实际浏览器确认：原首页刷新后地址为 https://www.zhudatuan.com/，标题为“主打团商城｜企业员工福利平台”，企业切换器显示“主打团商城”，账号入口显示“进入主打团 账户”。新的管理员登录页呈现 M＋主打团中文 Logo，说明为“使用主打团运营账号进入工作台”。截图保存为本目录 zhudatuan-home-2026-10-04.jpg 与 zhudatuan-login-2026-10-04.jpg。旧登录密码问题没有因本次品牌变更而自动解决，未执行此前等待授权的密码修改。

最新名称决定已保存至两份 Windows 与两份 Mac 的 AGENTS.md；这是文件保存范围，不代表所有旧会话已经加载。下方 MORVIA 品牌及旧地址记录属于变更前历史快照。

## L0 控制台恢复与 LK 调用核对（2026-10-04）

Ethan 登录后看到“控制台不可用／页面读取失败”，定向核对真实请求发现两处连续错误。登录 identity.sessions.create 与 tickets.exchange 已分别返回 201、200；首次会话读取 identity.session.read 返回 500，原因是 SECURITY DEFINER 函数 identity.resolve_session(text,text) 的 owner 仍为无 identity schema 使用权的 shopmigration。只将该函数 owner 恢复为 zhudatuanroot 后，当前浏览器真实会话读取已返回 200；未再改密码、账号、Owner、角色或组织数据。

随后 organization.layers.read 对平台根返回成功、对 Owner 已授权的租户根报 NODE_SCOPE_MISMATCH。实际 manifest、运行制品与源码的 L0 data_scope_ref 均为 organization-platform-root；tenant-zhudatuan 等租户根位于该平台下，Owner 已有这些范围的授权，并非运行环境错配。修复现有 NodeBoundScopeResolver：完成原权限解析后，L0 console 的 organization.layers.read 使用已解析的组织范围；其余操作继续原处理。原登录、组织授权、权限和能力判断未改。两处现有 SQL 文件的错误函数 owner 同步修正，防止初始化或旧 reconcile 重跑退回。

三个文件集中提交并推送至 codex/L-kernel，Source SHA 为 b383651e354378f14a5b740f860a92480ed58bb3。复用现有 Runner 1.7，只发布 web-api 到 zhudatuan-l0，见 [GitHub 运行 37182915513](https://github.com/suanchouweiwo/zhudatuan/actions/runs/37182915513)。目标机 current 已为该 SHA，原版本 58794 为 previous；服务 active/running，回执 HEALTHY。未新增或运行测试、安全审查、扫描或发布路线，testsMs/typecheckMs 均为 0。console 前端仍为 1150c58，identity-api 仍为 b72f962c；本次数据库修复独立于这两个应用构建。

刷新 Ethan 当前已登录浏览器后，组织范围列表、生意看板、经营摘要、趋势区域与 Ethan 个人入口均已实际加载，原错误页面消失。截图保存为 Windows 桌面入口的 zhudatuan-console-restored-2026-10-04.png。看板当前显示零交易额与零订单，只证明页面和这次读取链路恢复，不推导全部业务模块均已完成。

LK 的实际调用事实已沿 identity-api 的 b72f962c 核对：IdentityRegistrationApiMain → bootstrapApi → LK ArchBoard 挂载 → HttpApp 的 arch.exchange；会话操作继续经过 PipelineAuthorizer → AccessPipeline → PgSessionResolver → identity.resolve_session。故截图错误不能解释成“没有调用 LK”。边界仍是 Arch 已接入请求通路，身份、SQL 与授权沿现有业务适配运行，不代表旧业务全部重写进 LK；上述关键接线在 b72 与当前源码间无差异。

## L0 管理员登录问题定位（2026-10-04）

2026-10-04，Ethan 明确授权设成截图中的密码后，已将现有 ethan Owner 密码设为其最新截图提供的密码。按现有 PasswordPolicy 的 scrypt 参数与原密码重置逻辑完成事务：只更新原 credential.secret_hash/rotated_at、同 account 的 credential_version/version，并处理该账号旧会话。凭据与账号分别 UPDATE 1，旧会话撤销行数 0，credential_version 现为 3；事务已提交。回读当前凭据后只在内存比较，确认与最新截图密码匹配。当前 account 与 access.platformowner 均 active，Owner Membership 保持不变；未改用户名、Principal、角色、手机号或项目业务数据，未创建新 Owner、修改源码、构建或部署。密码与哈希均不写入记录。前述未改密码与等待授权只描述当时状态，本段是最新状态。


Ethan 随后要求先告知现有密码、由本人测试改密，本次没有获得密码重置授权。定向查询当前节点与 shared 初始化配置，未找到实际 Owner 密码引用，原 Owner bootstrap 服务也不在当前机器。文档中已知的历史初始化密码引用通过现有 Secret Store 返回 404。当前数据库仅有 scrypt 验证值，未取得可核对的密码明文；不得把示例密码、截图中失败的密码或猜测值称为当前密码。账号、Owner 和密码均未改动。


2026-10-04 13:32 再次只读观察：Owner credential/account/principal 和 operator Membership 均 active；access.platformowner 的当前单例状态 active，仍指向 Ethan 的 Owner Membership。role-platform-owner-v2 与 role:self 均有当前有效的分配，历史失效分配仍保留，不能据旧条目误判 Owner 被清空。对 Ethan 此次截图提供的密码，使用当前凭据的原 scrypt 参数仅在内存比较，结果不匹配。没有保存密码或哈希，没有改写账号、别名、角色或密码。初始化登录名仍为 ethan，邮箱未被设置为登录别名。


Ethan 提供登录失败截图后，定向核对了现有登录源码、当前 L0 管理员记录和实际 identity-api 数据库角色。初始化登录名是 `ethan`，截图中的邮箱没有对应登录凭据。现有账号、密码凭据、管理员会员关系均为 active，realm:l0、operator、tenant-zhudatuan 相互匹配；密码保存格式由当前程序支持。通过当前服务密钥只在内存核对登录名匹配，仅输出匹配布尔值，未保存密钥或密码。

在当前用户标签页把邮箱改为 ethan、保留原输入密码提交后，仍提示凭据无效。使用实际 DATABASE_API_CONNECTION_REF 的连接及原匿名登录上下文做只读查询，程序角色可找到这条登录凭据；未发现账号停用、节点归属错误或该角色查不到凭据的问题。当前输入密码尚未通过登录。没有修改账号、管理员权限、密码或数据库记录，没有新增账号或运行测试、安全扫描。

用户标签页仍使用旧缓存页面脚本，显示原“宏泰甄选”文案；新部署的页面和运行配置已于上一节记录的更新中修正，本次为保留已输入内容没有刷新该标签。现等待 Ethan 决定保留现有密码，或明确授权把现有账号密码设为截图中的密码。截图密码不写入本记录；当前登录状态截图只保存隐藏密码后的画面 `l0-admin-login-diagnosis-2026-10-04.jpg`。

## L0 品牌与登录入口更新（2026-10-04 08:10）

Ethan 本次明确：**不能继续使用智慧翼；L0 的全部对外 Logo 和品牌统一为 M / MORVIA · zhudatuan 主打团。** 项目名称仍是 LK，zhudatuan 仍是 L0 节点，正式域名仍为 zhudatuan.com。这一决定已写入两份 Windows 与两份 Mac 项目入口 AGENTS.md；仅表示这些文件已保存，不代表其他旧会话已加载。

本次修改使用仓库已有 `05_docs_ziliao/VI_shijue/current/ZHU-VI-1.5` 的正式 M 标、白色 M、MORVIA 主打团组合、应用图标与分享图，未另造 Logo。商城 PC、笔记本、平板、手机与内嵌小程序页面，后台、统一登录、共用设计组件、网页图标、安装图标、页面标题、分享图与相关支付描述均已替换。独立小程序源资产也已修改；本次未向微信平台提交独立小程序发布。历史文档、VI 档案、内部包名与业务 ID 保留其原用途，不作为当前用户可见品牌。

复用现有 Runner 1.7，精确发布 L0 的四个受影响目标。正式安装结果：

| 目标 | 实际运行源码版本 | 发布结果 |
| --- | --- | --- |
| storefront | `46b392f99bfa922b13c323056d897821a7967c3f` | 已安装，服务 running，首页可访问 |
| console | `46b392f99bfa922b13c323056d897821a7967c3f` | 已安装，未登录访问正常到达 MORVIA 管理员登录 |
| purchase-api | `46b392f99bfa922b13c323056d897821a7967c3f` | 已安装，服务 running；只改支付描述品牌，未做支付交易 |
| auth-web | `b6d6bf37d145a3e24d9771f1328fd969dec262b3` | 品牌版安装后补发节点名称文案；管理员、会员页可呈现 |

首轮四目标发布见 [GitHub 运行 37163498885](https://github.com/suanchouweiwo/zhudatuan/actions/runs/37163498885)，端到端约 165 秒。随后只补发 auth-web，见 [GitHub 运行 37163771574](https://github.com/suanchouweiwo/zhudatuan/actions/runs/37163771574)，约 63 秒。构建输入没有再变的其他三个目标未重复构建。两次均未运行测试，回执 testsMs=0、typecheckMs=0；未运行业务测试、安全审查或扫描。其余 API、后台作业和 internal-runtime 沿用原版本。

登录入口的两处真实错误已修正：后台的 `target=node:zhudatuan:l0:console` 与登录页原来只接受 `console` 不一致，现在接受该节点准确对应的两种写法；商城的运行 registry 原来把 application 写成 zhudatuan，而节点声明要求 zhudatuan-storefront，现有 storefront.env 的两 application 和 SFL registry 已统一。实际首页“进入 MORVIA 账户”链接已是 `https://accounts.zhudatuan.com/?target=storefront&surface=web&application=zhudatuan-storefront`，可呈现会员登录页。没有创建账户、修改身份与节点关系或更改登录权限。

现有 `/opt/sfl/nodes/zhudatuan-l0/runtime/identity-runtime.json` 与 `identity-node-registry.json` 的 L0 displayName、mallName、brandName 已改为 MORVIA 主打团、MORVIA 主打团商城、MORVIA。这些运行配置的原 source_sha 仍表示此前配置来源，没有拿新页面版本伪填该字段。普通前端发布不覆盖这两份配置。

补发时发现一处实际缓存问题：两版 index.html 长度相同、制品固定时间相同，Caddy 给出相同 ETag，浏览器沿用旧 HTML 后引用已移除的旧资源，出现空白。已在现有 accounts／console 静态入口修正 HTML 缓存行为，重载原 Caddy 服务，普通刷新随后正常呈现 MORVIA；assets 与 brand 资源缓存保持原行为。相同修复已保存到既有 gateway 生成文件，未新建发布路线。用到的指令定义见 [Caddy request_header](https://caddyserver.com/docs/caddyfile/directives/request_header) 与 [Caddy header](https://caddyserver.com/docs/caddyfile/directives/header)。

当前 Mac LK 分支与 GitHub `codex/L-kernel` 最新提交为 `39bd647aac8949a678c52b3b88a5b85bb6450d1a`。最后一个提交只记录网关缓存配置，不改变已部署的前端或支付构建输入。autonode 生成 application 的源逻辑也已修正；它属于 node-operations 的未来发布，本次没有替换正在运行的控制服务，也没有执行新节点开通。

正式页面确认：商城标题为“MORVIA 主打团商城｜企业员工福利平台”，图标地址为 `/icon.svg?v=morvia-l0`；后台跳转不再出现“登录入口与节点不匹配”，管理员说明使用 MORVIA 主打团。实际截图保存为本目录 `morvia-l0-2026-10-04.jpg` 和 `morvia-login-2026-10-04.jpg`。前文 07:31 记录的旧智慧翼首页属于更新前历史快照，不能据此恢复旧品牌。

## 正式域名上线记录

Ethan 在本会话明确要求“整体研究透彻，然后部署 zhudatuan.com”。在已有全项目梳理的基础上，本次补读了实际部署调用链、两个分支的 Arch 行为、注册与节点配置，随后完成公开域名切换。观察时间为 **2026 年 10 月 4 日 07:31 至 07:33（北京时间）**。

| 正式入口 | DNS 结果 | HTTPS 结果 |
| --- | --- | --- |
| https://zhudatuan.com/ | A → 34.96.159.116 | 200，首页随后在浏览器正常呈现 |
| https://www.zhudatuan.com/ | CNAME → zhudatuan.com → 34.96.159.116 | 200 |
| https://accounts.zhudatuan.com/ | A → 34.96.159.116 | 200 |
| https://console.zhudatuan.com/ | A → 34.96.159.116 | 200 |
| https://api.zhudatuan.com/health/gateway | A → 34.96.159.116 | 200，返回 ready、node:zhudatuan:l0、manifest:zhudatuan:l0:v1 |

四条 A 记录通过已有登录状态的 Cloudflare 页面修改，保留原“仅 DNS”和自动 TTL；www 原本跟随主域名，无需修改。Google 公共 DNS 随后也返回五域指向新机。原 Wrangler 凭据读取 DNS 返回 403，并非本次完成操作的路径；没有新建令牌、工作流或部署路线。DNS 页面截图保存为本目录 `zhudatuan-dns-2026-10-04.jpg`。

复用了已安装制品，没有重复构建、迁移或重新发布全部服务。identity-api 仍为 `b72f962c75a02bc4d787e89445109779b197df48`；商城、登录、后台及其余已记录的业务制品仍为 `58794df75fc3c354a7a1e11773431d7527633a87`；internal-runtime 仍为 `6b74c668cae56f09e9792da76006fd94362eb15c`。正式登录和后台的 runtime JSON 均返回 200，来源版本为 58794，入口绑定为 zhudatuan L0。

此前五域因 DNS 未到新机而未获证书，Caddy 已退避到 30 分钟重试。本次 DNS 完成后调用了一次现有 `systemctl reload caddy`；其 unit 原有 ExecReload 带 `--force`，未改网站配置或重启业务进程。随后以默认 TLS 验证访问上述 HTTPS 入口成功，未忽略证书错误。此项是安装结果的最小确认，没有运行业务测试、安全审查或扫描。

部署相关架构补读的结论：

- 当前注册链为 RegistrationOperations → MemberPort → organization.register_hosted_member_node。既有 SQL 的经营入口为 L0～L5，直接注册固定 L6，邀请沿会员父级递进，L11 返回 level_boundary。此为源码事实，没有新建账号来做实验。
- 当前 L0 的节点声明、manifest、登录来源规则均使用 node:zhudatuan:l0、mall-zhudatuan、realm:l0 与正式 zhudatuan.com 入口，已读链路未发现依赖已归还 fufu.wang 的直接部署缺项。
- **新版 Arch 不能直接覆盖当前业务版本。** 默认分支只允许显式 connected 的操作；ApiBootstrap 主要挂载静态 manifest 节点，ArchOperationAdapter 又会以登录会员的动态 node_id 再次接线。定向检索未找到会员注册后自动挂载动态节点的生产调用。直接替换可能令原本可执行的会员操作返回 NOT_FOUND。这是源码推断，动态节点安装／同步必须随后续整合一起处理；本次未引入该替换。
- 现 MemberPort 的开店仍要求返回同一 MB node、membership、realm，尚不满足 Ethan 后来的“保留 MB、新建 ST、引用原关系”目标。固定名单共享也仍待接到实际使用链路。这些属于明确的后续业务工作。

**上线边界：正式域名、现有页面与 API 入口已可访问；完整经营产品未因此自动完成。** 浏览器中的首页仍显示“智慧翼企业福利商城”、版式切换按钮及部分示例内容；访客状态显示“尚未连接企业”，登录链接已使用 accounts.zhudatuan.com。本次没有改造既有视觉资产或宣称示例内容来自 L0 真实订单。短信、微信支付和完整购物／履约／财务路径仍没有完成的证据。

后续优先处理：L0 正式页面与现有产品定位的整理、会员登记／档案／展示能力的内核接入、新版 Arch 的动态会员节点接线、保留 MB 的新 ST 开店、固定名单共享以及经营外部接入。它们按实际需求推进，不以源码大整理、Runner 扩容或全分支覆盖作为新的使用前提。

## 断电后复核记录

2026 年 10 月 4 日约 07:01 起重新读取本机、Mac 和云端状态。Windows 日志记录前次非正常关机时间为 **06:43:09**，重新启动时间为 **06:50:30**，出现 Kernel-Power 41 和 EventLog 6008。Kernel-Power 的 BugcheckCode 为 0，长按电源键标记为 false；在此次重启前后的限定时间内，未查到正常关机 1074、崩溃报告 1001 或 WHEA 硬件错误事件。这些只确认异常中断及未记录相应原因，不能据此认定具体电源、供电或硬件故障。

复核结果：

- 两份 Windows 项目总览和两份 Mac 项目总览在更新前的内容哈希一致，先前梳理结果已保存；已读取的源码提交和未提交文件清单仍在。
- Windows 业务副本仍为 `6b74c668cae56f09e9792da76006fd94362eb15c`；Mac LK 分支仍为 `b72f962c75a02bc4d787e89445109779b197df48`。本次没有重新合并、构建或部署。
- 云端 L0 的 PostgreSQL、Caddy、运行依赖和此前列明的业务服务仍为 active running；各目标 current 版本与本报告第九部分一致，没有观察到本机断电影响云端运行。
- zhudatuan.com、accounts、console、api 的公共 DNS 仍为 `123.57.232.253`，尚未切到新 L0 的 `34.96.159.116`。
- Windows 本地 Docker 引擎不可连接，报 Linux Engine 管道不存在；本机预览环境不能据旧运行记录认定仍在运行。这与云端 L0 是两套运行环境。

重新分析的结论仍是：**LK 是共用基础，zhudatuan 继承 LK 生出 L0；历史域名和旧尝试已结束。** 已有大量业务实现可复用，会员迁移和新版 Arch 分布于不同分支，完整内核化仍需按实际能力推进。当前公开使用 L0 的明确余项是域名切换；本次不把硬件原因未知或本地 Docker 未启动变成云端推进的门禁。

## 一 当前已经明确的方向

| 事项 | 当前理解 | 来源与边界 |
| --- | --- | --- |
| 项目名称 | LK | Ethan 在本会话的最新明确决定 |
| LK 与 L0 | zhudatuan 继承 LK，形成 Ethan 的 L0 | 不把 LK 和 zhudatuan 当作两个互不相关的产品 |
| 当前域名 | zhudatuan.com | 当前 L0 的入口名称；实际 DNS 状态见运行部分 |
| 旧域名与旧尝试 | fufu.wang 已归还，前期相关尝试已经结束 | 只记历史，不安排恢复，不操作旧域名资源 |
| 长期代码方向 | 逐步把可共用的既有实现收进 LK，各 L 引用，节点保留必要适配 | 9 月 18 至 19 日的原始讨论；不是把旧系统全部重写 |
| 迁移方式 | 按业务职责切出原实现，原调用变薄；已确认的新业务变化单独说明 | 会员讨论记录与源码保全基线 |
| 当前范围 | LK 与 zhudatuan L0 的整理和后续推进 | 旧 L1、H6 的任务、承诺和试点不自动续办 |
| 协作要求 | 完成已授权工作，复用现有 Runner，不擅自增加门禁，不自行执行测试或安全扫描 | Ethan 当前个人协作规则 |

“LK 是共用实现”和“L0 是实际实例”有直接后果：LK 汇集可复用代码、数据库结构、规则和静态模板；实际账号、会员、订单、配置绑定和运行数据属于 L0 的运行环境。它们不因为复用代码就变成共用业务数据。

## 二 这次搜索覆盖了什么

本次做了全仓路径检索、关键文档阅读、关键调用链阅读、Git 历史与分支比较、相关聊天追溯，以及当前云端和 L0 的只读观察。没有把“全面搜索”写成逐行读完全部源码，也没有运行测试、安全扫描或新的部署。

具体覆盖：

- Windows 桌面入口 `C:\Users\Ethan\Desktop\L-kernel`、实际源码 `C:\dev\zdt-next`，以及 `C:\Users\Ethan\Desktop\L-K` 的迁移包目录和路径映射。
- Mac 的 `/Users/Ethan/Desktop/zdt-next` 与 `/Users/Ethan/.codex/worktrees/d765/zdt-next`，其 Git 引用、工作树和核心差异。
- GitHub 仓库当前默认分支、两个关键分支的完整 SHA，以及仓库自托管 Runner 清单。
- 项目起源、战略图、架构报告、SFL 标准、规则重建记录、会员迁移材料、Arch、发布文档、移动端、财务、卡券和 VI 等材料。
- 当前 Windows 的“帮我分析 L”“总结 LK 当前心得”相关会话，以及 Mac 的 LK、Arch、Runner 相关历史。Mac 会话工具当时无法连接，相关历史改从该机既有会话文件定向读取；没有向其他会话发送消息。
- Google Cloud 实例清单、L0 的运行服务、实际版本指针、迁移登记表及 Google 公共 DNS 查询结果。

LK 源码分支的已跟踪文件为 **6,448 个**，其中核心代码目录 2,519 个、平台目录 656 个、工具目录 349 个、文档和视觉资料 2,792 个、L-kernel 目录 37 个。文件数包括不同类型资料，不是功能数或完成比例。现有 Commerce 有 **35 个模块声明**，Canonical 数据库有 **314 份 SQL 迁移**。默认分支当前为 4,616 个已跟踪文件；两个分支范围不同，不能用文件多少判断谁更完整。

尚未覆盖的范围：所有旧 Shop 副本逐文件去重、全部历史会话全文、所有业务的实际交易流程、旧节点现况，以及完整源码整合实施。本报告不会把这些写成已经完成。

## 三 项目怎样推进到今天

### 1 早期智慧翼和商城业务积累

项目早期围绕智慧翼、Shop 和主打团商城展开，已经形成消费端、后台、统一登录、商品、会员、订单、支付、财务、供应商和卡券等业务。后来保留下来的代码同时出现 `@shop/*` 和 `@smart-wing/*`，有明确的来源沿革。

8 月 27 至 28 日的来源记录说明：Storefront 来自已确认的消费 Web，Console 来自 4173 新版后台，Auth 来自 3003 登录母版。核心 Commerce 和 Canonical 数据库与新版 Console 配套；旧 `commerce-api` 和兼容数据库是当时 Storefront 仍依赖的另一条链。这解释了仓库为什么一度存在两套接口合同和两套迁移目录。

这些记录是来源说明，不是今天继续运行双链、恢复旧域名或执行当年发布门禁的依据。根 README 仍保留大量这一时期的说明，是容易误导接手者的地方。

### 2 九月初重建主轴和收拢分支

Git 中可见 9 月 1 日初始化 `zdt-next` 主干及重建基线，9 月 2 日开始记录目标架构和历史分支收口。其历史又合入了 8 月的成果，因此“主干初始化日期”不等于项目最早开始日期。

这一阶段的重点是找回和组织已有成果：保留已确认前端，恢复账号、管理员、邀请与会员关系，梳理模块职责，处理旧主线和多个工作副本。9 月 5 日前后形成多个六层业务模块的稳定点，并继续处理财务、采购、库存、卡券、履约等能力。

来源：`SOURCE-MANIFEST.md`、架构目录中的分支谱系与 branch-closures 记录；Git `47fdfa45a`、`320899d4f`、`677513d4b` 等。

### 3 从商城走向 SFL 共享节点体系

9 月 7 日前后的节点内核工作开始把 Host、Node Manifest、Realm、Scope、资源引用和服务端 NodeContext 接起来。此前按少数具体节点配置的商城，逐步向统一节点模型演进。

SFL 是 Sovereign Flow Lattice，表达经营线、节点、身份疆域、会员身份和四流事实。关键区分是：节点位于哪一级、拥有什么经营能力、是否独立部署，是不同维度；上下级关系不会自动产生管理权限。

四流是订单流、商品流、现金流、财务流。它们形成同一笔交易的完整事实，但各自持有自己的状态和写入职责。现金收款成功不能直接等同订单完成、供应商结算和财务结账。

### 4 SFL 2 点 2 的十四批推进

9 月 11 至 12 日形成一组连续推进记录。以下是当时做过的能力整理，不是当前重新启用的十四个任务。

| 批次或阶段 | 推进内容 | 历史记录的实际含义 |
| --- | --- | --- |
| 初始差距整理 | 重新界定统一节点与 AutoNode C2 | 旧按级别复制资源的思想被重新界定 |
| 第二批 | 统一 node、关系版本与主权层级 | 节点和关系成为数据事实 |
| 第三批 | Hosted 承载节点生成 | 承载节点不等于再复制一套源码和服务器 |
| 第四批 | 服务端 NodeContext 与 Scope Resolver | 请求绑定实际节点和身份范围 |
| 第五批 | 默认注册与邀请递进 | 无邀请注册、邀请父链和级号递进进入业务实现 |
| 第六批 | 同凭据多 Realm 独立身份 | 账号发现与具体 Membership、会话分开 |
| 第七批 | Hosted 会员开店 | 当时实现是升级原节点；后来 LK 讨论改变了开店目标，见下文 |
| 第八批 | Hosted 升级 Sovereign | 独立入口、资源和运行指针的升级路径 |
| 第九批 | 管理员双段管理 | 管理身份与会员 L 级分离 |
| 第十批 | 统一操作执行内核 | Operation、事务、幂等、Outbox 等基础执行能力 |
| 第十一批 | 多供应商经营路径与四流 | 商品行、供应商经济腿、退款与库存及财务逆向处理 |
| 第十二批 | 汇总当时实现和实验结果 | 历史报告明确存在未完成项，未宣称全部生产完成 |
| 第十三批 | 公司业务引导内核 | 创建公司、Realm、商城与身份数据，不复制源码和历史订单 |
| 第十四批 | 公司引导业务的候选验证 | 是当时实验记录，不等于今天所有节点实际运行 |

这一阶段解释了“继承”的基础：共享代码提供能力，实例绑定自己的节点和数据。Hosted 节点随宿主运行；Sovereign 节点可拥有独立运行和发布指针。历史总报告也明确区分代码实现、合并、实验与生产状态，不能把其分数和通过项直接沿用到今天。

主要来源：`05_docs_ziliao/docs_wendang/architecture/16-SFL-统一节点模型全项目总报告与实验计划-2026-09-12.md`；关键提交包括 `98716d3a`、`b2c16001`、`5f5cdb7a`、`98dc2686`、`143506f5`、`8b4a4c79`、`52effecb2`、`1ac30756`、`a895a786`。

### 5 规则重建与发布系统简化

与业务推进并行，9 月 11 日后开始集中纠正旧规则和发布阻塞，9 月 12 日建立根 LAW 与分工标准，随后将历史材料、契约观察和实际运行要求分开。契约重建记录明确：旧契约材料不能自行取得新的阻断权，新契约池也不能由局部任务各造一份。

Runner 从较复杂的发布流程逐步收敛到 1.6，再发展为 1.7。常见文件名仍带 `1-6`，是兼容命名，不表示必须同时维护两套发布系统。9 月 19 日又合并 GCP 构建主机、R2 制品存储和可移植 Runner 标签支持。

今天继续工作时，Ethan 最新的个人协作要求直接适用。历史文档里的审批、封板、仪式、分数和测试次数不构成新任务授权。

### 6 会员内核与 Arch 分开演进

9 月 17 日建立 `@shop/l-kernel` 工作区，从既有会员和节点实现中逐片提取。迁移记录强调先保留现有业务事实，不能用“建设内核”作为整套重写的理由。

同日的 Arch 原始讨论要求先制作主板，会员系统之后再逐片安装。Arch 的作用是把某节点的某接口接到原处理者，它并不自动提供会员逻辑、数据库或增删改查业务语义。

9 月 18 日形成基础 Arch 接线和 17 条静态等级目录；9 月 19 日默认分支继续加入 Arch 快照、宿主持久化、进程同步和本机控制入口。9 月 20 日 LK 开发分支记录会员迁移基线。两条线没有被完整合为一个成果集，这成为今天理解项目时必须说明的事实。

9 月 18 至 19 日 Ethan 的原始讨论也明确：“先把所有的代码慢慢变成 L-kernel 然后全部引用”，各 L 上只保留必要冗余。这是长期方向；当前已实现的范围见后文。

### 7 Windows 接续与当前 L0

9 月 20 日制作 Mac 到 Windows 的迁移包。9 月 21 日的会话曾讨论一周整合源码，但 Ethan 随后明确先不急于全面重整，先用迁移包在本机部署。于是建立 `C:\dev\zdt-next` 运行副本和桌面启停入口，保留了本地兼容改动。

9 月 28 日的心得记录仍只依据这份 Windows 副本，所以没有覆盖主线后续的 Arch 持久化和 GCP 发布演进。

10 月 4 日，本会话完成新 GCP L0 的基础安装与服务部署，处理空库迁移、运行依赖和域名声明等问题；公开 DNS 尚未完成切换。Ethan 随后明确项目就叫 LK，zhudatuan 继承 LK 生出 L0，前期 fufu.wang 等尝试结束。当前整理以这一决定收束项目范围。

## 四 代码在哪里以及为什么不能混用

下表保留迁移前研究快照，用于解释当时的分支差异；当前 Windows 源码、Git 历史和工作树位置以本文首段为准。

| 位置 | 本次确认的内容 | 使用含义 |
| --- | --- | --- |
| Windows 桌面 `L-kernel` | 启停脚本、部署说明和项目笔记 | 日常入口，不是完整业务仓库 |
| Windows `C:\dev\zdt-next` | `codex/L-kernel`，HEAD `6b74c668cae56f09e9792da76006fd94362eb15c` | 9 月 20 日基线加本地兼容修改；不是最新部署源码 |
| Windows 桌面 `L-K` | Shop、迁移压缩包、worktrees、导出和历史资料 | 来源集合，不能按目录新旧就判定可以删除 |
| Mac `/Users/Ethan/Desktop/zdt-next` | `codex/L-kernel`，HEAD `b72f962c75a02bc4d787e89445109779b197df48` | 本次 L0 业务部署的源码分支，保留会员迁移成果 |
| Mac `/Users/Ethan/.codex/worktrees/d765/zdt-next` | `zdt-next`，HEAD `e62ad5f5182799caf456561e7309ed44dc9b615c` | 当前发布控制面；包含较新的 Arch 和 GCP／R2 支持 |
| GitHub `suanchouweiwo/zhudatuan` | 默认分支 `zdt-next`；以上两个远端 SHA 与 Mac 对应 | 仓库名称是沿用名称，不改变项目现在叫 LK |

Windows 仍有本地代理、配置、数据库初始化、LocalNodeContext 等未提交变化。本次只读研究保留了它们，没有 reset、覆盖、合并或推送。

两条源码分支的实质差别如下：

| 能力 | `codex/L-kernel` | `zdt-next` 默认分支 |
| --- | --- | --- |
| LK 包导出 | Arch 加会员、节点、等级等共 10 个出口 | 当前只导出 Arch |
| 会员迁移文档及母版草稿 | 保留 | 未作为这一主线候选的内容合入 |
| Arch 基础接线 | 有 | 有，并继续发展 |
| 未挂载接口的行为 | 当前 Arch 源码保留旧路径直通 | 只有 connected 才调用原 handler |
| Arch 连接状态 | 进程内 Map | 内核支持快照；宿主保存版本化文件并同步到各 API |
| GCP 与 R2 发布控制 | 本分支相关说明较旧 | 已有可移植 Runner、R2 适配和相关脚本 |
| 本次新 L0 业务制品 | 来自此分支 | 不能因为用它派发，就声称它的全部业务改动也部署了 |

Git 可达历史分别为 2,080 和 1,160 个提交；两端的独有祖先数为 1,023 和 103，工作树差异涉及 2,005 个文件。包含历史导入和大量资料差异，**这些数字不是未完成的功能数量，也不能据此直接整分支覆盖**。后续若整理成果，应按实际能力选取已有实现，保护两边有价值的部分。

## 五 当前系统由哪些板块组成

### 1 前端与共用层

| 位置 | 职责 | 当前理解 |
| --- | --- | --- |
| `01_core_hexin/apps/storefront-web` | 消费商城 | 既有商城与会员购物入口；本次部署目标为 storefront |
| `01_core_hexin/apps/console` | 运营后台 | 路由在 `src/route/ConsoleRouter.tsx`，模块入口在 `ConsoleModuleRegistry.ts` |
| `01_core_hexin/apps/auth-web` | 统一登录页面 | 身份请求仍由原身份服务处理，不等同 MB 领域核心 |
| `01_core_hexin/apps/miniapp` | 小程序代码 | 有代码和移动主方案；本次没有核实发布或交易闭环 |
| `01_core_hexin/packages/config` | 节点和运行配置入口 | `SflNodeKernel.ts` 保留旧调用入口，LK 分支将部分规则转发到内核 |
| `01_core_hexin/packages/contract`、`sdk` | 操作合同与客户端调用 | 是现有依赖；不能由旧文档推导当前允许另建契约权威 |
| `01_core_hexin/packages/kernel` | 既有模块描述和基础代码 | 与新 `L-kernel` 目录不是同一个对象，也不因名称相似就重复删除 |

前端曾确认过的 VI 和页面需要保全。`ZHU-VI-1.5` 仍是已有视觉资产版本，其 MORVIA、主打团文字反映当时品牌稿；本次项目命名改变不等于用户已经要求重做视觉或批量替换品牌资产。

### 2 Commerce 的业务分工

当前核心服务主要是模块化 Commerce，通过不同入口装配成多个 API 和 Jobs。35 个模块声明不等于 35 个单独部署的服务，也不等于 35 个模块都已经迁入 LK。

| 业务组 | 已有模块 | 在整个项目中的位置 |
| --- | --- | --- |
| 身份与组织 | identity、access、member、organization、qualification、capability | 账号、管理身份、会员事实、节点组织与业务资格 |
| 选品与交易 | catalog、pricing、inventory、cart、checkout_jiesuan、order_dingdan、purchase | 商品、价格、库存、购物、结算、订单及采购衔接 |
| 钱与账 | payment_zhifu、finance、reporting | 支付结果、财务账务和经营读模型 |
| 店铺与平台 | mall、provisioning、webbusiness | 商城业务、创建与运行接线、Web 业务适配 |
| 履约与经营扩展 | fulfillment、partner、channel、referral、marketing、benefit、voucher、experience | 发货售后相关能力、供应关系、渠道、返佣、权益与卡券等 |
| 运行与支持 | support、notification、extension、runtime、observability、audit、risk、verification | 客服、通知、外部适配及已有运行支撑 |

另有 `identity-display` 目录承担身份短码展示，它没有被算成上述 35 个模块声明中的独立一个。

Git 显示：9 月 12 日推进多供应商四流；9 月 13 至 14 日继续商品媒体、选品工作区与批量选入；9 月 14 日推进建店任务和客服队列；9 月 16 日继续客服附件和处理流程。这些是已有成果线索，不以提交标题中的“完成”替代今天的实际业务结果。

财务、卡券、小程序材料也有各自的历史完成度与待办。8 月财务交接的“未上线”、卡券文档的“批次 0”、移动方案的“先交付微信”，只能代表当时口径。本次没有把它们照抄成今日线上故障或新排期。

### 3 一次请求与四流怎样联系

通常路径是：前端入口 → 既有路由与节点上下文 → Arch 对该节点和接口接线 → 原业务操作 → 原数据库与事务。身份、Realm、Membership 和 Scope 由原身份及访问模块处理，Arch 不重新解释它们。

交易内，结算读取商品、库存和资格；订单记录购买关系；支付记录现金结果；履约推动商品交付；财务形成账务与结算结果。会员内核只承担属于会员与节点的共用规则，不把这些业务状态机全部吸进 MB。

共用增删改查的已有底座是连接池、`PgUnitOfWork.ts` 和 `TransactionRunner.ts` 等。各业务保留自己的 SQL、事务目的和删除语义。历史讨论没有决定用一个“万能 CRUD 模块”替所有业务作数据决定。

## 六 LK 继承目前做到哪里

| 项目 | 当前源码或事实 | 能说到的范围 |
| --- | --- | --- |
| 等级与节点解析 | `SignedLevel.ts`、`NodeParsing.ts`、`NodeTopology.ts` | LK 分支有共用实现，原 config 入口转发相关规则 |
| Hosted 节点请求 | `HostedNodeProvisioning.ts` | 共用请求和结果解析；数据库事务仍在原模块 |
| MB 登记 | `MemberNodeRegistration.ts` 与原 MemberPort 调用 | 已接部分共用规则；不能说注册全链已搬入 LK |
| 会员自定义档案 | `MemberProfileRules.ts` | 已有原操作引用；读写适配仍留原模块 |
| 会员目录与详情 | `MemberDirectoryQuery.ts`、`MemberDetailReader.ts` | 已在原 member 适配层切薄，没有因此变成 LK 的独立会员全栈 |
| Hosted 开店解析 | `HostedMallOpening.ts` | 保留原请求和结果规则，不等于新开店业务目标已完成 |
| 新店引用原 MB 关系 | `MemberStoreLineage.ts` | 有只读规则；本次没有找到新店建立和引用仓库的完整接入 |
| 固定名单跨店共享 | `MemberShareFacts.ts` | 有共享事实及两侧标注规则；源码检索未见完整生产消费者链 |
| MB 八位展示码 | 原 commerce 的 `identity-display` 中有规则、仓库、presenter 和迁移 | 已超过“只有纯函数”的阶段，详见下一段 |
| Arch | 两个分支都有实现，能力不同 | 接线存在不等于被接的业务已经迁入 LK |
| 可复制数据库母版 | 七表结构草稿及静态等级目录 | 母版完整可运行状态未在本次证明；不能替代 L0 的 314 份既有迁移 |

MB 八位码是本次重要纠正。`87b086f8b` 已加入 4+4 编码分配，`6c0c62f04` 将展示职责从 LK 中分开。现行文件为 `01_core_hexin/services/commerce/src/modules/identity-display/MemberIdentityCode.ts`、`MemberIdentityCodeRepository.ts` 和 `IdentityDisplayPresenter.ts`。迁移 `20260917120000_add_mb_4x4_identity_mapping.sql` 创建 ST 号段表和 MB 映射表。本次在新 L0 只读确认这两张表存在。

这支持“规则、存储和展示调用已实现，L0 有相应结构”，不支持未经业务操作就宣称所有页面和多个独立数据库的全域发号流程都完成。旧继承文档和 9 月 28 日笔记中的“尚未接入，仍只有六位 MB 路径”已经不足以概括当前代码。

数据库母版的历史记录则明确区分：17 条等级目录曾安装到 LK 的 Supabase 项目；七张空表结构只是提取草稿。当时不把实际 Realm、Node、Membership、订单或已分配号码当作母版种子。此次没有重新登录 Supabase，历史安装情况不当作今天的新观察。

## 七 后来的决定覆盖了哪些旧理解

| 旧说法或容易产生的误解 | 当前应采用的理解 |
| --- | --- |
| 项目就是旧商城、旧域名或 fufu.wang | 项目是 LK，zhudatuan 继承它形成 L0；旧尝试结束 |
| 所有材料里说 L0 都在说同一个概念 | 旧文档有任务完成分级 L0 至 L6；当前 L0 是实际节点身份，不是完成度评分 |
| 默认分支就是全部 LK 成果 | 默认分支只纳入 Arch 候选，会员迁移还在 LK 分支 |
| LK 代码存在就说明每个 L 都已继承 | 要区分共用实现、调用接入、制品版本与实际运行；不凭目录名称推断 |
| Arch 只有内存状态，整个项目都没持久化 | LK 分支是旧 Map；默认分支已有宿主持久化与同步 |
| 接通 Arch 就装好了独立会员板块 | 接线与业务切片是两项工作，原业务处理者可能仍在 Commerce |
| MB 4+4 只有一个尚未使用的内核文件 | 实现已转到 identity-display，并接入仓库和展示调用 |
| 会员开店直接升级原 MB 节点就满足最终目标 | 后来的 LK 决定是保留原 MB，新建 ST，引用原关系，不改写原父链和历史；旧 SQL 与新目标有差异 |
| 手机号相同就可合并不同店的身份 | 身份由既有 Membership 等事实区分；手机号不是合并历史或产生管理权的依据 |
| 共享会员资料就共享旧订单 | 固定名单共享可撤回，原 MB 码不变；订单属于实际购买的店铺 |
| L 级号就是 OP 管理角色 | OP 是平行管理体系，ST、MB、SU 分别表达不同业务身份 |
| GCP 方案入库就代表 Runner 已运行 | 当前仓库自托管 Runner 为 0；已有方案和脚本，不等于安装完成 |
| 旧根 README 可以作为当前部署操作手册 | 它有 8 月来源和双链说明；当前控制面是默认分支的 Runner 1.7 实现 |
| 旧分数、测试通过、审计候选就是今日完成度或删除授权 | 只作当时记录，不扩大当前任务；本次不以其运行审查或删除代码 |

还有一个需要保留的细节：历史讨论提过 OP、ST、SU 六位展示码目标，但当前读取到的 OP 实现为 `OP-` 加四位字符。本文只记录目标与代码差别，不自行替 Ethan 改码，也不把原历史表述当作当前全部编码已经实现的证明。

## 八 当前发布系统与机器资源

现有发布入口为 `02_platform_pingtai/infrastructure/github-actions-runner/zdt-delivery`，控制端读取最新 `origin/zdt-next`，由 GitHub 工作流调用同一个发布核心。业务 Source SHA 和发布控制面 SHA 分开：这正是当前能用新控制面部署 LK 分支代码的原因。

工作流文件 `.github/workflows/delivery-1-6.yml`、核心 `runner-1-6.mjs` 的旧文件名仍被保留；当前文档称 Runner 1.7。无需另写一个 1.7 包装器。

本次读取代码确认：可移植自托管标签是 `zdt-build`；找不到可用自托管 Runner 时使用 GitHub Hosted；制品存储默认选 R2。部分 README 与 AI-DELIVERY 仍写“阿里云优先”和 OSS，属于尚未同步的文字。GCP 与阿里云是可能的执行主机位置，不是各自一套发布实现。

| 资源 | 2026 年 10 月 4 日直接读取结果 | 含义 |
| --- | --- | --- |
| Google Cloud 项目 | `project-f06df130-6bfc-4d83-a3e` | 现有项目，未新建资源 |
| `l-kernel` 实例 | RUNNING，`asia-east2-c`，`e2-medium`，`35.220.186.197` | 机器存在且开机；本次没有据此声称它承载业务或已安装 Runner |
| `zhudatuan-l0` 实例 | RUNNING，`asia-east2-c`，`e2-medium`，`34.96.159.116` | 新 L0 的实际运行服务器 |
| GitHub 仓库自托管 Runner | `total_count = 0` | 没有已登记的仓库自托管 Runner；不能称双 GCP Runner 已运行 |
| GCP 双 Runner 方案 | 代码中有两个 slot、恢复脚本和 8 vCPU／16 GiB 规划 | 是计划与可用安装实现，实际两台实例仍为 e2-medium |

9 月 19 日 Runner 会话的末次记录也说明：当时发现机器规格与计划不同，安装停在扩容之前。这与本次云端清单和 Runner 清单一致。本次只查现状，没有扩容或安装。

发布系统已有缓存复用、按目标处理、current／previous 指针和恢复能力。旧文档中的 60 秒与后来的 120 秒目标计时口径不同，且都不是本次实测成绩。后续讨论“快不快”时，应分清用户等待、命令执行和目标切换时间，不用历史评分替代实际耗时。

## 九 zhudatuan L0 首次部署与 07:01 历史快照

本节保留正式域名切换前的部署事实。2026 年 10 月 4 日 07:31 后的公开入口状态，以本文开头“正式域名上线记录”为准。

### 1 已在新服务器运行

本次只读观察到 PostgreSQL 16、Caddy、internal runtime、商品对象存储，以及 identity、web、catalog、purchase、mall provisioning、support、storefront 和 catalog jobs 对应服务处于 active running。

数据库 `zhudatuan_registration` 的迁移登记数量为 **314**，最大版本为 `20260917140000`。八位 MB 编码相关的 `identity_display.member_store_segment`、`identity_display.member_code_mapping` 均存在。这里没有查询或输出用户账号密码和业务个人数据。

实际 current 指针如下。这是各制品的源版本，不假装所有服务都来自同一最新提交：

| 目标 | 当前制品源 SHA |
| --- | --- |
| identity-api | `b72f962c75a02bc4d787e89445109779b197df48` |
| auth-web、console、support-api | `58794df75fc3c354a7a1e11773431d7527633a87` |
| web-api、catalog-api、catalog-jobs | `58794df75fc3c354a7a1e11773431d7527633a87` |
| purchase-api、mall-provisioning-api、storefront | `58794df75fc3c354a7a1e11773431d7527633a87` |
| internal-runtime | `6b74c668cae56f09e9792da76006fd94362eb15c` |
| 既有 node-operations 控制制品 | `cab53cb32c05d8055bb7630b19d7f0e28c5ae9cd` |

业务服务采用 LK 分支制品，不能据 node-operations 来自主线就宣布主线较新 Arch 已装入所有业务 API。Source、Control、Control 服务和业务服务分别有各自版本。

本会话前一阶段曾完成六个 API 与 Storefront 的最小健康观察并记录 200；本次研究没有重新跑业务测试，以服务状态、版本指针和迁移结构确认安装现况。登录初始化已在前一阶段处理，短信、微信支付及对应外部业务接入没有完成的证据。

### 2 公开域名尚未指向新服务器

2026 年 10 月 4 日从服务器读取 Google 公共 DNS：

| 名称 | 查询结果 |
| --- | --- |
| zhudatuan.com | `123.57.232.253` |
| www.zhudatuan.com | CNAME 到 zhudatuan.com，最终 `123.57.232.253` |
| accounts.zhudatuan.com | `123.57.232.253` |
| console.zhudatuan.com | `123.57.232.253` |
| api.zhudatuan.com | `123.57.232.253` |

新 L0 是 `34.96.159.116`。因此当前准确表述为：**新服务器已安装并有服务运行；公开域名还未完成切换。** DNS 查询结果也不能单独说明旧服务器现在提供什么内容。

之前部署阶段已有 Cloudflare 连接不具备所需 DNS 操作权限，相关调用返回 403。当前研究没有重试授权或改 DNS。之后若继续公开切换，实际缺项是可用的 DNS 操作权限，而不是要求 Ethan 重新确认项目命名或重复授权整项部署。

### 3 之前耗时到底做了什么

已发生的工作包括：复用现有 Runner 准备制品、建立新服务器运行依赖、完成空库迁移、初始化 Owner、修复数据库角色与运行配置、改正 zhudatuan.com 的节点声明和 manifest、启动服务与核对版本。

相关提交：`a6d9c0271`、`a692ec64e`、`0854d9db3`、`58794df75`、`68126cd2b`、`e529474c0`、`b72f962c7`；发布控制面的初始化修正为 `fa62269ca`、`e62ad5f51`。

耗时不能只归因于云端。前一阶段没有先把源码分支、空机依赖、数据库身份与运行配置查清，导致多次修正；GitHub 查询超时也造成等待。部署过程中还曾执行历史夹具检查，相关违规已在当时说明并纠正，旧数据库启动审查调用链已从该业务分支移除。本文不重新运行这些检查。

尚未完成的是公开 DNS 切换与实际外部业务接入，不能把“服务已装好”写成“用户已能通过正式域名完整使用”。此外，现场安装包含服务器配置操作；存在仓库脚本并不自动证明任意新空机已经可以无差异重建。

## 十 下一步推进的清楚边界

以下是根据现有事实整理的建议顺序，不是新增排期、审批或强制发布路线。本次只完成梳理和记录。

1. **沿 LK 与 L0 收束当前入口。** 项目和节点命名已明确，后续不再把旧 fufu.wang 或历史节点试点带回当前范围。
2. **L0 的公开入口已完成。** 10 月 4 日 07:31 后五域解析至新服务器，正式 HTTPS 页面和网关返回 200；后续功能与页面整理继续使用这些入口。
3. **把两个分支的成果按能力整理。** 会员迁移与新版 Arch／Runner 各有归属，整分支互盖会丢失或混入内容。先定位所需已有实现，再处理必要差异，不新写同功能替代物。
4. **继续一条具体业务的内核继承。** 优先沿已有会员登记、档案和读取调用做用户指定的切片。八位码已有实现可复用；共享与新开店关系是另一类尚未闭合能力，不能混报为现有迁移已完成。
5. **按真实需要安排构建资源。** GCP 自托管 Runner 尚未安装是已知事实；现有 Hosted 路径仍可工作。是否安装与扩容由当前实际工作需求决定，不把扩容当成使用 LK 的前提。
6. **源码清理单独依据有效差异处理。** 旧 Shop 和工作树先是成果来源，不根据旧审计候选或文件数批量删除。本次没有实施源码去重和删除。

当前没有给全部项目一个百分比。相较“完成 80%”之类数字，能准确列清已复用的能力、未接完的链路和实际运行版本，更便于决定下一步工作。

## 十一 后续直接从哪里接续

| 要理解或处理的事情 | 现有入口 |
| --- | --- |
| 当前定位与全貌 | 本文及根 AGENTS 的当前项目定位 |
| 项目权威边界 | 根 LAW，结合 Ethan 更新后的明确决定与个人协作规则 |
| 会员产品讨论 | LK 分支 `L-kernel/member/WORKING_AGREEMENTS.md`；与当前代码交叉使用，其中状态表有滞后 |
| 会员迁移位置 | `L-kernel/MIGRATION_BASELINE.md`、`SOURCE_FRAMEWORK.md`、原 MemberPort 和 member 适配层 |
| MB 八位码 | Commerce 的 `identity-display/MemberIdentityCodeRepository.ts` 与 `IdentityDisplayPresenter.ts`，不是旧文档所指的 LK 路径 |
| Arch 当前实现 | 分别看两个分支的 `L-kernel/src/arch/ArchBoard.ts`；主线宿主接线和持久化在 Commerce 运行层 |
| 原业务模块 | `01_core_hexin/services/commerce/src/modules` 与模块声明、既有运行入口 |
| 节点声明和 L0 配置 | `02_platform_pingtai/config/sfl-node-registry.declaration.json`、`node-manifests/zhudatuan-l0.json` |
| 普通部署 | 默认分支的 `zdt-delivery`、`AI-DELIVERY.md` 与当前 Runner 实现；部分说明仍滞后于 GCP／R2 代码 |
| GCP Runner 方案 | 默认分支 `gcp-runner-environment.json` 与 `restore-gcp-runner-environment.sh` |
| 早期来源 | `SOURCE-MANIFEST.md`、`decisions/zhudatuan.md`、branch-closures；都是历史来源，不是当前部署指令 |
| Windows 运行 | 桌面 `本机部署说明.md` 和既有启停入口；本地数据与线上数据分开 |

本报告和入口索引写入 Windows 与 Mac 的指定工作目录，只说明文件已保存。没有向其他会话广播，没有声称旧会话已加载，也没有提交或推送这些文档到 GitHub。

## 十二 主要可追溯来源

- [当前 GitHub 仓库](https://github.com/suanchouweiwo/zhudatuan)。默认分支与完整 SHA 由本次 GitHub API 直接读取。
- [LK 分支基线说明](https://github.com/suanchouweiwo/zhudatuan/blob/b72f962c75a02bc4d787e89445109779b197df48/L-kernel/README.md)、[会员讨论记录](https://github.com/suanchouweiwo/zhudatuan/blob/b72f962c75a02bc4d787e89445109779b197df48/L-kernel/member/WORKING_AGREEMENTS.md)、[数据库结构草稿说明](https://github.com/suanchouweiwo/zhudatuan/blob/b72f962c75a02bc4d787e89445109779b197df48/L-kernel/database/foundation/README.md)。
- [主线 Arch 实现](https://github.com/suanchouweiwo/zhudatuan/blob/e62ad5f5182799caf456561e7309ed44dc9b615c/L-kernel/src/arch/ArchBoard.ts)、[主线 Arch 接线说明](https://github.com/suanchouweiwo/zhudatuan/blob/e62ad5f5182799caf456561e7309ed44dc9b615c/L-kernel/arch/README.md)。
- [MB 八位码仓库实现](https://github.com/suanchouweiwo/zhudatuan/blob/b72f962c75a02bc4d787e89445109779b197df48/01_core_hexin/services/commerce/src/modules/identity-display/MemberIdentityCodeRepository.ts)、[展示调用](https://github.com/suanchouweiwo/zhudatuan/blob/b72f962c75a02bc4d787e89445109779b197df48/01_core_hexin/services/commerce/src/modules/identity-display/IdentityDisplayPresenter.ts)。
- [主线发布入口说明](https://github.com/suanchouweiwo/zhudatuan/blob/e62ad5f5182799caf456561e7309ed44dc9b615c/02_platform_pingtai/infrastructure/github-actions-runner/README.md)、[GCP 方案](https://github.com/suanchouweiwo/zhudatuan/blob/e62ad5f5182799caf456561e7309ed44dc9b615c/02_platform_pingtai/infrastructure/github-actions-runner/gcp-runner-environment.json)、[实际工作流](https://github.com/suanchouweiwo/zhudatuan/blob/e62ad5f5182799caf456561e7309ed44dc9b615c/.github/workflows/delivery-1-6.yml)。
- [早期来源锁定记录](https://github.com/suanchouweiwo/zhudatuan/blob/b72f962c75a02bc4d787e89445109779b197df48/SOURCE-MANIFEST.md)。其他本地文档在相应章节列明相对仓库根路径。
- Windows 会话“帮我分析 L”：`01a0bc17-a259-7842-83c5-4d13643fd151`；“总结 LK 当前心得”：`01a0c869-dbf0-71a0-abdd-38715f639d95`。
- Mac 定向历史：LK `01a0a792-bffd-7be1-a0f4-bf0a1c88cc7b`；Arch `01a0ae57-7d1b-7db1-9970-4245b1e09e40`；Runner `01a0a7b4-8230-7ff0-8bdf-33bd43be58f2`。只用于追溯所读片段，不代表全部会话全文已覆盖。
- 当前命名与旧尝试结束：本会话 Ethan 在 2026 年 10 月 4 日的明确说明，优先于上述历史来源。

## 十三 会员第一步推进（2026-10-04）

本节是推进事实与缺项记录，不新增规则、契约权威或发布门禁。

部署基线按当前 AGENTS 第六步记录：五目标 Source 为 `15772cdc397b074e704187baa86cb66ef032016a`，不再将第五、六步列作待完成。本次没有重新观察生产，也没有部署下述本地修改。共用核心按桌面 LK 全工作区判断，Commerce 服务、前端与适配均算共用实现，不以是否搬入内部纯规则包计分。

本轮先修复 auth-web 两个实际入口断点：ConsumerIdentityPage 读取邀请链接中的 invite，复用现有 invitations/resolve、registration challenge 和 members 创建操作；普通直接注册继续沿用原付款时手机验证，邀请注册沿用原短信验证。短信挑战识别已有身份时不再要求重设密码，创建请求复用原账号。商城多身份登录将现有会话接口返回的 storefront Membership 列为选项，用户选择后把 Membership 传回同一登录接口；切换手机号或密码取消旧登录请求，切换手机号取消旧邀请验证码请求。运营／会员入口切换保留邀请码。

账号生命周期接入现状：

| 能力 | 共用实现与当前入口 | 本轮状态 |
| --- | --- | --- |
| 直接注册 | RegistrationOperations + ConsumerIdentityPage | 保留现有 L6 注册路径 |
| 邀请注册 | RegistrationOperations / MembershipInvitationOperations + canonicalRegistration | 会员页面本轮补接链接、短信及已有账号分支；L6～L11 父链沿用后台注册实现 |
| 登录／多身份选择 | Identity session/ticket 操作 + canonicalIdentity | 会员页面本轮补接选择；返回资料目前只有 Membership ID，尚缺便于用户辨认的组织／身份名称 |
| 找回密码 | CredentialOperations + ConsumerIdentityPage / OperatorIdentityPage | 已有短信找回入口，本轮未执行真实短信操作 |
| 手机绑定 | MobileWechatOperations 的 mobile challenge/manage | 后端已有；商城个人设置入口未完整接通，不能因注册填了手机号便认定已绑定 |
| 改密 | CredentialOperations 的 password.change | 后端已有；登录后的个人设置入口未完整接通 |
| 停用／恢复 | MembershipInvitationOperations 的 members.manage | 已有 suspended/active/left 状态及会话失效逻辑；left 会结束旧授权，恢复 active 不等于恢复已结束授权 |
| 本人档案 | MemberProfileRepository；公开 WebMemberOperations 经 access.web_member_context | 共用读取已有；商城 mapper 目前仍以 employee_no／Membership ID 填显示字段 |
| MB 身份码 | IdentityDisplayPresenter + MemberIdentityCodeRepository；后台会员目录／详情 | 已有唯一分配与稳定存储；商城本人档案尚未读取展示。Web API 数据库角色使用专用投影，不能直接照搬后台分配查询而宣称接通 |

第一步尚未全部完成：还需接通商城本人档案与同一 MB 展示结果，并在实际服务环境走通注册／邀请、登录、档案和码的短链路。本次本地构建及类型检查不能替代真实短信、会话、数据库与线上业务结果；会员 63 分与继承架构 80 分仍维持各自评估范围，不因部署基线完成或本轮入口修改自动调高。

## 十四 会员短链路接线与四目标发布（2026-10-04）

第十三节是前一轮进度。本轮已将本人档案 `member.profile.read` 接到原 MB 四加四位码。新增 WebMemberIdentityCodeRepository 复用 MemberIdentityCode 的分配函数，数据库适配 `access.web_member_identity_code` 调用既有 `access.web_member_context` 的实际会话投影，读写同一 member_store_segment / member_code_mapping；未另建编码算法或存储，也没有向公开 Web API 角色授予直接读取后台会员表的权限。既有已分配码继续保留。商城 mapper、个人资料和笔记本、平板、移动端页面接入 identityCode 展示，不再把用户 ID 当作工号。

本轮 Source `4e836d4608c5d058dc5b9d4f2a5907013e336281` 已提交并推送到 `codex/lk-login-core`，仅含 15 个本轮功能文件，不含既有 AGENTS、CORE-INSTANCE、原型、报告或测试文件。本轮使用 Runner 1.7 的四目标精确发布：database-migration、web-api、auth-web、storefront，落点均为 zhudatuan-l0，实例输入为原 zhudatuan-l0 发布快照。Control `82baa3a5961e5f74b774cf6363b14b63d0669539`，运行 https://github.com/suanchouweiwo/zhudatuan/actions/runs/37214050171 。当前回执四目标 current 均为本轮 Source，previous 保留；storefront 与 web-api 实际进程 active/running，health ready。公开账号与商城入口 HTTP 200；静态目标和数据库迁移目标回执 health 为 not-checked，不能描述为额外健康检查已通过。

Runner 报告 end-to-end / target-current 为 115369 ms，控制命令返回 135000 ms。四目标 testsMs/typecheckMs 均为 0，没有运行测试或安全扫描。Runner 集中构建、打包、上传并安装，没有本机部署路线。本地 Commerce 类型检查通过；本地商城类型检查仍报告既有 LoginSystem / PasswordPolicy 四处 Buffer.toString 类型问题，本轮没有把它扩大成全库整治。此次未执行真实短信、账号创建、邀请消费或交易，不能以安装成功代替完整业务通过。

账号生命周期的后续接入位置继续按第十三节表格：短信找回已有页面；手机绑定接原 mobile.challenge/manage；改密接原 password.change；停用恢复接原 members.manage。进一步明确两处原实现接线缺口：公开注册服务所选操作尚未含 password.change；mobile.manage 当前调用 requireGovernanceContext，消费者个人绑定入口需要与原 Owner 手机轮换分支分别接好，不能简单将后台调用搬到消费者页面后宣称完成。本轮未修改 Owner、密码、手机号、会员停用状态、旧订单或邀请父链。第二个 L0 与 ST 开店仍属于后续步骤。

## 十五 账号生命周期个人入口收尾（2026-10-05）

已补第十四节的两处接线：公开身份服务选入已有 identity.password.change；mobile.manage 对 storefront 使用现有可选 governance，其他入口仍调用原 requireGovernanceContext，Owner 轮换分支继续按原 isExactOwner 执行。原密码核验、短信挑战、手机号归属、现有会话与账号处理保留，没有新增门禁或审批。没有实际改动任何人的密码、手机号或 Owner。

商城新增一个共用 MemberAccountSettings 面板，并在笔记本两规格、平板和两移动展示页接入。改密复用 password.verify/change，手机号绑定复用 password.verify、mobile.challenge/manage，当前手机验证复用原短信面板的 account 展示用途。改密或手机更换成功后回到未登录状态，用新凭据重新登录。已有找回、多身份、邀请、档案与 MB 显示保持接通；停用／恢复沿原后台 members.manage，不在消费者个人入口开放管理员管理功能。

Source `1c3d23b2e9cfad8e18deef24fcf3a41b76cd90a1`，Control `82baa3a5961e5f74b774cf6363b14b63d0669539`。GitHub Git 推送连接连续失败，后用同一仓库 Git Data API 同步同一代码树并统一提交元数据；本地与远端该分支 HEAD 最终相同。部署仍用最新控制面已有 delivery-dispatch 调用同一 Runner 1.7，未新建发布路线。运行 https://github.com/suanchouweiwo/zhudatuan/actions/runs/37215147136 ，只更新 identity-api / storefront 到 zhudatuan-l0。

回执 state HEALTHY，两目标 current 为本轮 Source，previous 保留，实际进程 active/running、health ready。GitHub Hosted 执行任务约 90 秒，两目标 testsMs/typecheckMs 均为 0，没有测试或扫描。此次直接调用既有 dispatcher，未设置外层计时变量，因此回执 DELIVERY_END_TO_END_MS / DELIVERY_TARGET_CURRENT_MS 为错误的纪元值、DELIVERY_COMMAND_RETURN_MS 为 0，不将其当作耗时；网络重试不计入 90 秒。商城启动第一次连接尚未就绪，第二次正常，最终 health ready，不把保留的 lastError 当作当前失败。

第一步开发接线与上线收尾完成。实际短信发送／消费、真实会员的绑定与改密操作尚未执行，不宣称完整业务实测通过，也不自动调整原分数；真实短信操作需账号本人手机参与。下一业务步骤是第二个 L0 配置复用。
