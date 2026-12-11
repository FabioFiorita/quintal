export interface SystemPath {
  readonly path: string;
  readonly initial: boolean;
}

export interface ClaimedWebLinks {
  readonly hosts: readonly string[];
  readonly route: (pathname: string) => string | null;
}

const trailingSlashes = /\/+$/;
const webLink = /^https:\/\/([^/?#:]+)(?::\d+)?([^?#]*)/i;

function claimedWebScreen(path: string, web: ClaimedWebLinks): string | null {
  if (path.startsWith("/")) return web.route(path.split(/[?#]/)[0] ?? path);
  const [, host = "", pathname = ""] = webLink.exec(path) ?? [];
  if (!web.hosts.includes(host.toLowerCase())) return null;
  return web.route(pathname || "/") ?? "/";
}

export function keepPlaceOnAppLink(appLink: string, web?: ClaimedWebLinks) {
  const bare = appLink.replace(trailingSlashes, "");
  return ({ path, initial }: SystemPath): string | null => {
    const screen = web ? claimedWebScreen(path, web) : null;
    if (screen !== null) return screen;
    return !initial && path.replace(trailingSlashes, "") === bare ? null : path;
  };
}

export function appLinkTo(appLink: string, path: string) {
  return `${appLink.replace(/:\/*$/, "")}://${path.replace(/^\/+/, "")}`;
}
