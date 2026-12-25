import { keptOnDevice } from "@quintal/api/client";
import { memoryStorage } from "@quintal/api/client/local";
import { expect, test } from "vitest";
import { sendOnce } from "./send-once.ts";

async function keptNote() {
  const device = keptOnDevice<string, null>(memoryStorage(), "note", {
    start: null,
    read: (saved) => (typeof saved === "string" ? saved : undefined),
  });
  await device.save("Milk");
  const sent: string[] = [];
  return {
    device,
    sent,
    send: (failure?: string) =>
      sendOnce({
        device,
        send: async (note) => {
          if (failure) throw new Error(failure);
          sent.push(note);
          return note;
        },
        madeElsewhere: (error) => (error as Error).message === "made",
        neverMade: (error) => (error as Error).message === "refused",
      }),
  };
}

test("what was made before the account is sent once, also after a request that failed", async () => {
  const { device, sent, send } = await keptNote();
  await expect(send("offline")).rejects.toThrow("offline");
  expect(await device.saved()).toBe("Milk");
  expect(await send()).toBe("Milk");
  expect(await send()).toBeUndefined();
  expect(sent).toEqual(["Milk"]);
});

test("one the account made elsewhere is forgotten", async () => {
  const { device, send } = await keptNote();
  expect(await send("made")).toBeUndefined();
  expect(await device.saved()).toBeNull();
});

test("one the account will never take is forgotten, and the reason still reaches the screen", async () => {
  const { device, send } = await keptNote();
  await expect(send("refused")).rejects.toThrow("refused");
  expect(await device.saved()).toBeNull();
});
