/** @param {string | null} server */
export function contentPolicy(server) {
  const ownServer = server ? ` ${server} ${server.replace(/^http/, "ws")}` : "";
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' blob:",
    `connect-src 'self'${ownServer} https://api.revenuecat.com https://us.i.posthog.com`,
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
}
