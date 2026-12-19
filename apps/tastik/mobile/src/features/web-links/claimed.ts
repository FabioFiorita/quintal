import { invitedQuery, webCredentialHosts } from "@tastik/contracts";
import type { ClaimedWebLinks } from "../../ui/index.ts";

const listPage = /^\/app\/lists\/([^/]+)\/?$/;

export const claimedWebLinks: ClaimedWebLinks = {
  hosts: webCredentialHosts,
  route: (pathname, search) => {
    if (pathname === "/app" || pathname === "/app/") {
      return search.split("&").includes(invitedQuery) ? `/welcome?${invitedQuery}` : "/";
    }
    const list = listPage.exec(pathname);
    return list ? `/lists/${list[1]}` : null;
  },
};
