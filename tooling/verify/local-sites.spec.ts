import { expect, onTestFinished, test } from "vitest";
import { localSite } from "./local-sites.ts";

test("callers that leave while the server starts don't stop it", async () => {
  const site = await localSite();
  onTestFinished(site.stop);
  const ask = (signal?: AbortSignal) =>
    fetch(site.origin, { method: "POST", body: "{}", ...(signal && { signal }) });
  await expect(ask(AbortSignal.timeout(50))).rejects.toThrow();
  await expect(ask(AbortSignal.timeout(50))).rejects.toThrow();
  site.answer(async (request) => Response.json(await request.json()));
  expect((await ask()).status).toBe(200);
});
