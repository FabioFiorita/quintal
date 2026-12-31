export type ContentSources = Readonly<
  Partial<Record<"connect-src" | "frame-src" | "img-src" | "media-src", readonly string[]>>
>;

export function contentPolicy(server: string, own: ContentSources = {}) {
  const sources = new Map<string, readonly string[]>([
    ["default-src", ["'none'"]],
    ["script-src", ["'self'"]],
    ["style-src", ["'self'", "'unsafe-inline'"]],
    ["font-src", ["'self'"]],
    ["img-src", ["'self'", "blob:"]],
    ["connect-src", ["'self'", server, server.replace(/^http/, "ws"), "https://us.i.posthog.com"]],
    ["base-uri", ["'none'"]],
    ["form-action", ["'none'"]],
    ["frame-ancestors", ["'none'"]],
  ]);
  for (const [directive, added] of Object.entries(own)) {
    sources.set(directive, [...(sources.get(directive) ?? []), ...added]);
  }
  return [...sources].map(([directive, allowed]) => [directive, ...allowed].join(" ")).join("; ");
}
