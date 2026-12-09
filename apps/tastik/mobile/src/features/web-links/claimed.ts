import { webCredentialHosts } from "@tastik/contracts";
import type { ClaimedWebLinks } from "../../ui/index.ts";

const listPage = /^\/app\/lists\/([^/]+)\/?$/;

export const claimedWebLinks: ClaimedWebLinks = {
  hosts: webCredentialHosts,
  route: (pathname) => {
    if (pathname === "/app" || pathname === "/app/") return "/";
    const list = listPage.exec(pathname);
    return list ? `/lists/${list[1]}` : null;
  },
};
