export function siteUrl(site: URL | undefined): URL {
  return site ?? new URL("https://tastik.fabiofiorita.com");
}
