import { accountServers } from "@porcelain/contracts";
import type { ClaimedWebLinks } from "../../ui/index.ts";

const reviewPage = /^\/app\/topics\/([^/]+)(?:\/[^/]*)?\/?$/;

export const claimedWebLinks: ClaimedWebLinks = {
  hosts: Object.values(accountServers).map((server) => server.replace("https://", "")),
  route: (pathname, search) => {
    const [, topicId] = reviewPage.exec(pathname) ?? [];
    return topicId ? `/topics/${topicId}${search && `?${search}`}` : null;
  },
};
