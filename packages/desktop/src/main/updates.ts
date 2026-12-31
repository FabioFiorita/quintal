import semver from "semver";
import { macUpdateFile, releasesSchema, type ProductReleases } from "../contracts/releases.ts";
import type { DesktopSettings } from "../contracts/settings.ts";
import type { AppUpdateState } from "../contracts/updates.ts";

export function updateFileFor(platform: NodeJS.Platform, arch: string) {
  if (platform === "darwin") return macUpdateFile;
  if (platform === "linux") return arch === "x64" ? "latest-linux.yml" : `latest-linux-${arch}.yml`;
  return undefined;
}

const mostPages = 10;

const nextPage = (link: string | null) => link?.match(/<([^>]+)>;\s*rel="next"/)?.[1];

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface Updater {
  setFeedURL(options: { provider: "generic"; url: string; channel: string }): void;
  checkForUpdates(): Promise<{
    isUpdateAvailable: boolean;
    updateInfo: { version: string };
  } | null>;
  downloadUpdate(): Promise<unknown>;
  quitAndInstall(): void;
  on(event: "error" | "update-downloaded", listener: (error: Error) => void): unknown;
}

export interface Feed {
  readonly updater: Updater;
  readonly from: NonNullable<DesktopSettings["updates"]>["from"];
  readonly updateFile: string;
}

async function newestRelease(
  { from, updateFile }: Feed,
  releases: ProductReleases,
  fetch: Fetch,
): Promise<{ feed: string; version?: string } | undefined> {
  if ("newest" in from) return { feed: from.newest };
  let page: string | undefined = from.releases;
  for (let count = 0; page !== undefined && count < mostPages; count++) {
    const response = await fetch(page, { headers: { accept: "application/vnd.github+json" } });
    if (!response.ok) throw new Error(`The release list answered ${response.status}.`);
    const listed = releasesSchema.parse(await response.json());
    const newest = releases.newest(listed, updateFile);
    if (newest !== undefined) {
      return {
        version: newest.version,
        feed: new URL(".", newest.updateFile.browser_download_url).href,
      };
    }
    page = nextPage(response.headers.get("link"));
  }
  return undefined;
}

export function appUpdates({
  feed,
  releases,
  running,
  fetch,
  receive,
}: {
  feed: Feed | undefined;
  releases: ProductReleases;
  running: string;
  fetch: Fetch;
  receive: (state: AppUpdateState) => void;
}) {
  let state: AppUpdateState = { status: feed === undefined ? "unavailable" : "idle" };
  const publish = (next: AppUpdateState) => {
    state = next;
    receive(next);
  };
  const status = () => state.status;
  const busy = () => ["checking", "downloading", "restarting"].includes(status());
  let downloaded = false;
  const failInstalling = () => {
    publish({ status: "failed", step: downloaded ? "install" : "download" });
  };

  feed?.updater.on("update-downloaded", () => {
    if (status() === "downloading") downloaded = true;
  });
  feed?.updater.on("error", (error) => {
    console.error(error);
    if (["downloading", "ready", "restarting"].includes(status())) failInstalling();
  });

  return {
    read: () => state,

    async check() {
      if (feed === undefined || busy() || status() === "ready") return;
      const { updater } = feed;
      publish({ status: "checking" });
      try {
        const release = await newestRelease(feed, releases, fetch);
        if (!release || (release.version && !semver.gt(release.version, running))) {
          publish({ status: "current" });
          return;
        }
        updater.setFeedURL({ provider: "generic", url: release.feed, channel: "latest" });
        const result = await updater.checkForUpdates();
        if (result === null) return publish({ status: "unavailable" });
        const { version } = result.updateInfo;
        if (release.version && version !== release.version)
          throw new Error("The update metadata does not match the release tag.");
        if (!result.isUpdateAvailable) return publish({ status: "current" });
        downloaded = false;
        publish({ status: "downloading", version });
        await updater.downloadUpdate();
        if (status() === "downloading") publish({ status: "ready", version });
      } catch (error) {
        console.error(error);
        if (status() === "downloading") failInstalling();
        else if (status() === "checking") publish({ status: "failed", step: "check" });
      }
    },

    async install() {
      if (feed === undefined || state.status !== "ready") return;
      publish({ status: "restarting", version: state.version });
      feed.updater.quitAndInstall();
    },
  };
}

export function checkEverySixHours(check: () => Promise<void>) {
  void check();
  const timer = setInterval(() => void check(), 6 * 60 * 60 * 1000);
  return () => clearInterval(timer);
}
