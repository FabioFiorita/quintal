import { translator } from "@porcelain/i18n";
import { pickLocale } from "@quintal/i18n/locales";

const written = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

const look = `
  :root { color-scheme: light dark; }
  body {
    margin: 0; min-height: 100vh; display: grid; place-content: center; justify-items: start;
    gap: 1.25rem; font: 1rem/1.5 system-ui, sans-serif; app-region: drag;
  }
  h1 { margin: 0; font-size: 1.5rem; max-width: 22rem; text-wrap: balance; }
  a {
    app-region: no-drag; padding: 0.4rem 0.9rem; border-radius: 0.5rem; text-decoration: none;
    font-weight: 500; background: CanvasText; color: Canvas;
  }
`;

export function unreachablePage(retry: string, languages: readonly string[]) {
  const locale = pickLocale(languages);
  const t = translator(locale);
  return new Response(
    `<!doctype html><html lang="${locale}"><meta charset="utf-8"><title>Porcelain</title>
    <style>${look}</style><h1>${written(t("unreachable.title"))}</h1>
    <a href="${written(retry)}">${written(t("app.retry"))}</a></html>`,
    {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
      },
    },
  );
}
