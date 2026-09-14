# GitHub Actions Runner（1.3.2 阿里云版）

1.3.2 是发布协议版本；“第三批”只是 202 Runner 的实施批次。第三批曾达到 1 个 Build、1 个 Release、1 个停止的 Release 冷备并成功发布，但不等于完整 Runner 架构已经验收。

Prepare 当前默认使用 GitHub 标准托管 `ubuntu-24.04`；可显式设置 `ZDT_PREPARE_RUNNER=aliyun` 选择北京 ECS Build Runner。两种构建使用同一工作流、Node 22.22.0、npm 10.9.4、双冷构建及 OSS 证据；GitHub 构建没有生产 SSH 权限，失败后停止，不自动封板或部署。Seal、候选验证、Release 与 Deploy 始终只走阿里云 Release Runner。

## 权威拓扑

GitHub 只负责任务调度与可追踪记录。业务源码 SHA 与最新 `zdt-next` 发布控制面 SHA 分开保留；Prepare 产出不可变 OSS 制品和回执，Release 只获取已封板制品并调用 253 的既有 Agent 做原子切换与健康检查，253 永不构建。

202（4 vCPU、约 8 GiB）上的目标进程拓扑：

- `aliyun-staging-zdt-build`：`zdt-build` 用户，`/opt/actions-runner-build`。
- `aliyun-staging-zdt-build-2`：`zdt-build-2` 用户，`/opt/actions-runner-build-2`。
- `aliyun-staging-zdt-release`：`zdt-release` 用户，`/opt/actions-runner-release`。
- `aliyun-staging-zdt-release-standby`：`zdt-release-standby` 用户，`/opt/actions-runner-release-standby`，正常必须 offline。

两个 Build 是两个独立执行槽，不是两台 ECS。实测单个 Build service 历史内存峰值约 5.34 GiB，因此两个重构建不得直接并跑：两服务共用 `zdt-build.slice`（3.5 CPU、6.8 GiB 硬上限），Prepare 的两次独立冷构建持有 `/run/lock/zdt-build/heavy.lock`。第二槽用于并行检出、计划、依赖下载和轻任务；每个 Prepare 内的 cold-a/cold-b 保持独立且串行。

Release 与 Build 使用不同用户、0700 根目录和不同 GitHub secret 注入面。Build 工作流不得读取生产 SSH 私钥；旧 affected-quality 通道不再在 Build runner 上安装 Agent 或连接 253。标签是调度条件，不是权限边界。

同机 Release 冷备只覆盖 Runner 进程或安装损坏，不能覆盖 202 整机故障。202 整机离线时，生产 Release 不可用，必须明确报告。

## 通信边界

Runner 服务从 systemd 启动时只读取 `/etc/zdt-runner/github-network.env`。`17897` 是 sing-box 内部自动路由的备用/诊断监听，不得写入 Runner 环境；`17899` 是固定 `hy2-us` 路由，也是唯一现役 GitHub 代理入口。Runner 根目录 `.env` 不保存代理变量，service drop-in 只引用这一份权威文件。两个端口都只允许监听 `127.0.0.1`。

`NO_PROXY` 固定包含 ECS 元数据、202、253、VPC 地址、`.aliyuncs.com` 和业务域名，OSS、阿里云内网与生产流量直连。Git 传输连续 20 秒低于 1 KiB/s 时失败并进入有限重试；不得关闭 TLS 校验或开放公网代理。

## 调度、去重与乱序

- 相同 source/target 的 Prepare 使用同一 concurrency key；在安装依赖前查询完整 OSS release index，命中且目标节点可用时直接复用，不重复构建。不同平台生成不同摘要时仍由 OSS 不可变写入拒绝，不能覆盖旧索引。
- Deploy 不使用会替换较早 pending 的 GitHub concurrency 组。专用单 Release 槽负责排队，远端目标锁负责互斥。
- 候选 seal 记录封板时的 current 指针与 source SHA；切换只能调用 sealed-candidate 路径并在远端锁内重验。较旧候选晚到会以 `CANDIDATE_SEAL_CURRENT_CHANGED` 失败，不能覆盖较新版本；禁止绕过 seal 使用 direct 路径。
- 本机入口按 dispatch 前的 run id 查找新任务，避免相同标题的并发会话误认旧 run。失败、重试与成功回执按 GitHub run id/attempt 写入 OSS。

## 启动与证据优化

正式 Prepare/Deploy 不再使用远程 `actions/checkout`、`actions/setup-node` 或 `actions/upload-artifact`。Runner 使用本地已校验的 Node 22.22.0/npm 10.9.4 工具缓存，原生 Git 以临时 extraheader 精确检出，结束前删除凭据；清理仅允许各 Runner 的固定 `GITHUB_WORKSPACE`。原始 JSON 证据以内容摘要和 run id/attempt 写入不可变 OSS。

Build 用户各自复用自己的 npm 下载缓存，但 `node_modules`、release state 和构建输出按任务隔离；缓存不具备制品或身份权威。两次冷构建继续要求两个空 state root、两个 package cache miss 和字节一致性证明。

## 操作

只读查看 GitHub 登记状态：

```text
bash 02_platform_pingtai/infrastructure/github-actions-runner/runner-fleet-status.sh
```

首次安装第二 Build 槽需要一次短期 `RUNNER_REGISTRATION_TOKEN`：

```text
sudo ZDT_GITHUB_PROXY_URL=http://127.0.0.1:17899 RUNNER_REGISTRATION_TOKEN=... \
  bash 02_platform_pingtai/infrastructure/github-actions-runner/install-build-slot-2.sh
sudo bash 02_platform_pingtai/infrastructure/github-actions-runner/install-build-capacity-policy.sh
```

网络配置只在所有 Runner idle 时应用：

```text
sudo ZDT_GITHUB_PROXY_URL=http://127.0.0.1:17899 \
  bash 02_platform_pingtai/infrastructure/github-actions-runner/install-github-transport.sh
```

Release 主备切换仍只允许 `switch-release-runner.sh primary|standby`。正式 Prepare/Deploy 仅调用系统级 `zdt-delivery`；历史 workflow 不是执行入口。

回退第二 Build：停止并禁用 `actions.runner.Ethan7586-zhudatuan.aliyun-staging-zdt-build-2.service`，再删除两个 Build service 的 `30-build-capacity.conf`、`/etc/systemd/system/zdt-build.slice` 和 `/etc/tmpfiles.d/zdt-build-lock.conf`，执行 `systemctl daemon-reload` 后只重启 Build 服务。网络回退则恢复对应 service drop-in 的操作前副本并重启 Runner；不得触碰 sing-box、OSS、253 或生产指针。
