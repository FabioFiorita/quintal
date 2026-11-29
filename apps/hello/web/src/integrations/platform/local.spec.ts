import { createLocalPlatform } from "./local.ts";
import { testPlatformExport } from "./testing.ts";

testPlatformExport((pick) => {
  const location = "/Downloads/my-greetings.json";
  const bridge = createLocalPlatform(async () => (pick === "file" ? location : undefined));
  return { bridge, location, read: () => bridge.read(location) };
});
