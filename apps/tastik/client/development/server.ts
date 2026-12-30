import { openSandbox as openWith } from "@tastik/server/sandbox";
import type { SandboxSettings, SignedInSandbox } from "@quintal/api/sandbox/host";
import { openTastikSandbox } from "../src/sandbox.ts";
import { sampleLists } from "../src/starting-points.ts";

const day = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * day).toISOString();

export function openSandbox(settings: SandboxSettings) {
  return openWith(settings, {
    onAccountEmail: ({ email, kind, link }) => console.info(`EMAIL ${email} ${kind} ${link}`),
  });
}

export async function openSamples(
  host: string,
  { userAgent }: { userAgent: string },
): Promise<SignedInSandbox> {
  const client = await openTastikSandbox({
    host,
    newId: () => crypto.randomUUID(),
    lists: sampleLists,
    userAgent,
    otherDevices: [
      {
        userAgent:
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        lastActiveAt: daysAgo(2),
      },
      { userAgent: "Tastik (iPad; iOS 18.2)", lastActiveAt: daysAgo(9) },
    ],
  });
  return client.opened;
}
