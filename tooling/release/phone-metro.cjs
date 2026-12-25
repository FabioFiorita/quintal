const { createRequire } = require("node:module");

/** Metro's settings for a phone app, from the packages installed in its own folder. */
module.exports = function phoneMetro(mobile) {
  const fromApp = createRequire(`${mobile}/package.json`);
  const { getDefaultConfig } = fromApp("expo/metro-config");
  const { withUniwindConfig } = fromApp("uniwind/metro");
  const config = getDefaultConfig(mobile);

  config.resolver.resolveRequest = (context, name, platform) =>
    platform === "android" && /^@expo\/ui(\/|$)/.test(name)
      ? { type: "empty" }
      : context.resolveRequest(context, name, platform);

  return withUniwindConfig(config, {
    cssEntryFile: "./src/ui/theme.css",
    dtsFile: "./uniwind-types.d.ts",
  });
};
