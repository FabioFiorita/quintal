const configured: string | undefined = import.meta.env.VITE_PORCELAIN_DAEMON_URL;
const tokenKey = "porcelain.token";

export const daemonAddress = configured?.replace(/\/$/, "") ?? window.location.origin;

export const usesCookie = daemonAddress === window.location.origin;

export function takeTokenFromAddress() {
  const { hash, pathname, search } = window.location;
  const token = new URLSearchParams(hash.slice(1)).get("token");
  if (token === null) return undefined;
  window.history.replaceState(null, "", pathname + search);
  return token;
}

export const tokenFrom = (pasted: string) =>
  (/[#&]token=([^&\s]+)/.exec(pasted)?.[1] ?? pasted).trim();

export const keepToken = (token: string) => window.sessionStorage.setItem(tokenKey, token);

export const forgetToken = () => window.sessionStorage.removeItem(tokenKey);

export const keptToken = () => window.sessionStorage.getItem(tokenKey) ?? undefined;
