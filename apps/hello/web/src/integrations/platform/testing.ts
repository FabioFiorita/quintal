import type { Greeting } from "@hello/contracts";
import { expect, test } from "vitest";
import type { PlatformBridge } from "./platform.ts";

const greetings: Greeting[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Ada Lovelace",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    name: "João",
    createdAt: "2026-01-01T00:00:01.000Z",
  },
];

export function testPlatformExport(
  setup: (pick: "file" | "cancel") => {
    bridge: PlatformBridge;
    location: string;
    read: () => string | undefined | Promise<string | undefined>;
  },
) {
  test("writes the greetings to the chosen location", async () => {
    const { bridge, location, read } = setup("file");
    await expect(bridge.exportGreetings(greetings)).resolves.toEqual({ status: "saved", location });
    expect(JSON.parse((await read()) ?? "null")).toEqual(greetings);
  });

  test("returns cancellation without writing", async () => {
    const { bridge, read } = setup("cancel");
    await expect(bridge.exportGreetings(greetings)).resolves.toEqual({ status: "cancelled" });
    expect(await read()).toBeUndefined();
  });
}
