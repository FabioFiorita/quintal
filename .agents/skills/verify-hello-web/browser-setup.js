(() => {
  const params = new URLSearchParams(location.search);
  const locale = params.get("verify-locale");
  if (locale) Object.defineProperty(navigator, "languages", { value: [locale] });

  const state = params.get("verify-state");
  if (!["loading", "load-failure", "submitting", "save-failure"].includes(state)) return;

  const fetchFromWorker = window.fetch.bind(window);
  const expectedMethod = state === "submitting" || state === "save-failure" ? "POST" : "GET";
  let intercepted = false;
  window.fetch = async (input, options) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    const method = options?.method ?? (input instanceof Request ? input.method : "GET");
    if (
      !intercepted &&
      url.origin === location.origin &&
      url.pathname === "/api/greetings" &&
      method === expectedMethod
    ) {
      intercepted = true;
      if (state === "load-failure" || state === "save-failure") {
        throw new TypeError(`Verification: first ${expectedMethod} request failed`);
      }
      await new Promise((release) => {
        window.__releaseHelloRequest = release;
      });
    }
    return fetchFromWorker(input, options);
  };
})();
