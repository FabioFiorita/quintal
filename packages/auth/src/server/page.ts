import { escapeHtml, type EmailBrand } from "@quintal/email";
import { phoneAppReach } from "../client/describe-device.ts";
import type { AccountEmailLocale } from "./email.ts";

export type AccountPageBrand = EmailBrand & { darkAccent?: string };

const font = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

const basePolicy = "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'";
const framing = "form-action 'none'; frame-ancestors 'none'";

export function accountPageResponse(html: string, script?: { nonce: string }) {
  const policy = script
    ? `${basePolicy}; script-src 'nonce-${script.nonce}'; connect-src 'self'; ${framing}`
    : `${basePolicy}; ${framing}`;
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "content-security-policy": policy,
      "referrer-policy": "no-referrer",
    },
  });
}

export const returnButtonStyles = `
a.button {
  display: block;
  height: 48px;
  margin-top: 24px;
  border-radius: 10px;
  background: var(--mark);
  color: var(--on-mark);
  font-size: 16px;
  font-weight: 600;
  line-height: 48px;
  text-decoration: none;
}
a.button:focus-visible { outline: 2px solid var(--mark); outline-offset: 2px; }
`;

const touchOnlyStyles = `a.button.on-touch { display: none; }
@media (pointer: coarse) { a.button.on-touch { display: block; } }
`;

export function openAppButton({
  userAgent,
  appLink,
  label,
}: {
  userAgent: string;
  appLink: string;
  label: string;
}) {
  const reach = phoneAppReach(userAgent);
  if (reach === null) return { html: "", styles: "" };
  const className = reach === "always" ? "button" : "button on-touch";
  return {
    html: `\n<a class="${className}" href="${escapeHtml(appLink)}">${label}</a>`,
    styles: returnButtonStyles + touchOnlyStyles,
  };
}

export function accountPage({
  locale,
  brand,
  title,
  body,
  styles = "",
  script,
}: {
  locale: AccountEmailLocale;
  brand: AccountPageBrand;
  title: string;
  body: string;
  styles?: string;
  script?: { nonce: string; source: string };
}) {
  const name = escapeHtml(brand.name);
  const accent = escapeHtml(brand.accent);
  const onAccent = escapeHtml(brand.onAccent);
  const darkMark = brand.darkAccent
    ? escapeHtml(brand.darkAccent)
    : "color-mix(in oklab, var(--accent) 55%, #ffffff)";
  const scriptTag = script
    ? `<script nonce="${escapeHtml(script.nonce)}">${script.source}</script>\n`
    : "";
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
  --on-accent: ${onAccent};
  --canvas: #f5f5f4;
  --card: #ffffff;
  --border: #e7e5e4;
  --text: #1c1917;
  --muted: #57534e;
  --mark: var(--accent);
  --on-mark: var(--on-accent);
  --halo: color-mix(in srgb, var(--accent) 12%, var(--card));
}
@media (prefers-color-scheme: dark) {
  :root {
    --canvas: #0c0a09;
    --card: #1c1917;
    --border: #292524;
    --text: #fafaf9;
    --muted: #a8a29e;
    --mark: ${darkMark};
    --on-mark: var(--canvas);
    --halo: color-mix(in srgb, var(--accent) 24%, var(--card));
  }
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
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
${styles}</style>
</head>
<body>
<main>
<p class="brand">${name}</p>
${body}
</main>
${scriptTag}</body>
</html>
`;
}

export const accountPageIcons = {
  done: '<path d="m8 12.5 2.75 2.75L16.5 9.5"/>',
  expired: '<circle cx="12" cy="12" r="5.25"/><path d="M12 9.5v2.75l1.75 1"/>',
} as const;

export function accountPageIcon(icon: keyof typeof accountPageIcons) {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${accountPageIcons[icon]}</svg>`;
}
