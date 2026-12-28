import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { temporaryFolder } from "@porcelain/daemon/testing";
import { expect, test } from "vitest";
import { backgroundService, launchAgent, systemdUnit } from "../src/service.ts";

const name = "com.example.porcelain.daemon";
const definition = {
  program: ["/Applications/Porcelain 2.app/Contents/MacOS/Porcelain 2", "/app/daemon.mjs"],
  environment: { PATH: "/opt/bin:/usr/bin", PORCELAIN_DATA_DIR: '/home/Ana & "co"/100%/$data' },
  log: "/home/ana/daemon.log",
};

test("writes a LaunchAgent that starts at login and restarts only after a crash", () => {
  const plist = launchAgent({ ...definition, name });
  expect(plist).toContain(`<key>Label</key>
    <string>${name}</string>`);
  expect(plist).toContain(`<array>
      <string>/Applications/Porcelain 2.app/Contents/MacOS/Porcelain 2</string>
      <string>/app/daemon.mjs</string>
    </array>`);
  expect(plist).toContain('<string>/home/Ana &amp; "co"/100%/$data</string>');
  expect(plist).toMatch(/<key>RunAtLoad<\/key>\s*<true\/>/);
  expect(plist).toMatch(/<key>SuccessfulExit<\/key>\s*<false\/>/);
});

test("writes a systemd unit whose paths keep their spaces, quotes and signs", () => {
  const unit = systemdUnit({ ...definition, name });
  expect(unit).toContain(
    'ExecStart="/Applications/Porcelain 2.app/Contents/MacOS/Porcelain 2" "/app/daemon.mjs"\n',
  );
  expect(unit).toContain(
    String.raw`Environment="PORCELAIN_DATA_DIR=/home/Ana & \"co\"/100%%/$data"`,
  );
  expect(unit).toContain("Restart=on-failure\n");
  expect(unit).toContain("WantedBy=default.target\n");
});

function serviceOn(platform: NodeJS.Platform) {
  const home = temporaryFolder();
  const ran: string[] = [];
  let loaded = false;
  let version = "1";
  const service = backgroundService({
    platform,
    home,
    uid: 501,
    name,
    define: async () => ({ ...definition, environment: { version } }),
    async listening(begin) {
      await begin();
    },
    async run(command, args) {
      const line = [command, ...args].join(" ");
      ran.push(line);
      if (/bootstrap|enable --now/.test(line)) loaded = true;
      if (/bootout|disable --now/.test(line)) loaded = false;
      if (/print|is-active/.test(line) && !loaded) throw new Error("not loaded");
    },
  });
  return { home, service, ran, update: () => (version = "2") };
}

const managers = [
  {
    platform: "darwin",
    file: `Library/LaunchAgents/${name}.plist`,
    on: `launchctl bootstrap gui/501 HOME/Library/LaunchAgents/${name}.plist`,
    off: `launchctl bootout gui/501/${name}`,
  },
  {
    platform: "linux",
    file: `.config/systemd/user/${name}.service`,
    on: `systemctl --user enable --now ${name}.service`,
    off: `systemctl --user disable --now ${name}.service`,
  },
] as const;

test.for(managers)("installs and removes the service on $platform", async (manager) => {
  const { home, service, ran, update } = serviceOn(manager.platform);
  const file = join(home, manager.file);

  await service.stop();
  expect(ran).toEqual([]);

  await service.start();
  expect(ran).toContain(manager.on.replace("HOME", home));
  expect(readFileSync(file, "utf8")).toContain("daemon.mjs");
  expect(await service.isRunning()).toBe(true);
  update();
  expect(await service.isRunning()).toBe(false);

  await service.stop();
  expect(ran).toContain(manager.off);
  expect(existsSync(file)).toBe(false);
  expect(await service.isRunning()).toBe(false);
});
