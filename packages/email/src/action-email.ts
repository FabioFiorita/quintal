export interface EmailBrand {
  name: string;
  accent: string;
  onAccent: string;
}

export interface ActionEmailContent {
  locale: string;
  subject: string;
  preheader: string;
  heading: string;
  intro: string;
  action: { label: string; url: string };
  fallback: string;
  ignore: string;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

const palette = {
  canvas: "#f5f5f4",
  card: "#ffffff",
  border: "#e7e5e4",
  text: "#1c1917",
  muted: "#57534e",
};

export const systemFont =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const monospace = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const previewFiller = "&#847;&zwnj;&nbsp;".repeat(60);

const escapes: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => escapes[character] ?? character);
}

function webLink(url: string) {
  const { protocol } = new URL(url);
  if (protocol !== "https:" && protocol !== "http:") {
    throw new Error(`An email button only links to web pages, not ${protocol} URLs.`);
  }
  return url;
}

export function actionEmail(brand: EmailBrand, content: ActionEmailContent): RenderedEmail {
  const url = webLink(content.action.url);
  return {
    subject: content.subject,
    html: actionHtml(brand, content, url),
    text: [
      content.heading,
      content.intro,
      `${content.action.label}:\n${url}`,
      content.ignore,
      `— ${brand.name}`,
    ].join("\n\n"),
  };
}

function actionHtml(brand: EmailBrand, content: ActionEmailContent, url: string) {
  const safe = escapeHtml;
  const lang = safe(content.locale);
  const accent = safe(brand.accent);
  const onAccent = safe(brand.onAccent);
  return `<!doctype html>
<html lang="${lang}" dir="ltr" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<title>${safe(content.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:${palette.canvas};">
<div lang="${lang}" dir="ltr" style="background-color:${palette.canvas};">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${palette.canvas};">${safe(content.preheader)}${previewFiller}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${palette.canvas};">
<tr>
<td align="center" style="padding:32px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;">
<tr>
<td style="padding:0 4px 16px;font-family:${systemFont};font-size:22px;line-height:28px;font-weight:700;letter-spacing:-0.2px;color:${accent};">${safe(brand.name)}</td>
</tr>
<tr>
<td style="background-color:${palette.card};border:1px solid ${palette.border};border-radius:12px;padding:32px 24px;font-family:${systemFont};">
<h1 style="margin:0 0 12px;font-family:${systemFont};font-size:24px;line-height:32px;font-weight:700;color:${palette.text};">${safe(content.heading)}</h1>
<p style="margin:0 0 28px;font-family:${systemFont};font-size:16px;line-height:24px;color:${palette.text};">${safe(content.intro)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr>
<td align="center" bgcolor="${accent}" style="border-radius:8px;background-color:${accent};mso-padding-alt:14px 24px;">
<a href="${safe(url)}" target="_blank" style="display:block;padding:14px 24px;border-radius:8px;font-family:${systemFont};font-size:16px;line-height:20px;font-weight:600;color:${onAccent};text-decoration:none;text-align:center;">${safe(content.action.label)}</a>
</td>
</tr>
</table>
<p style="margin:28px 0 6px;font-family:${systemFont};font-size:14px;line-height:20px;color:${palette.muted};">${safe(content.fallback)}</p>
<p style="margin:0;font-family:${monospace};font-size:13px;line-height:20px;color:${palette.muted};word-break:break-all;">${safe(url)}</p>
<p style="margin:24px 0 0;padding-top:20px;border-top:1px solid ${palette.border};font-family:${systemFont};font-size:14px;line-height:20px;color:${palette.muted};">${safe(content.ignore)}</p>
</td>
</tr>
<tr>
<td align="center" style="padding:20px 4px 0;font-family:${systemFont};font-size:13px;line-height:20px;color:${palette.muted};">${safe(brand.name)}</td>
</tr>
</table>
</td>
</tr>
</table>
</div>
</body>
</html>
`;
}
