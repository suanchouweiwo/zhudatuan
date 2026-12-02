# 生产边缘 Caddy 配置（zhudatuan-l0）

本文件说明 210 服务器 `/etc/caddy/Caddyfile` 怎么来的、怎么重生成、重生成后会和现在差什么。
它只记录事实与命令，不是门禁。

## 1. 生成器

`04_tools/scripts/release/generate-sfl-node-gateway.mjs`（输出到 stdout）。

生产用的完整命令（端口按 210 上实际 `reverse_proxy` 端口还原）：

```bash
node 04_tools/scripts/release/generate-sfl-node-gateway.mjs \
  --manifest 02_platform_pingtai/config/node-manifests/zhudatuan-l0.json \
  --declaration 02_platform_pingtai/config/sfl-node-registry.declaration.json \
  --node-root /opt/sfl/nodes/zhudatuan-l0 \
  --targets-root /opt/zhudatuan/targets \
  --gateway-port 8443 \
  --storefront-port 3000 --identity-port 4321 --web-port 4322 \
  --purchase-port 4323 --support-port 4324 --provisioning-port 4325 \
  --webhook-port 4326 --catalog-port 4330 \
  --public-https --http-port 8081 --https-port 8443 \
  --bind '127.0.0.1 172.30.0.1' \
  --acme-http-hosts 'internal.zhudatuan.com,www.zhudatuan.com,zhudatuan.com' \
  > /tmp/Caddyfile.candidate
```

参数含义：

| 参数 | 作用 |
|---|---|
| `--public-https` | 生成公网站点段（多域名一个 site block），而不是回环网关 |
| `--http-port` / `--https-port` | 写入全局 `http_port` / `https_port`。**必须写 https_port 8443**：443 被 docker-proxy（Traefik）占用，Caddy 抢 443 会启动失败 |
| `--bind` | 站点段 `bind`，让 Caddy 同时监听回环与 Traefik 容器网桥地址 |
| `--acme-http-hosts` | 追加 `http://<hosts> { bind 127.0.0.1 }` 段并写入 `auto_https disable_redirects`；只允许 manifest 里存在的域名 |

## 2. 为什么需要这些参数

210 的实际拓扑：公网 80 由 nginx 接（ACME 挑战转发到 Caddy `127.0.0.1:8081`），公网 443 由
NetBird Traefik 容器接（按 SNI 转发到 Caddy `172.30.0.1:8443`）。所以 Caddy 不能直接监听 80/443。
这些全局项原先是在服务器上手工补的，重生成会丢；现在由生成器参数表达。

## 3. 现状（2026-12-02 实测）

`/etc/caddy/Caddyfile` 头部 `# Generated from manifest:zhudatuan:l0:v1 (sha256:eb9ae4de…)`。
用上面的命令按当前 manifest 重新生成，与生产只差三处：

| 差异 | 生产现状 | 重新生成后 |
|---|---|---|
| manifest 摘要 | `eb9ae4de…`（旧） | `a6b9275c…`（当前） |
| 域名 | 9 个，含 `beta` / `h5` / `mini` | 6 个，只剩 manifest 里的域名 |
| 采购写路由 | `/api/v1/checkouts/quotes /api/v1/orders /api/v1/payments/intents` | 多一条 `/api/v1/orders/*/aftersales` |
| ACME HTTP 段 | `http://internal…, http://http://beta…, http://h5…, http://mini…`（含拼写错误的地址） | 只列 manifest 内域名 |

`beta` / `h5` / `mini` 在 Cloudflare 已无 A 记录，Caddy 会一直重试签发并在日志里刷
`no solvers available for remaining challenges`（每 30 分钟一轮，`attempt` 已到 9）。

## 4. 应用流程（不盲覆盖）

```bash
# 1) 生成候选
ssh aliyun-210 'node … > /tmp/Caddyfile.candidate'   # 或在仓库本机生成后 scp
# 2) 校验语法
caddy validate --config /tmp/Caddyfile.candidate
# 3) 与线上对比，确认只差预期项
diff /etc/caddy/Caddyfile /tmp/Caddyfile.candidate
# 4) 备份 + 安装 + reload
cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak-$(date +%Y%m%d-%H%M)
install -m 0644 /tmp/Caddyfile.candidate /etc/caddy/Caddyfile
systemctl reload caddy
# 5) 验收
npm run check:post-deploy -- --ip 47.111.123.210
```

注意：如果只是想清掉死域名，第 3 步会看到 `/orders/*/aftersales` 也会被加上——那是当前生成器
的路由，不是这次清理的目标。需要保留旧路由时，先改生成器再生成，不要手工改出来。

## 5. 边缘 relay 容器

公网 443 不在 Caddy 手里：`netbird-traefik` 按 SNI 把连接交给两个 relay 容器，relay 再把
TCP 原样转发到 Caddy 的 `172.30.0.1:8443`。两个容器原先都是手工 `docker run` 出来的，
现在定义收进仓库：

| 文件 | 作用 |
|---|---|
| `edge/tls-relay.mjs` | 与 `/opt/sfl/bin/tls-relay.mjs` 同源的 TCP relay 脚本 |
| `edge/ingress.compose.yml` | 两个容器的镜像、命令、挂载、Traefik label、`wave_netbird` 网络 |

重建方式（服务器上，幂等）：

```bash
install -m 0900 edge/tls-relay.mjs /opt/sfl/bin/tls-relay.mjs
cd /opt/sfl/bin && docker compose -f ingress.compose.yml up -d
```

注意：`docker compose up` 不会因为 label 变化自动重建已存在容器，label 有改动时要
`docker compose up -d --force-recreate`，且一次只动一个容器，避免两个 relay 同时中断。

## 6. 其他已知手工项

| 项 | 位置 |
|---|---|
| nginx ACME 转发（80 → 127.0.0.1:8081） | `/etc/nginx/sites-enabled/acme-passthrough` |
| internal 域名 relay 容器 | `lk-zhudatuan-internal-ingress`（定义见 `edge/ingress.compose.yml`） |
| Swap / swappiness | `/swapfile`、`/etc/fstab`、`/etc/sysctl.d/99-swap.conf` |
