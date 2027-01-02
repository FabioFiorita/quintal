const forIos = process.argv.includes("ios");
const androidOptions = ["icon", "color", "defaultChannel"];

function withoutAndroidOptions(plugin) {
  const [name, options] = [plugin].flat();
  if (name !== "expo-notifications") return plugin;
  const shared = Object.entries(options ?? {}).filter(([key]) => !androidOptions.includes(key));
  return shared.length ? [name, Object.fromEntries(shared)] : name;
}

function withoutAndroidSettings(contents) {
  const config = JSON.parse(contents);
  const { adaptiveIcon, package: id } = config.android;
  const plugins = config.plugins.map((plugin) => JSON.stringify(withoutAndroidOptions(plugin)));
  return JSON.stringify({
    ...config,
    android: { adaptiveIcon, package: id },
    plugins: plugins.sort().map((plugin) => JSON.parse(plugin)),
  });
}

module.exports = {
  fileHookTransform: (source, chunk) =>
    forIos && source.type === "contents" && source.id === "expoConfig"
      ? withoutAndroidSettings(chunk)
      : chunk,
};
