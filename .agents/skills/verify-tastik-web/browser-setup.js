(() => {
  const locale = new URLSearchParams(location.search).get("verify-locale");
  if (locale) Object.defineProperty(navigator, "languages", { value: [locale] });
})();
