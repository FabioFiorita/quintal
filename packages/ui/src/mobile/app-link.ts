export interface SystemPath {
  readonly path: string;
  readonly initial: boolean;
}

export interface ClaimedWebLinks {
  readonly hosts: readonly string[];
  readonly route: (pathname: string, search: string) => string | null;
}

const trailingSlashes = /\/+$/;
const webLink = /^https:\/\/([^/?#:]+)(?::\d+)?([^?#]*)(?:\?([^#]*))?/i;
const ownPath = /^([^?#]*)(?:\?([^#]*))?/;

function claimedWebScreen(path: string, web: ClaimedWebLinks): string | null {
  if (path.startsWith("/")) {
    const [, pathname = path, search = ""] = ownPath.exec(path) ?? [];
    return web.route(pathname, search);
  }
  const [, host = "", pathname = "", search = ""] = webLink.exec(path) ?? [];
  if (!web.hosts.includes(host.toLowerCase())) return null;
  return web.route(pathname || "/", search) ?? "/";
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
