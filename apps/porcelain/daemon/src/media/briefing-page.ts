import { briefingLook } from "./briefing-look.ts";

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

const dressed = (html: string) => `<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${briefingLook}</style>${pageScript}${html.replace(doctype, "")}`;

export const pageToLend = (html: string, { plain }: { plain: boolean }) =>
  plain ? dressed(html) : html + pageScript;
