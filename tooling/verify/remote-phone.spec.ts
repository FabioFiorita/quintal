import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

import { checkLease } from "../../.agents/skills/verify-mobile/lease.ts";

test("a competing lease does not affect selection or device deletion", () => {
  const other = { runId: "other", id: "theirs", deviceId: "another" };
  const mine = { runId: "verify-own", id: "mine", deviceId: "ours" };
  const status = { leases: [other, mine], devices: [{ id: "ours", state: "leased" }] };
  expect(checkLease(status, "identify", mine.runId)).toBe("mine ours");
  expect(checkLease(status, "active", mine.runId)).toBe(true);
  status.leases = [other];
  expect(checkLease(status, "active", mine.runId)).toBe(false);
  expect(checkLease(status, "released", mine.runId, mine.deviceId)).toBe(false);
  status.devices = [
    { id: "ours", state: "deleted" },
    { id: "another", state: "leased" },
  ];
  expect(checkLease(status, "released", mine.runId, mine.deviceId)).toBe(true);
});

const skill = join(import.meta.dirname, "../../.agents/skills/verify-mobile");

test("a failed install releases only this remote run and preserves the failure", () => {
  const cwd = mkdtempSync(join(tmpdir(), "remote-phone-"));
  try {
    const bin = join(cwd, "apps/tastik/mobile/node_modules/.bin");
    mkdirSync(bin, { recursive: true });
    writeFileSync(join(bin, "expo"), "", { mode: 0o700 });
    const result = spawnSync(
      "bash",
      [
        "-c",
        `
      node() {
        if [[ $1 == -p ]]; then echo own; return; fi
        if [[ $1 == */lease.ts ]]; then command node "$@"; return $?; fi
        : > "$4"
        sha256sum < "$4" | cut -d' ' -f1
      }
      simlock() {
        if [[ $1 == whoami ]]; then return; fi
        echo "$*" >&2
        released=yes
      }
      agent-device() { echo "$1" >&2; }
      cloud-install-apk() { echo "install $lease" >&2; return 42; }
      curl() {
        cat >/dev/null
        if [[ -v released ]]; then
          echo '{"leases":[{"runId":"other"}],"devices":[{"id":"ours","state":"deleted"}]}'
        else
          echo '{"leases":[{"runId":"other"},{"runId":"verify-own","deviceId":"ours","id":"mine"}]}'
        fi
      }
      sleep() { exit 1; }
      source "$1" --app tastik
    `,
        "test",
        join(skill, "remote.sh"),
      ],
      {
        cwd,
        env: {
          PATH: process.env.PATH,
          TMPDIR: cwd,
          SIMLOCK_URL: "https://example.invalid",
          SIMLOCK_TOKEN: "fixture",
        },
        encoding: "utf8",
      },
    );
    if (result.error) throw result.error;
    expect(result.status, result.stderr).toBe(42);
    expect(result.stderr).toContain("install mine");
    expect(result.stderr).toContain("close\ndisconnect\nrelease --run verify-own\n");
    expect(readdirSync(cwd)).toEqual(["apps"]);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
