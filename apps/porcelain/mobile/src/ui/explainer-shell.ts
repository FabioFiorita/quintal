const written = (value: unknown) => JSON.stringify(value).replaceAll("<", "\\u003c");

export const tellScript = (message: unknown) => `window.tell?.(${written(message)}); true;`;

export const shellPage = (page: string) => `<!doctype html>
<meta http-equiv="content-security-policy" content="default-src 'none'; frame-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  html, body { margin: 0; height: 100%; overflow: hidden; }
  iframe { display: block; width: 100%; height: 100%; border: 0; }
</style>
<body>
<script>
  const frame = document.createElement("iframe");
  let last;
  window.tell = (message) => {
    last = message;
    frame.contentWindow.postMessage(message, "*");
  };
  window.addEventListener("message", ({ source, data }) => {
    if (source !== frame.contentWindow || !["open", "selected"].includes(data?.porcelain)) return;
    window.ReactNativeWebView.postMessage(JSON.stringify(data));
  });
  frame.addEventListener("load", () => { if (last) window.tell(last); });
  frame.sandbox = "allow-scripts";
  frame.referrerPolicy = "no-referrer";
  frame.src = ${written(page)};
  document.body.append(frame);
</script>`;
