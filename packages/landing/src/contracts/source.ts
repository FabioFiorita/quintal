export const visitSources = [
  "direct",
  "site",
  "search",
  "assistant",
  "instagram",
  "tiktok",
  "youtube",
  "reddit",
  "linkedin",
  "other",
] as const;
export type VisitSource = (typeof visitSources)[number];

const sourceDomains: Partial<Record<VisitSource, readonly string[]>> = {
  assistant: [
    "chatgpt.com",
    "claude.ai",
    "gemini.google.com",
    "perplexity.ai",
    "copilot.microsoft.com",
  ],
  instagram: ["instagram.com"],
  tiktok: ["tiktok.com"],
  youtube: ["youtube.com", "youtu.be"],
  reddit: ["reddit.com"],
  linkedin: ["linkedin.com", "lnkd.in"],
  search: ["bing.com", "duckduckgo.com", "ecosia.org", "search.brave.com", "yahoo.com"],
};

const googleSearch = /^(www\.)?google\.[a-z.]+$/;

export function visitSource({
  address,
  referrer,
}: {
  address: string;
  referrer: string;
}): VisitSource {
  const here = new URL(address);
  const named = visitSources.find((source) => source === here.searchParams.get("from"));
  if (named) return named;
  if (!URL.canParse(referrer)) return "direct";
  const { hostname } = new URL(referrer);
  if (hostname === here.hostname) return "site";
  if (googleSearch.test(hostname)) return "search";
  return (
    visitSources.find((source) =>
      sourceDomains[source]?.some(
        (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
      ),
    ) ?? "other"
  );
}
