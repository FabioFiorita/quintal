import { doorName } from "@porcelain/contracts";
import { desktop } from "./desktop.ts";

const configured: string | undefined = import.meta.env.VITE_PORCELAIN_DAEMON_URL;
const tokenKey = "porcelain.token";
const pageKey = "porcelain.page";

export const daemonAddress = configured?.replace(/\/$/, "") ?? window.location.origin;

export const usesCookie = !desktop && daemonAddress === window.location.origin;

export const door = document.querySelector<HTMLMetaElement>(`meta[name="${doorName}"]`)?.content;

export function takeFromAddress(name: "token" | "code") {
  const { hash, pathname, search } = window.location;
  const taken = new URLSearchParams(hash.slice(1)).get(name);
  if (taken === null) return undefined;
  window.history.replaceState(null, "", pathname + search);
  return taken;
}

export const keepToken = (token: string) => window.sessionStorage.setItem(tokenKey, token);

export const forgetToken = () => window.sessionStorage.removeItem(tokenKey);

export const keptToken = () => window.sessionStorage.getItem(tokenKey) ?? undefined;

export function goThroughDoor(address: string) {
  const { pathname, search } = window.location;
  window.sessionStorage.setItem(pageKey, pathname + search);
  window.location.replace(address);
}

export function returnToPage() {
  const page = window.sessionStorage.getItem(pageKey);
  if (page === null) return;
  window.sessionStorage.removeItem(pageKey);
  window.history.replaceState(null, "", page);
}
