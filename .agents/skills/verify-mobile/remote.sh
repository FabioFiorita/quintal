# Source once from the repository root in a dedicated Bash process. Exit to release.
set +x
set -euo pipefail
if [[ ${1:-} != --app || ! ${2:-} =~ ^(tastik|capshug)$ || $# != 2 ]]; then
  echo "Usage: source .agents/skills/verify-mobile/remote.sh --app tastik|capshug" >&2
  exit 2
fi
: "${SIMLOCK_URL:?}" "${SIMLOCK_TOKEN:?}"
[[ $SIMLOCK_URL =~ ^https://[a-zA-Z0-9.-]+/?$ ]] || { echo "Expected an HTTPS Simlock origin." >&2; exit 2; }
export -n SIMLOCK_URL SIMLOCK_TOKEN
unset AGENT_DEVICE_DAEMON_AUTH_TOKEN AGENT_DEVICE_STATE_DIR AGENT_DEVICE_SESSION AGENT_DEVICE_DAEMON_BASE_URL
for tool in node curl jq sha256sum simlock agent-device cloud-install-apk; do
  command -v "$tool" >/dev/null || { echo "Missing $tool" >&2; exit 1; }
done
app=$2
mobile="$PWD/apps/$app/mobile"
test -x "$mobile/node_modules/.bin/expo"
session="verify-$(node -p 'crypto.randomUUID()')"
state=$(mktemp -d)
readonly session state
apk="$state/$app.apk"
connected=
device=
metro=
tunnel=
sl() { SIMLOCK_URL="$SIMLOCK_URL" SIMLOCK_TOKEN="$SIMLOCK_TOKEN" simlock "$@"; }
ad() {
  NODE_USE_ENV_PROXY=1 AGENT_DEVICE_DAEMON_AUTH_TOKEN="$SIMLOCK_TOKEN" \
    agent-device "$@" --session "$session" --state-dir "$state"
}
status_json() {
  printf 'Authorization: Bearer %s\n' "$SIMLOCK_TOKEN" |
    curl -fsS --max-time 10 --proto '=https' -H @- "${SIMLOCK_URL%/}/v1/status"
}
cleanup() {
  set +e
  trap - EXIT INT TERM HUP
  local pid i
  if [[ $1 != 0 ]]; then
    echo "Remote verification stopped for $session." >&2
  fi
  for pid in "${tunnel:-}" "${metro:-}"; do
    [[ -n $pid ]] || continue
    kill -TERM "$pid" 2>/dev/null
    for i in {1..25}; do kill -0 "$pid" 2>/dev/null || break; sleep .2; done
    kill -KILL "$pid" 2>/dev/null
    wait "$pid" 2>/dev/null
  done
  if [[ -z ${connected:-} ]]; then
    rm -rf -- "${state:?}"
    return
  fi
  ad close >/dev/null
  ad disconnect >/dev/null
  if status_json | jq -e --arg r "$session" 'any(.leases[]; .runId == $r)' >/dev/null; then
    sl release --run "$session" >/dev/null
  fi
  for i in {1..20}; do
    if status_json | jq -e --arg r "$session" --arg d "${device:-}" '
      (.leases | type == "array") and (.devices | type == "array") and
      (.leases | all(.runId != $r)) and
      (.devices | all(.id != $d or .state == "deleted"))' >/dev/null; then
      echo "Simlock run $session released. No active device remains for this run."
      rm -rf -- "${state:?}"
      return
    fi
    sleep 2
  done
  echo "Cleanup unconfirmed for $session. Inspect this run only." >&2
  exit 1
}
trap 'cleanup "$?"' EXIT
trap 'exit 130' INT TERM HUP
echo "Starting $app on Simlock run $session"
sl whoami >/dev/null
sha256=$(node tooling/verify/development-apk.ts download "$app" "$apk")
test "$(sha256sum < "$apk" | cut -d' ' -f1)" = "$sha256"
ad connect proxy --daemon-base-url "${SIMLOCK_URL%/}/v1/agent-device" --run-id "$session"
connected=1
ad open --platform android --device "${SIMLOCK_MODEL:-Pixel 8}" --json > "$state/open.json"
match=$(status_json | jq -ce --arg r "$session" '
  [.leases[] | select(.runId == $r)] | if length == 1 then .[0] else error("ambiguous or missing lease") end')
lease=$(jq -er .id <<< "$match")
device=$(jq -er .deviceId <<< "$match")
readonly device lease connected
SIMLOCK_URL="$SIMLOCK_URL" SIMLOCK_TOKEN="$SIMLOCK_TOKEN" \
  cloud-install-apk "$apk" "$sha256" "$session" "$state"
launch=$(node .agents/skills/verify-mobile/cli.ts --app "$app" remote-launch)
port=$(jq -er .port <<< "$launch")
mapfile -t launch_args < <(jq -r '.open[]' <<< "$launch")
reopen() { ad "${launch_args[@]}"; }
(
  cd "$mobile"
  unset CI GH_TOKEN GITHUB_TOKEN NODE_USE_ENV_PROXY SIMLOCK_TOKEN SIMLOCK_URL AGENT_DEVICE_DAEMON_AUTH_TOKEN
  for key in ${!EXPO_PUBLIC_@}; do unset "$key"; done
  export EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 EXPO_NO_DOTENV=1
  exec node_modules/.bin/expo start --dev-client --localhost --port "$port" --max-workers 2
) >"$state/metro.log" 2>&1 &
metro=$!
readonly metro
for i in {1..30}; do
  kill -0 "$metro"
  if curl --noproxy localhost -fs --max-time 3 "http://localhost:$port/status" | grep -q 'packager-status:running'; then
    break
  fi
  sleep 1
done
curl --noproxy localhost -fsS --max-time 3 "http://localhost:$port/status" | grep -q 'packager-status:running'
kill -0 "$metro"
SIMLOCK_URL="$SIMLOCK_URL" SIMLOCK_TOKEN="$SIMLOCK_TOKEN" \
  simlock tunnel reverse "$port:$port" --lease "$lease" >"$state/tunnel.log" 2>&1 &
tunnel=$!
readonly tunnel
for i in {1..30}; do
  kill -0 "$tunnel"
  grep -q "reverse device:$port -> localhost:$port" "$state/tunnel.log" && break
  sleep 1
done
grep -q "reverse device:$port -> localhost:$port" "$state/tunnel.log"
reopen
echo "Use ad snapshot, reopen or exit. Logs are in $state."
