import { serializeGreetings, type PlatformBridge } from "./platform.ts";

export function createLocalPlatform(
  chooseLocation: () => Promise<string | undefined> = async () => "/Downloads/greetings.json",
) {
  const files = new Map<string, string>();

  return {
    read: (location: string) => files.get(location),
    exportGreetings: async (greetings) => {
      const location = await chooseLocation();
      if (location === undefined) return { status: "cancelled" };
      files.set(location, serializeGreetings(greetings));
      return { status: "saved", location };
    },
  } satisfies PlatformBridge & { read(location: string): string | undefined };
}
