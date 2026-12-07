import semver from "semver";
import { z } from "zod";

export const releaseTagPrefix = "tastik-v";

/** @param {string} version */
export function releaseTag(version) {
  return `${releaseTagPrefix}${version}`;
}

/**
 * @param {NodeJS.Platform} platform
 * @param {string} arch
 */
export function channelFile(platform, arch) {
  if (platform === "darwin") return "latest-mac.yml";
  if (platform === "linux") return arch === "x64" ? "latest-linux.yml" : `latest-linux-${arch}.yml`;
  return undefined;
}

const releasesSchema = z.array(
  z.object({
    tag_name: z.string(),
    draft: z.boolean(),
    prerelease: z.boolean(),
    assets: z.array(z.object({ name: z.string(), browser_download_url: z.url() })),
  }),
);

const mostPages = 10;

/** @param {string | null} link */
function nextPage(link) {
  return link?.match(/<([^>]+)>;\s*rel="next"/)?.[1];
}

/** @typedef {(url: string, init?: RequestInit) => Promise<Response>} Fetch */

/**
 * @param {{ releases: string, channel: string, fetch: Fetch }} options
 * @returns {Promise<{ version: string, feed: string } | undefined>}
 */
export async function newestRelease({ releases, channel, fetch }) {
  /** @type {{ version: string, feed: string } | undefined} */
  let newest;
  /** @type {string | undefined} */
  let page = releases;
  for (let count = 0; page !== undefined && count < mostPages; count++) {
    const response = await fetch(page, { headers: { accept: "application/vnd.github+json" } });
    if (!response.ok) throw new Error(`The release list answered ${response.status}.`);
    for (const release of releasesSchema.parse(await response.json())) {
      if (release.draft || release.prerelease) continue;
      if (!release.tag_name.startsWith(releaseTagPrefix)) continue;
      const version = semver.valid(release.tag_name.slice(releaseTagPrefix.length));
      if (version === null || semver.prerelease(version) !== null) continue;
      const file = release.assets.find((asset) => asset.name === channel);
      if (file === undefined) continue;
      if (newest === undefined || semver.gt(version, newest.version)) {
        newest = { version, feed: new URL(".", file.browser_download_url).href };
      }
    }
    if (newest !== undefined) return newest;
    page = nextPage(response.headers.get("link"));
  }
  return newest;
}

/** @typedef {{ setFeedURL(options: { provider: "generic", url: string }): void, checkForUpdates(): Promise<{ isUpdateAvailable: boolean, updateInfo: { version: string } } | null>, downloadUpdate(): Promise<unknown>, quitAndInstall(): void, on(event: "error" | "update-downloaded", listener: (error: Error) => void): unknown }} Updater */

/** @typedef {import("@tastik/contracts/desktop").AppUpdateState} AppUpdateState */

export const versionArgument = "--tastik-version=";

/** @typedef {{ updater: Updater, releases: string, channel: string }} Feed */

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
  /** @type {string | undefined} */
  let offered;
  let downloaded = false;
  const failInstalling = () => {
    publish({ status: "failed", step: downloaded ? "install" : "download" });
  };

  feed?.updater.on("update-downloaded", () => {
    if (status() === "downloading") downloaded = true;
  });
  feed?.updater.on("error", (error) => {
    console.error(error);
    if (status() === "downloading" || status() === "restarting") failInstalling();
  });

  return {
    read: () => state,

    async check() {
      if (feed === undefined || busy()) return;
      const { updater, releases, channel } = feed;
      publish({ status: "checking" });
      try {
        const release = await newestRelease({ releases, channel, fetch });
        if (release === undefined || !semver.gt(release.version, running)) {
          publish({ status: "current" });
          return;
        }
        updater.setFeedURL({ provider: "generic", url: release.feed });
        const result = await updater.checkForUpdates();
        if (result === null) publish({ status: "unavailable" });
        else if (result.isUpdateAvailable) {
          offered = result.updateInfo.version;
          publish({ status: "available", version: offered });
        } else publish({ status: "current" });
      } catch (error) {
        console.error(error);
        publish({ status: "failed", step: "check" });
      }
    },

    async install() {
      const again = state.status === "failed" && state.step === "install";
      if (feed === undefined || offered === undefined) return;
      if (state.status !== "available" && !again) return;
      const { updater } = feed;
      const version = offered;
      downloaded = false;
      publish({ status: "downloading", version });
      try {
        await updater.downloadUpdate();
      } catch (error) {
        console.error(error);
        if (status() === "downloading") failInstalling();
        return;
      }
      if (status() !== "downloading") return;
      publish({ status: "restarting", version });
      updater.quitAndInstall();
    },
  };
}
