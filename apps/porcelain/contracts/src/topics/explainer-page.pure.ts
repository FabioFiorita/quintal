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

export const explainerPage = (html: string) =>
  new Response(html + pageScript, {
    headers: {
      ...explainerSandbox,
      "cache-control": "private, no-cache",
      "content-type": "text/html; charset=utf-8",
      "x-content-type-options": "nosniff",
    },
  });
