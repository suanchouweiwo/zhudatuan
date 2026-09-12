#!/usr/bin/env bash
set -euo pipefail

mode="${1:-agent}"
repo_root="${2:-$(pwd)}"
node_scope="${3:-all}"
if [[ "$mode" == /* ]]; then
  repo_root="$mode"
  mode=agent
fi
case "$mode" in
  agent-candidate|agent|runtime-candidate|runtime|verify) ;;
  *) printf 'usage: %s [agent-candidate|agent|runtime-candidate|runtime|verify] [repo-root]\n' "$0" >&2; exit 64 ;;
esac
case "$node_scope" in
  all|zhudatuan-l0|hbbtzn-l1) ;;
  *) printf 'unsupported node scope: %s\n' "$node_scope" >&2; exit 64 ;;
esac
[[ "${EUID:-$(id -u)}" -eq 0 ]] || { printf 'AI delivery install requires root\n' >&2; exit 1; }

agent_source="$repo_root/04_tools/release-engine/remote/agent.mjs"
policy_source="$repo_root/02_platform_pingtai/infrastructure/release/zdt-next.remote-policy.json"
unit_source="$repo_root/02_platform_pingtai/infrastructure/zhudatuan/aliyun/systemd"
gateway_source="$repo_root/02_platform_pingtai/config/node-runtime/hbbtzn-l1/api-gateway.Caddyfile"
node --check "$agent_source"
node -e 'const fs=require("node:fs"); const p=JSON.parse(fs.readFileSync(process.argv[1])); if(p.schema!=="ai.delivery.remote-policy.v1"||p.project!=="zdt-next") process.exit(1)' "$policy_source"

if [[ "$mode" == agent-candidate ]]; then
  printf 'AI delivery agent candidate validated without installation, pointer, process, service, or traffic changes: project=zdt-next source=%s\n' "$repo_root"
  exit 0
fi

if [[ "$mode" == verify ]]; then
  cmp -s "$agent_source" /usr/local/lib/ai-delivery/agent.mjs
  cmp -s "$policy_source" /etc/ai-delivery/projects/zdt-next.json
  printf 'AI delivery agent verified: project=zdt-next\n'
  exit 0
fi

install -d -m 0755 \
  /usr/local/lib/ai-delivery \
  /etc/ai-delivery/projects \
  /etc/ai-delivery/candidates \
  /opt/ai-delivery/incoming \
  /opt/ai-delivery/dependency-layers \
  /var/log/ai-delivery
install -m 0755 "$agent_source" /usr/local/lib/ai-delivery/agent.mjs
install -m 0644 "$policy_source" /etc/ai-delivery/projects/zdt-next.json

if [[ "$mode" == agent ]]; then
  printf 'AI delivery agent installed without pointer, process, service, or traffic changes: project=zdt-next\n'
  exit 0
fi

required_pointers=()
units=()
if [[ "$node_scope" == all || "$node_scope" == zhudatuan-l0 ]]; then
  required_pointers+=(
    /opt/sfl/nodes/zhudatuan-l0/targets/storefront/current
    /opt/sfl/nodes/zhudatuan-l0/targets/storefront/runtime
    /opt/sfl/nodes/zhudatuan-l0/targets/identity-api/current
    /opt/sfl/nodes/zhudatuan-l0/targets/identity-notification-jobs/current
    /opt/sfl/nodes/zhudatuan-l0/targets/mall-provisioning-api/current
    /opt/zhudatuan/targets/support-api/current
    /opt/sfl/nodes/zhudatuan-l0/targets/purchase-api/current
    /opt/sfl/nodes/zhudatuan-l0/targets/web-api/current
    /opt/sfl/nodes/zhudatuan-l0/targets/catalog-api/current
    /opt/sfl/nodes/zhudatuan-l0/targets/catalog-jobs/current
    /opt/sfl/nodes/zhudatuan-l0/targets/payment-webhook-api/current
    /opt/sfl/nodes/zhudatuan-l0/targets/payment-jobs/current
  )
  units+=(
    sfl-storefront@.service
    sfl-identity-api@.service
    sfl-identity-notification-jobs@.service
    sfl-mall-provisioning-api@.service
    zhudatuan-console-support.service
    sfl-purchase-api@.service
    sfl-web-api@.service
    sfl-catalog-api@.service
    sfl-catalog-jobs@.service
    sfl-payment-webhook-api@.service
    sfl-payment-jobs@.service
  )
fi
if [[ "$node_scope" == all || "$node_scope" == hbbtzn-l1 ]]; then
  required_pointers+=(
    /opt/sfl/nodes/hbbtzn-l1/targets/storefront/current
    /opt/sfl/nodes/hbbtzn-l1/targets/storefront/runtime
    /opt/sfl/nodes/hbbtzn-l1/targets/auth-web/current
    /opt/sfl/nodes/hbbtzn-l1/targets/console/current
    /opt/sfl/nodes/hbbtzn-l1/targets/identity-api/current
    /opt/sfl/nodes/hbbtzn-l1/targets/identity-notification-jobs/current
    /opt/sfl/nodes/hbbtzn-l1/targets/purchase-api/current
    /opt/sfl/nodes/hbbtzn-l1/targets/web-api/current
    /opt/sfl/nodes/hbbtzn-l1/targets/catalog-api/current
    /opt/sfl/nodes/hbbtzn-l1/targets/catalog-jobs/current
    /opt/sfl/nodes/hbbtzn-l1/targets/payment-webhook-api/current
    /opt/sfl/nodes/hbbtzn-l1/targets/payment-jobs/current
  )
  units+=(
    sfl-api-gateway@.service
    sfl-storefront@.service
    sfl-identity-api@.service
    sfl-identity-notification-jobs@.service
    sfl-purchase-api@.service
    sfl-web-api@.service
    sfl-catalog-api@.service
    sfl-catalog-jobs@.service
    sfl-payment-webhook-api@.service
    sfl-payment-jobs@.service
  )
fi
for pointer in "${required_pointers[@]}"; do
  if [[ -L "$pointer" && -e "$pointer" ]]; then
    target_root="${pointer%/*}"
    target_parent="${target_root%/*}"
    chmod 0755 "$target_parent" "$target_root"
  fi
done

for unit in "${units[@]}"; do install -m 0644 "$unit_source/$unit" "/etc/systemd/system/$unit"; done
if [[ "$node_scope" == hbbtzn-l1 ]]; then
  systemctl unmask sfl-identity-api@hbbtzn-l1.service
  gateway_candidate=/etc/ai-delivery/candidates/hbbtzn-l1.api-gateway.Caddyfile
  install -o root -g zhudatuan -m 0640 "$gateway_source" "$gateway_candidate"
  caddy validate --config "$gateway_candidate" --adapter caddyfile
  printf 'Gateway candidate validated for %s without installation, reload, or traffic changes.\n' "$node_scope"

  if [[ "$mode" == runtime ]]; then
    gateway_active=/opt/sfl/nodes/hbbtzn-l1/runtime/api-gateway.Caddyfile
    gateway_unit=sfl-api-gateway@hbbtzn-l1.service
    rollback_dir="/opt/ai-delivery/rollback/zdt-next/$(date -u +%Y%m%dT%H%M%SZ)-hbbtzn-l1-api-gateway"
    install -d -m 0750 "$(dirname "$gateway_active")" "$rollback_dir"
    if [[ -f "$gateway_active" ]] && cmp -s "$gateway_active" "$gateway_candidate"; then
      printf 'Gateway runtime already current: status=noop\n'
    else
      if [[ -f "$gateway_active" ]]; then cp -a "$gateway_active" "$rollback_dir/api-gateway.Caddyfile"; fi
      install -o root -g zhudatuan -m 0640 "$gateway_candidate" "$gateway_active"
      if ! systemctl restart "$gateway_unit" \
        || ! systemctl is-active --quiet "$gateway_unit" \
        || ! curl --noproxy '*' -kfsS --max-time 10 --resolve api.hbbtzn.com:4430:127.0.0.1 https://api.hbbtzn.com:4430/health/gateway >/dev/null; then
        if [[ -f "$rollback_dir/api-gateway.Caddyfile" ]]; then
          cp -a "$rollback_dir/api-gateway.Caddyfile" "$gateway_active"
          systemctl restart "$gateway_unit" || true
        fi
        printf 'Gateway runtime failed health verification and the previous config was restored when available.\n' >&2
        exit 1
      fi
      printf 'Gateway runtime activated: status=success rollback=%s\n' "$rollback_dir"
    fi
  fi
fi
if [[ "$node_scope" == all || "$node_scope" == zhudatuan-l0 ]]; then
  install -m 0644 "$repo_root/02_platform_pingtai/infrastructure/zhudatuan/aliyun/ecosystem.config.cjs" /etc/ai-delivery/candidates/zdt-next.ecosystem.config.cjs
fi
systemctl daemon-reload
if [[ "$mode" == runtime ]]; then
  printf 'Runtime definitions and gateway runtime installed for %s.\n' "$node_scope"
else
  printf 'Runtime definitions installed for %s; no service was restarted and no traffic was switched.\n' "$node_scope"
fi
if [[ "$node_scope" == all || "$node_scope" == zhudatuan-l0 ]]; then
  printf 'The PM2 storefront candidate remains inactive at /etc/ai-delivery/candidates/zdt-next.ecosystem.config.cjs.\n'
fi
