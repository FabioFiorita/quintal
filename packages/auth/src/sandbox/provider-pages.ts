import { socialProviders, type SocialProvider } from "../contracts/schemas.ts";
import { sandboxPath } from "@quintal/api/sandbox/address";
import { sandboxIdentities } from "./identities.ts";

const hosts: Record<SocialProvider, string> = {
  apple: "appleid.apple.com",
  google: "accounts.google.com",
};
const names: Record<SocialProvider, string> = { apple: "Apple", google: "Google" };
const providerPath = `${sandboxPath}/provider`;
const linkRoutes = new Set(["/api/auth/sign-in/social", "/api/auth/link-social"]);

const providerAt = (address: URL | null) =>
  socialProviders.find((provider) => hosts[provider] === address?.host);

function pageInstead(address: string, { url }: Request) {
  if (!providerAt(URL.parse(address))) return address;
  return new URL(`${providerPath}?${new URLSearchParams({ to: address })}`, url).href;
}

export async function atProviderPages(request: Request, response: Response) {
  const location = response.headers.get("location");
  if (location !== null) {
    const headers = new Headers(response.headers);
    headers.set("location", pageInstead(location, request));
    return new Response(response.body, { status: response.status, headers });
  }
  if (!response.ok || !linkRoutes.has(new URL(request.url).pathname)) return response;
  const started = (await response.json()) as { url?: string };
  const url = started.url && pageInstead(started.url, request);
  return Response.json({ ...started, url }, { status: response.status, headers: response.headers });
}

const escaped = (text: string) =>
  text.replaceAll(/[&<>"']/g, (character) => `&#${character.codePointAt(0)};`);

const hidden = (fields: Record<string, string>) =>
  Object.entries(fields)
    .map(([name, value]) => `<input type="hidden" name="${name}" value="${escaped(value)}">`)
    .join("");

const page = (title: string, content: string) =>
  new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><title>${title}</title>
<body style="font-family:sans-serif;max-width:28rem;margin:4rem auto"><h1>${title}</h1>${content}`,
    { headers: { "content-type": "text/html; charset=utf-8" } },
  );

async function answerFor(
  provider: SocialProvider,
  state: string,
  chosen: URLSearchParams,
): Promise<Record<string, string>> {
  if (chosen.get("answer") === "cancel") {
    return { error: provider === "apple" ? "user_cancelled_authorize" : "access_denied", state };
  }
  const email = chosen.get("email") ?? "";
  const { authorizationCode } = await sandboxIdentities();
  return { code: authorizationCode({ subject: `sandbox-${email}`, email }, provider), state };
}

export async function providerPage(request: Request) {
  const { pathname, searchParams: chosen } = new URL(request.url);
  if (pathname !== providerPath) return undefined;
  const to = URL.parse(chosen.get("to") ?? "");
  const provider = providerAt(to);
  if (!to || !provider) return new Response("Not a provider's address.", { status: 400 });
  if (!chosen.has("answer")) {
    return page(
      `Stand-in for ${names[provider]}`,
      `<p>No real account is used.</p><form>${hidden({ to: to.href })}
<label>Email <input name="email" type="email" value="ana@example.com"></label>
<p><button name="answer" value="continue">Continue</button>
<button name="answer" value="cancel">Cancel</button></p></form>`,
    );
  }
  const answer = await answerFor(provider, to.searchParams.get("state") ?? "", chosen);
  const callback = `/api/auth/callback/${provider}`;
  if (provider === "google") {
    const location = new URL(`${callback}?${new URLSearchParams(answer)}`, request.url).href;
    return new Response(null, { status: 302, headers: { location } });
  }
  return page(
    "Returning from Apple",
    `<form action="${callback}" method="post">${hidden(answer)}</form><script>document.forms[0].submit()</script>`,
  );
}
