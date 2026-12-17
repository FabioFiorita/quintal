import { EventEmitter } from "node:events";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { AppUpdateState } from "@tastik/contracts/desktop";
import semver from "semver";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { releaseTag } from "@tastik/contracts/releases";
import { startUpdateChecks } from "../src/update-scheduler.mjs";
import { appUpdates, channelFile, type Updater } from "../src/updates.mjs";

interface Release {
  tag_name: string;
  draft?: boolean;
  prerelease?: boolean;
  files?: string[];
}

let server: Server;
let origin: string;
let pages: Release[][];
let listStatus: number;
let listRequests: number;

function release(tag: string, files = ["latest-mac.yml", "latest-linux.yml"]): Release {
  return { tag_name: tag, files };
}

beforeEach(async () => {
  pages = [];
  listStatus = 200;
  listRequests = 0;
  server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", origin);
    if (url.pathname === "/releases") {
      listRequests += 1;
      const page = Number(url.searchParams.get("page") ?? "1");
      const next = page < pages.length ? `<${origin}/releases?page=${page + 1}>; rel="next"` : "";
      response.writeHead(listStatus, { "content-type": "application/json", link: next });
      response.end(
        JSON.stringify(
          (pages[page - 1] ?? []).map(({ tag_name, draft = false, prerelease = false, files }) => ({
            tag_name,
            draft,
            prerelease,
            assets: (files ?? []).map((name) => ({
              name,
              browser_download_url: `${origin}/download/${tag_name}/${name}`,
            })),
          })),
        ),
      );
      return;
    }
    const download = url.pathname.match(/^\/download\/[a-z]+-v([^/]+)\/(?:latest|beta)-mac\.yml$/);
    if (download) {
      response.end(`version: ${download[1]}\nfiles:\n  - url: Tastik-${download[1]}-mac.zip\n`);
      return;
    }
    response.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(() => new Promise((resolve) => server.close(resolve)));

function genericFeedUpdater(running: string) {
  const events = new EventEmitter();
  const calls = { feeds: [] as string[], downloads: 0, installs: 0 };
  let download = (): Promise<unknown> => {
    events.emit("update-downloaded");
    return Promise.resolve([]);
  };
  let channel = "latest";
  const success = download;
  const updater: Updater = {
    setFeedURL: ({ url, channel: name }) => {
      channel = name;
      calls.feeds.push(url);
    },
    checkForUpdates: async () => {
      const feed = calls.feeds.at(-1);
      if (feed === undefined) throw new Error("No feed was set.");
      const response = await fetch(new URL(`${channel}-mac.yml`, feed));
      if (!response.ok) throw new Error(`Cannot find ${channel}-mac.yml: ${response.status}`);
      const version = (await response.text()).match(/^version: (.+)$/m)?.[1] ?? "";
      return { isUpdateAvailable: semver.gt(version, running), updateInfo: { version } };
    },
    downloadUpdate: () => {
      calls.downloads += 1;
      const attempt = download;
      download = success;
      return attempt();
    },
    quitAndInstall: () => {
      calls.installs += 1;
    },
    on: (event, listener) => events.on(event, listener),
  };
  return {
    updater,
    events,
    calls,
    failDownload: () => {
      download = () => Promise.reject(new Error("The connection dropped."));
    },
    refuseInstall: () => {
      download = () => {
        events.emit("update-downloaded");
        return Promise.reject(new Error("The app is on a read-only volume."));
      };
    },
  };
}

function open(running = "5.0.0", { feed = true }: { feed?: boolean } = {}) {
  const states: AppUpdateState[] = [];
  const fake = genericFeedUpdater(running);
  const updates = appUpdates({
    feed: feed
      ? { updater: fake.updater, releases: `${origin}/releases`, channel: "latest-mac.yml" }
      : undefined,
    running,
    fetch: (url, init) => fetch(url, init),
    receive: (state) => states.push(state),
  });
  return { updates, states, ...fake };
}

test("ignores a newer release of another product, even the one GitHub marks Latest", async () => {
  pages = [[release("capshug-v9.9.9"), release(releaseTag("5.0.0"))]];
  const { updates, states, calls } = open("5.0.0");
  expect(updates.read()).toEqual({ status: "idle" });
  await updates.check();
  expect(states).toEqual([{ status: "checking" }, { status: "current" }]);
  expect(calls.feeds).toEqual([]);
});

test("stages a newer Tastik release found under another product's newer release", async () => {
  pages = [[release("capshug-v9.9.9"), release(releaseTag("5.0.1")), release(releaseTag("5.0.0"))]];
  const { updates, states, calls } = open("5.0.0");
  await updates.check();
  expect(calls.downloads).toBe(1);
  expect(states.at(-1)).toEqual({ status: "ready", version: "5.0.1" });
  expect(calls.feeds).toEqual([`${origin}/download/tastik-v5.0.1/`]);
  expect(calls.installs).toBe(0);
});

test("keeps looking past a full page of other products' releases", async () => {
  pages = [
    Array.from({ length: 100 }, (_, index) => release(`capshug-v6.0.${100 - index}`)),
    [release(releaseTag("5.0.1"))],
  ];
  const { updates, states } = open("5.0.0");
  await updates.check();
  expect(states.at(-1)).toEqual({ status: "ready", version: "5.0.1" });
  expect(listRequests).toBe(2);
});

test("skips drafts, prereleases and Tastik releases without this platform's update file", async () => {
  pages = [
    [
      { ...release(releaseTag("5.3.0")), draft: true },
      { ...release(releaseTag("5.2.0")), prerelease: true },
      release(releaseTag("5.1.1-beta.1")),
      release(releaseTag("5.1.0"), ["Tastik-5.1.0.ipa"]),
      release(releaseTag("5.0.2")),
      release("tastik-vnext"),
    ],
  ];
  const { updates, states, calls } = open("5.0.0");
  await updates.check();
  expect(states.at(-1)).toEqual({ status: "ready", version: "5.0.2" });
  expect(calls.feeds).toEqual([`${origin}/download/tastik-v5.0.2/`]);
});

test("says it is up to date when the newest Tastik release is the running one", async () => {
  pages = [[release(releaseTag("5.0.0")), release(releaseTag("4.9.0"))]];
  const { updates, states } = open("5.0.0");
  await updates.check();
  expect(states).toEqual([{ status: "checking" }, { status: "current" }]);
});

test("stays unavailable without a feed, and never asks GitHub", async () => {
  pages = [[release(releaseTag("5.0.1"))]];
  const { updates, states } = open("5.0.0", { feed: false });
  expect(updates.read()).toEqual({ status: "unavailable" });
  await updates.check();
  await updates.install();
  expect(updates.read()).toEqual({ status: "unavailable" });
  expect(states).toEqual([]);
  expect(listRequests).toBe(0);
});

test("ends a failed check in failed, and the next check starts over", async () => {
  pages = [[release(releaseTag("5.0.1"))]];
  listStatus = 403;
  const { updates, states } = open("5.0.0");
  await updates.check();
  expect(states).toEqual([{ status: "checking" }, { status: "failed", step: "check" }]);
  listStatus = 200;
  await updates.check();
  expect(states.at(-1)).toEqual({ status: "ready", version: "5.0.1" });
});

test("only restarts on request", async () => {
  pages = [[release(releaseTag("5.0.1"))]];
  const { updates, states, calls } = open("5.0.0");
  await updates.install();
  expect(calls.downloads).toBe(0);
  await updates.check();
  await updates.install();
  expect(states.slice(1)).toEqual([
    { status: "downloading", version: "5.0.1" },
    { status: "ready", version: "5.0.1" },
    { status: "restarting", version: "5.0.1" },
  ]);
  expect(calls.installs).toBe(1);
});

test("ends a failed download in failed without installing, and a new check offers it again", async () => {
  pages = [[release(releaseTag("5.0.1"))]];
  const { updates, states, calls, failDownload } = open("5.0.0");
  failDownload();
  await updates.check();
  await updates.install();
  expect(states.slice(1)).toEqual([
    { status: "downloading", version: "5.0.1" },
    { status: "failed", step: "download" },
  ]);
  expect(calls.installs).toBe(0);
  await updates.check();
  expect(states.at(-1)).toEqual({ status: "ready", version: "5.0.1" });
});

test("says the update didn't install when the installer refuses it while restarting", async () => {
  pages = [[release(releaseTag("5.0.1"))]];
  const { updates, events } = open("5.0.0");
  await updates.check();
  await updates.install();
  events.emit("error", new Error("Code signature did not match."));
  expect(updates.read()).toEqual({ status: "failed", step: "install" });
});

test("says the update didn't install when the installer refuses a downloaded update, and rechecks on retry", async () => {
  pages = [[release(releaseTag("5.0.1"))]];
  const { updates, states, calls, refuseInstall } = open("5.0.0");
  refuseInstall();
  await updates.check();
  expect(states.slice(1)).toEqual([
    { status: "downloading", version: "5.0.1" },
    { status: "failed", step: "install" },
  ]);
  expect(calls.installs).toBe(0);
  const listed = listRequests;
  await updates.check();
  expect(calls.downloads).toBe(2);
  expect(calls.feeds).toHaveLength(2);
  expect(listRequests).toBe(listed + 1);
  expect(states.at(-2)).toEqual({ status: "downloading", version: "5.0.1" });
});

test("checks on launch and every six hours until quit", () => {
  vi.useFakeTimers();
  try {
    const check = vi.fn(async () => {});
    const stop = startUpdateChecks(check);
    expect(check).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(6 * 60 * 60 * 1000);
    expect(check).toHaveBeenCalledTimes(2);
    stop();
    vi.advanceTimersByTime(6 * 60 * 60 * 1000);
    expect(check).toHaveBeenCalledTimes(2);
  } finally {
    vi.useRealTimers();
  }
});

test("does not overlap checks or replace a staged update", async () => {
  pages = [[release(releaseTag("5.0.1"))]];
  const { updates, calls } = open();
  await Promise.all([updates.check(), updates.check()]);
  await updates.check();
  expect(listRequests).toBe(1);
  expect(calls.downloads).toBe(1);
  expect(calls.installs).toBe(0);
});

test("refuses metadata for a different release", async () => {
  pages = [[release(releaseTag("5.0.1"))]];
  const { updates, calls, updater } = open();
  updater.checkForUpdates = async () => ({
    isUpdateAvailable: true,
    updateInfo: { version: "6.0.0-beta.1" },
  });
  await updates.check();
  expect(updates.read()).toEqual({ status: "failed", step: "check" });
  expect(calls.downloads).toBe(0);
});

test("only beta builds follow numbered beta releases and they graduate to stable", async () => {
  const beta = (version: string) => ({
    ...release(releaseTag(version), ["beta-mac.yml"]),
    prerelease: true,
  });
  pages = [
    [
      beta("5.0.0-beta.10"),
      beta("5.0.0-beta.9"),
      beta("6.0.0-rc.1"),
      beta("6.0.0-beta.0"),
      { ...beta("7.0.0-beta.1"), draft: true },
    ],
  ];
  const stable = open("4.9.0");
  await stable.updates.check();
  expect(stable.calls.downloads).toBe(0);
  const older = open("5.0.0-beta.9");
  await older.updates.check();
  expect(older.updates.read()).toEqual({ status: "ready", version: "5.0.0-beta.10" });
  const current = open("5.0.0-beta.10");
  await current.updates.check();
  expect(current.calls.downloads).toBe(0);
  pages[0]?.push(release("tastik-v5.0.0"));
  await current.updates.check();
  expect(current.updates.read()).toEqual({ status: "ready", version: "5.0.0" });
});

test("reads the Mac update file on a Mac and the AppImage one on Linux", () => {
  expect(channelFile("darwin", "arm64")).toBe("latest-mac.yml");
  expect(channelFile("darwin", "x64")).toBe("latest-mac.yml");
  expect(channelFile("linux", "x64")).toBe("latest-linux.yml");
  expect(channelFile("linux", "arm64")).toBe("latest-linux-arm64.yml");
  expect(channelFile("win32", "x64")).toBeUndefined();
});
