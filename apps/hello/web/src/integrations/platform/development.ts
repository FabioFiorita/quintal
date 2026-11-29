import { createLocalPlatform } from "./local.ts";

export function createDevelopmentPlatform(search: string) {
  const scenario = new URLSearchParams(search).get("verify-export");
  if (scenario === "cancelled") return createLocalPlatform(async () => undefined);
  if (scenario === "failed") {
    return createLocalPlatform(async () => {
      throw new Error("Verification: could not write the export");
    });
  }
  if (scenario === "pending") {
    return createLocalPlatform(
      () =>
        new Promise((resolve) => {
          window.addEventListener(
            "hello:release-export",
            () => resolve("/Downloads/greetings.json"),
            { once: true },
          );
        }),
    );
  }
  return createLocalPlatform();
}
