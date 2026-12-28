import { desktopOrigin } from "@porcelain/contracts";

const tickets = "/api/tickets/";
export const ticketAddress = `${desktopOrigin}${tickets}`;

export function appAddress(address: string) {
  const url = URL.parse(address);
  const isOurs = url?.href.startsWith(`${desktopOrigin}/`) && !url.username && !url.password;
  return isOurs ? url : undefined;
}

export const isTicket = ({ pathname }: URL) => pathname.startsWith(tickets);

export function mayOpen(address: string, isMainFrame: boolean) {
  const url = appAddress(address);
  if (!url) return false;
  return isMainFrame ? !url.pathname.startsWith("/api/") : isTicket(url);
}

const topicLink =
  /^porcelain-v2:\/\/topics\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:\/([a-z]+))?\/?$/i;

export function linkedPath(link: string) {
  const [, topicId, view = "explainer"] = topicLink.exec(link) ?? [];
  return topicId && `/topics/${topicId.toLowerCase()}/${view}`;
}
