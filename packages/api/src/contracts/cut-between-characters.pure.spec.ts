import { expect, test } from "vitest";
import { cutBetweenCharacters } from "./cut-between-characters.pure.ts";

test("text cut to a limit never ends in half a character", () => {
  expect(cutBetweenCharacters(`${"a".repeat(119)}😀`, 120)).toBe("a".repeat(119));
  expect(cutBetweenCharacters(`${"a".repeat(118)}😀`, 120)).toBe(`${"a".repeat(118)}😀`);
  expect(cutBetweenCharacters("👩‍💻 done", 3)).toBe("👩");
  expect(cutBetweenCharacters("short", 120)).toBe("short");
});
