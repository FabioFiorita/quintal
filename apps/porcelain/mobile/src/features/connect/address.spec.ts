import { expect, test } from "vitest";
import { machineAddress } from "./address.ts";

test.each([
  [" http://Studio:4920/ ", "http://studio:4920"],
  ["100.64.0.7:4920", "http://100.64.0.7:4920"],
  ["https://studio.example", "https://studio.example"],
  ["http://studio:4920/topics", undefined],
  ["http://somebody@studio:4920", undefined],
  ["two words", undefined],
  ["", undefined],
])("reads the machine's address in %j", (written, address) => {
  expect(machineAddress(written)).toBe(address);
});
