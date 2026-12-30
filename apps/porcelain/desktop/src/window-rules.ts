const shown = "/api/shown/";

export function windowRules(site: string) {
  const isSite = (address: string) => URL.parse(address)?.origin === site;
  return {
    isSite,
    mayOpen: (address: string, isMainFrame: boolean) => {
      if (!isSite(address)) return false;
      const { pathname } = new URL(address);
      return isMainFrame ? !pathname.startsWith("/api/") : pathname.startsWith(shown);
    },
  };
}

const topicLink =
  /^porcelain-v2:\/\/topics\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:\/([a-z]+))?\/?$/i;

export function linkedPath(link: string) {
  const [, topicId, view = "explainer"] = topicLink.exec(link) ?? [];
  return topicId && `/topics/${topicId.toLowerCase()}/${view}`;
}
