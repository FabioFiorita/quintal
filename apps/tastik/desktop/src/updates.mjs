import {
  macUpdateFile,
  newestRelease as newestListed,
  releasesSchema,
} from "@tastik/contracts/releases";
import semver from "semver";

/**
 * @param {NodeJS.Platform} platform
 * @param {string} arch
 */
export function updateFileFor(platform, arch) {
  if (platform === "darwin") return macUpdateFile;
  if (platform === "linux") return arch === "x64" ? "latest-linux.yml" : `latest-linux-${arch}.yml`;
  return undefined;
}

const mostPages = 10;

/** @param {string | null} link */
function nextPage(link) {
  return link?.match(/<([^>]+)>;\s*rel="next"/)?.[1];
}

/** @typedef {(url: string, init?: RequestInit) => Promise<Response>} Fetch */

/**
 * @param {{ releases: string, updateFile: string, fetch: Fetch, includeBetas?: boolean }} options
 * @returns {Promise<{ version: string, feed: string } | undefined>}
 */
async function newestRelease({ releases, updateFile, fetch, includeBetas = false }) {
  /** @type {string | undefined} */
  let page = releases;
  for (let count = 0; page !== undefined && count < mostPages; count++) {
    const response = await fetch(page, { headers: { accept: "application/vnd.github+json" } });
    if (!response.ok) throw new Error(`The release list answered ${response.status}.`);
    const newest = newestListed(
      releasesSchema.parse(await response.json()),
      updateFile,
      includeBetas,
    );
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

/** @typedef {{ setFeedURL(options: { provider: "generic", url: string, channel: string }): void, checkForUpdates(): Promise<{ isUpdateAvailable: boolean, updateInfo: { version: string } } | null>, downloadUpdate(): Promise<unknown>, quitAndInstall(): void, on(event: "error" | "update-downloaded", listener: (error: Error) => void): unknown }} Updater */

/** @typedef {import("@tastik/contracts/desktop").AppUpdateState} AppUpdateState */

export const versionArgument = "--tastik-version=";

/** @typedef {{ updater: Updater, releases: string, updateFile: string }} Feed */

/**
 * @param {{ feed: Feed | undefined, running: string, fetch: Fetch, receive: (state: AppUpdateState) => void }} options
 */
export function appUpdates({ feed, running, fetch, receive }) {
  /** @type {AppUpdateState} */
  let state = { status: feed === undefined ? "unavailable" : "idle" };
  /** @param {AppUpdateState} next */
  const publish = (next) => {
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
    if (status() === "downloading" || status() === "ready" || status() === "restarting")
      failInstalling();
  });

  return {
    read: () => state,

    async check() {
      if (feed === undefined || busy() || status() === "ready") return;
      const { updater, releases, updateFile } = feed;
      publish({ status: "checking" });
      try {
        const release = await newestRelease({
          releases,
          updateFile,
          fetch,
          includeBetas: semver.prerelease(running)?.[0] === "beta",
        });
        if (release === undefined || !semver.gt(release.version, running)) {
          publish({ status: "current" });
          return;
        }
        updater.setFeedURL({
          provider: "generic",
          url: release.feed,
          channel: semver.prerelease(release.version) ? "beta" : "latest",
        });
        const result = await updater.checkForUpdates();
        if (result === null) return publish({ status: "unavailable" });
        if (result.updateInfo.version !== release.version)
          throw new Error("The update metadata does not match the release tag.");
        if (!result.isUpdateAvailable) return publish({ status: "current" });
        downloaded = false;
        publish({ status: "downloading", version: release.version });
        await updater.downloadUpdate();
        if (status() === "downloading") publish({ status: "ready", version: release.version });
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
