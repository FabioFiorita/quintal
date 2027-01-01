export const explainerSandbox = {
  "content-security-policy": [
    "default-src 'self' 'unsafe-inline' data: blob:",
    "connect-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "sandbox allow-scripts",
  ].join("; "),
  "referrer-policy": "no-referrer",
};

const pageScript = `
<script>
  {
    const show = (theme) => (document.documentElement.dataset.theme = theme);
    const chosen = new URLSearchParams(location.search).get("theme");
    if (chosen) show(chosen);
    addEventListener("message", ({ source, data }) => {
      if (source === parent && data?.porcelain === "theme") show(data.theme);
    });
  }
  document.addEventListener("selectionchange", () =>
    parent.postMessage({ porcelain: "selected", words: String(getSelection()) }, "*"),
  );
</script>
`;

const doctype = /^\s*<!doctype[^>]*>/i;

const dressed = (html: string, look: string) => `<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${look}</style>${pageScript}${html.replace(doctype, "")}`;

export const explainerPage = (html: string, look?: string) =>
  new Response(look === undefined ? html + pageScript : dressed(html, look), {
    headers: {
      ...explainerSandbox,
      "cache-control": "private, no-cache",
      "content-type": "text/html; charset=utf-8",
      "x-content-type-options": "nosniff",
    },
  });
