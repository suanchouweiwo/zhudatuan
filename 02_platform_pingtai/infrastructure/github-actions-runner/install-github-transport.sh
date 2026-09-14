#!/usr/bin/env bash
# Route only GitHub traffic from the two Runner services through the existing
# loopback HTTP proxy. Aliyun metadata, OSS and production traffic stay direct.
set -euo pipefail

readonly EXPECTED_INSTANCE_ID='i-2zeewhay0farxq8lucrc'
readonly BUILD_SERVICE='actions.runner.Ethan7586-zhudatuan.aliyun-staging-zdt-build.service'
readonly BUILD_2_SERVICE='actions.runner.Ethan7586-zhudatuan.aliyun-staging-zdt-build-2.service'
readonly RELEASE_SERVICE='actions.runner.Ethan7586-zhudatuan.aliyun-staging-zdt-release.service'
readonly STANDBY_SERVICE='actions.runner.Ethan7586-zhudatuan.aliyun-staging-zdt-release-standby.service'
readonly NETWORK_ENV='/etc/zdt-runner/github-network.env'
readonly NO_PROXY_VALUE='localhost,127.0.0.1,::1,100.100.100.200,123.57.62.202,123.57.232.253,172.27.70.37,.aliyuncs.com,.hbbtzn.com'
ACTIVE_SERVICES=("$BUILD_SERVICE" "$RELEASE_SERVICE")
ALL_SERVICES=("$BUILD_SERVICE" "$RELEASE_SERVICE" "$STANDBY_SERVICE")
RUNNER_ROOTS=('/opt/actions-runner-build:zdt-build' '/opt/actions-runner-release:zdt-release' '/opt/actions-runner-release-standby:zdt-release-standby')

if [ "$(id -u)" -ne 0 ]; then
  echo 'Run this installer as root on the staging ECS.' >&2
  exit 64
fi
if [[ ! "${ZDT_GITHUB_PROXY_URL:-}" =~ ^http://127\.0\.0\.1:[0-9]{2,5}$ ]]; then
  echo 'ZDT_GITHUB_PROXY_URL must be a loopback HTTP proxy such as http://127.0.0.1:7890.' >&2
  exit 64
fi

metadata_token="$(curl -fsS --max-time 3 -X PUT \
  -H 'X-aliyun-ecs-metadata-token-ttl-seconds: 60' \
  http://100.100.100.200/latest/api/token)"
instance_id="$(curl -fsS --max-time 3 \
  -H "X-aliyun-ecs-metadata-token: ${metadata_token}" \
  http://100.100.100.200/latest/meta-data/instance-id)"
if [ "$instance_id" != "$EXPECTED_INSTANCE_ID" ]; then
  echo "Refusing transport installation on ${instance_id}; expected ${EXPECTED_INSTANCE_ID}." >&2
  exit 64
fi

if systemctl cat "$BUILD_2_SERVICE" >/dev/null 2>&1; then
  ACTIVE_SERVICES+=("$BUILD_2_SERVICE")
  ALL_SERVICES+=("$BUILD_2_SERVICE")
  RUNNER_ROOTS+=('/opt/actions-runner-build-2:zdt-build-2')
fi
for service in "${ALL_SERVICES[@]}"; do systemctl cat "$service" >/dev/null; done
if find /proc/[0-9]*/exe -lname '*/Runner.Worker' -print -quit 2>/dev/null | grep -q .; then
  echo 'A Runner job is active; retry after it finishes.' >&2
  exit 75
fi

for endpoint in https://github.com/ https://api.github.com/rate_limit; do
  curl -fsSL --retry 2 --retry-all-errors --max-time 20 \
    --proxy "$ZDT_GITHUB_PROXY_URL" -o /dev/null "$endpoint"
done
curl -fsSIL --retry 2 --retry-all-errors --max-time 20 \
  --proxy "$ZDT_GITHUB_PROXY_URL" -o /dev/null \
  https://github.com/actions/runner/releases/download/v2.337.0/actions-runner-linux-x64-2.337.0.tar.gz

backup_root="/var/backups/zdt-runner/$(date -u +%Y%m%dT%H%M%SZ)-github-transport"
install -d -m 0700 "$backup_root"
for network_file in /etc/zdt-runner/proxy.env "$NETWORK_ENV"; do
  if [ -f "$network_file" ]; then cp -a "$network_file" "$backup_root/$(basename "$network_file")"; fi
done

write_network_env() {
  local path="$1" tmp
  tmp="$(mktemp "${path}.new.XXXXXX")"
  printf '%s\n' \
    "HTTP_PROXY=${ZDT_GITHUB_PROXY_URL}" "HTTPS_PROXY=${ZDT_GITHUB_PROXY_URL}" \
    "http_proxy=${ZDT_GITHUB_PROXY_URL}" "https_proxy=${ZDT_GITHUB_PROXY_URL}" \
    "NO_PROXY=${NO_PROXY_VALUE}" "no_proxy=${NO_PROXY_VALUE}" \
    'GIT_HTTP_LOW_SPEED_LIMIT=1024' 'GIT_HTTP_LOW_SPEED_TIME=20' > "$tmp"
  install -o root -g root -m 0644 "$tmp" "$path"
  rm -f -- "$tmp"
}

install -d -o root -g root -m 0755 /etc/zdt-runner
write_network_env "$NETWORK_ENV"
for spec in "${RUNNER_ROOTS[@]}"; do
  runner_root="${spec%%:*}"
  runner_user="${spec##*:}"
  if [ -f "$runner_root/.env" ]; then
    cp -a "$runner_root/.env" "$backup_root/$(basename "$runner_root").env"
  fi
  env_tmp="$(mktemp "${runner_root}/.env.new.XXXXXX")"
  if [ -f "$runner_root/.env" ]; then
    grep -Ev '^(HTTP_PROXY|HTTPS_PROXY|http_proxy|https_proxy|NO_PROXY|no_proxy)=' "$runner_root/.env" > "$env_tmp" || true
  fi
  install -o "$runner_user" -g "$runner_user" -m 0600 "$env_tmp" "$runner_root/.env"
  rm -f -- "$env_tmp"
done

for service in "${ALL_SERVICES[@]}"; do
  drop_in="/etc/systemd/system/${service}.d"
  install -d -m 0755 "$drop_in"
  cp -a "$drop_in" "$backup_root/$(basename "$service").d"
  rm -f -- "$drop_in/network.conf"
  umask 022
  printf '%s\n' \
    '[Service]' \
    "EnvironmentFile=${NETWORK_ENV}" \
    > "$drop_in/20-github-transport.conf"
done

systemctl daemon-reload
systemctl restart "${ACTIVE_SERVICES[@]}"
for service in "${ACTIVE_SERVICES[@]}"; do
  systemctl is-active --quiet "$service"
done
if systemctl is-active --quiet "$STANDBY_SERVICE" || systemctl is-enabled --quiet "$STANDBY_SERVICE"; then
  echo 'Cold standby must remain stopped and disabled.' >&2
  exit 1
fi

echo "Runner GitHub transport installed; rollback backup: ${backup_root}"
