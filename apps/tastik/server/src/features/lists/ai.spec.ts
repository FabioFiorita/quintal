import { expect, test } from "vitest";
import { limits } from "@tastik/contracts";
import { smartAddRequest } from "./ai.ts";

const house = { name: "House", kind: "simple" } as const;

test("Smart Add shows the model the list's tags and asks for a short name with the details in notes", () => {
  const request = smartAddRequest(house, [{ name: "Repairs" }, { name: "Garden" }], "fix the sink");
  expect(request.prompt).toContain('Tags: ["Repairs","Garden"]');
  expect(request.instructions).toMatch(/short title/);
  expect(request.instructions).toMatch(/put those details in notes/);
  expect(request.instructions).toMatch(/link .* in url/);
  expect(
    request.schema.parse({
      items: [
        {
          name: "Fix the sink",
          kind: null,
          count: null,
          amount: null,
          stage: null,
          notes: "Leaking under the cabinet.",
          url: null,
          tag: "Repairs",
        },
      ],
    }).items[0],
  ).toMatchObject({ name: "Fix the sink", notes: "Leaking under the cabinet." });
});

test("Smart Add says when the list has no tags", () => {
  expect(smartAddRequest(house, [], "milk").prompt).toContain("Tags: none");
});

test("Smart Add tells the model how many items it may make, and to group small things rather than leave any out", () => {
  const request = smartAddRequest(house, [], "a very long note");
  expect(request.instructions).toContain(`at most ${limits.smartAddItems} items`);
  expect(request.instructions).toMatch(/nothing the note mentions is left out/);
});
