import semver from "semver";
import { z } from "zod";

/**
 * Tastik shares its GitHub repository with other products, so its releases are tagged
 * `tastik-v<version>` and the app looks only at those. electron-updater's GitHub provider
 * follows whichever release GitHub marks Latest, whatever product made it, so the app finds
 * its own release here and hands electron-updater that release's folder as a generic feed.
 */
export const releaseTagPrefix = "tastik-v";

/** @param {string} version */
export function releaseTag(version) {
  return `${releaseTagPrefix}${version}`;
}

/**
 * The update file electron-builder writes for this platform, which a release must carry.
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

/**
 * Lists the repository's releases, newest first, and returns the newest published Tastik
 * release that carries the update file, with the folder electron-updater reads it from.
 * Other products' releases are skipped, however new and whichever GitHub marks Latest.
 * @param {{ releases: string, channel: string, fetch: (url: string, init?: RequestInit) => Promise<Response> }} options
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

/**
 * The part of electron-updater's `autoUpdater` the app uses.
 * @typedef {{
 *   setFeedURL(options: { provider: "generic", url: string }): void,
 *   checkForUpdates(): Promise<{ isUpdateAvailable: boolean, updateInfo: { version: string } } | null>,
 *   downloadUpdate(): Promise<unknown>,
 *   quitAndInstall(): void,
 *   on(event: "error", listener: (error: Error) => void): unknown,
 * }} Updater
 */

/** @typedef {import("@tastik/contracts/desktop").AppUpdateState} AppUpdateState */

/** The argument that tells the window which version is running. */
export const versionArgument = "--tastik-version=";

/**
 * Checks for a newer Tastik and, when the person asks, downloads it and restarts into it.
 * Without a feed (a development build, or a package made without the release list) it stays
 * `unavailable`. A failed check or download ends in `failed`, with the running app untouched,
 * and the next check starts over.
 * @param {{
 *   feed: { updater: Updater, releases: string, channel: string } | undefined,
 *   running: string,
 *   fetch: (url: string, init?: RequestInit) => Promise<Response>,
 *   receive: (state: AppUpdateState) => void,
 * }} options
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

  feed?.updater.on("error", (error) => {
    console.error(error);
    if (status() === "downloading" || status() === "restarting") {
      publish({ status: "failed", step: "download" });
    }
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
          publish({ status: "available", version: result.updateInfo.version });
        } else publish({ status: "current" });
      } catch (error) {
        console.error(error);
        publish({ status: "failed", step: "check" });
      }
    },

    async install() {
      if (feed === undefined || state.status !== "available") return;
      const { updater } = feed;
      const { version } = state;
      publish({ status: "downloading", version });
      try {
        await updater.downloadUpdate();
      } catch (error) {
        console.error(error);
        if (status() === "downloading") publish({ status: "failed", step: "download" });
        return;
      }
      if (status() !== "downloading") return;
      publish({ status: "restarting", version });
      updater.quitAndInstall();
    },
  };
}
