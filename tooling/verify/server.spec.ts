import { expect, test } from "vitest";
import { requestParts } from "./server.ts";

test("what follows a path becomes headers and one body", async () => {
  expect(
    await requestParts(["Time-Zone:America/Sao_Paulo", '{"name":"Losartana: 50 mg"}']),
  ).toEqual({
    headers: { "time-zone": "America/Sao_Paulo", "content-type": "application/json" },
    body: '{"name":"Losartana: 50 mg"}',
  });
  expect(await requestParts([])).toEqual({ headers: {}, body: undefined });
  await expect(requestParts(["{}", "{}"])).rejects.toThrow("Send one body");
});
