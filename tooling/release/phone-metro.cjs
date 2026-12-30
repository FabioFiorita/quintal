const { createRequire } = require("node:module");

/**
 * Metro's settings for a phone app, from the packages installed in its own folder. Metro also serves
 * the product's server to a development build, from the sandboxes `loadServer` imports.
 */
module.exports = function phoneMetro(mobile, loadServer) {
  const fromApp = createRequire(`${mobile}/package.json`);
  const { getDefaultConfig } = fromApp("expo/metro-config");
  const { withUniwindConfig } = fromApp("uniwind/metro");
  const config = getDefaultConfig(mobile);

  config.resolver.resolveRequest = (context, name, platform) =>
    platform === "android" && /^@expo\/ui(\/|$)/.test(name)
      ? { type: "empty" }
      : context.resolveRequest(context, name, platform);

  if (loadServer) {
    config.server.enhanceMiddleware = (metro) => {
      const { sandboxMiddleware } = fromApp("@quintal/api/sandbox/middleware");
      const serve = sandboxMiddleware(loadServer);
      return (request, response, next) =>
        serve(request, response, (error) => (error ? next(error) : metro(request, response, next)));
    };
  }

  return withUniwindConfig(config, {
    cssEntryFile: "./src/ui/theme.css",
    dtsFile: "./uniwind-types.d.ts",
  });
};
