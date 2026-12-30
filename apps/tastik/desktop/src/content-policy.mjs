/** @param {string} server */
export function contentPolicy(server) {
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' blob:",
    `connect-src 'self' ${server} ${server.replace(/^http/, "ws")} https://api.revenuecat.com https://us.i.posthog.com`,
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
}
