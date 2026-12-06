import { escapeHtml, type EmailBrand } from "@quintal/email";
import { localeFrom, type AccountEmailLocale } from "./email.ts";

export const emailConfirmedPath = "/api/auth/email-confirmed";

export type EmailConfirmedWording =
  | "emailConfirmed.title"
  | "emailConfirmed.lead"
  | "emailExpired.title"
  | "emailExpired.lead";

export type TranslateEmailConfirmed = (
  locale: AccountEmailLocale,
  key: EmailConfirmedWording,
) => string;

export type EmailConfirmedPage = (request: Request) => Response;

export function emailConfirmedLanding(locale: AccountEmailLocale) {
  return `${emailConfirmedPath}?lang=${locale}`;
}

const wording = {
  confirmed: { title: "emailConfirmed.title", lead: "emailConfirmed.lead" },
  expired: { title: "emailExpired.title", lead: "emailExpired.lead" },
} as const;

type Outcome = keyof typeof wording;

const icons: Record<Outcome, string> = {
  confirmed: '<path d="m8 12.5 2.75 2.75L16.5 9.5"/>',
  expired: '<circle cx="12" cy="12" r="5.25"/><path d="M12 9.5v2.75l1.75 1"/>',
};

const font = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export function emailConfirmedPage({
  translate,
  brand,
}: {
  translate: TranslateEmailConfirmed;
  brand: EmailBrand;
}): EmailConfirmedPage {
  return (request) => {
    const url = new URL(request.url);
    const locale = localeFrom(
      url.searchParams.get("lang") ?? request.headers.get("accept-language"),
    );
    const outcome: Outcome = url.searchParams.has("error") ? "expired" : "confirmed";
    const t = (key: EmailConfirmedWording) => escapeHtml(translate(locale, key));
    return new Response(
      page({
        locale,
        brand,
        outcome,
        title: t(wording[outcome].title),
        lead: t(wording[outcome].lead),
      }),
      {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
          "content-security-policy":
            "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
          "referrer-policy": "no-referrer",
        },
      },
    );
  };
}

function page({
  locale,
  brand,
  outcome,
  title,
  lead,
}: {
  locale: AccountEmailLocale;
  brand: EmailBrand;
  outcome: Outcome;
  title: string;
  lead: string;
}) {
  const name = escapeHtml(brand.name);
  const accent = escapeHtml(brand.accent);
  return `<!doctype html>
<html lang="${locale}" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="robots" content="noindex">
<title>${title} · ${name}</title>
<style>
:root {
  --accent: ${accent};
  --canvas: #f5f5f4;
  --card: #ffffff;
  --border: #e7e5e4;
  --text: #1c1917;
  --muted: #57534e;
  --mark: var(--accent);
  --halo: color-mix(in srgb, var(--accent) 12%, var(--card));
}
@media (prefers-color-scheme: dark) {
  :root {
    --canvas: #0c0a09;
    --card: #1c1917;
    --border: #292524;
    --text: #fafaf9;
    --muted: #a8a29e;
    --mark: color-mix(in oklab, var(--accent) 55%, #ffffff);
    --halo: color-mix(in srgb, var(--accent) 24%, var(--card));
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 24px 16px;
  background: var(--canvas);
  color: var(--text);
  font-family: ${font};
  -webkit-text-size-adjust: 100%;
}
main { width: 100%; max-width: 420px; text-align: center; }
.brand {
  margin: 0 0 16px;
  font-size: 22px;
  line-height: 28px;
  font-weight: 700;
  letter-spacing: -0.2px;
  color: var(--mark);
}
.card {
  background: var(--card);
  border: 1px solid var(--border);
  border-top: 4px solid var(--accent);
  border-radius: 12px;
  padding: 40px 24px;
}
.icon {
  display: block;
  width: 56px;
  height: 56px;
  margin: 0 auto 20px;
  border-radius: 50%;
  background: var(--halo);
  color: var(--mark);
}
.expired .icon { background: var(--border); color: var(--muted); }
h1 { margin: 0 0 8px; font-size: 24px; line-height: 32px; font-weight: 700; }
p { margin: 0; font-size: 16px; line-height: 24px; color: var(--muted); }
</style>
</head>
<body>
<main>
<p class="brand">${name}</p>
<div class="card ${outcome}">
<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[outcome]}</svg>
<h1>${title}</h1>
<p>${lead}</p>
</div>
</main>
</body>
</html>
`;
}
