const { getDefaultConfig } = require("expo/metro-config");
const { withUniwindConfig } = require("uniwind/metro");

const config = getDefaultConfig(__dirname);

config.resolver.resolveRequest = (context, name, platform) =>
  platform === "android" && /^@expo\/ui(\/|$)/.test(name)
    ? { type: "empty" }
    : context.resolveRequest(context, name, platform);

module.exports = withUniwindConfig(config, {
  cssEntryFile: "./src/ui/theme.css",
  dtsFile: "./uniwind-types.d.ts",
});
