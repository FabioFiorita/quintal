import { expect, test } from "vitest";
import { machineAddress, readLink } from "./link.ts";

test.each([
  ["http://100.64.0.7:4920/#token=abc_-9", { address: "http://100.64.0.7:4920", token: "abc_-9" }],
  ["  https://Studio.example/#token=abc\n", { address: "https://studio.example", token: "abc" }],
  [
    "http://studio:4920/topics/1#from=mail&token=abc",
    { address: "http://studio:4920", token: "abc" },
  ],
  ["abc_-9", { token: "abc_-9" }],
  ["#token=abc", { token: "abc" }],
])("reads what somebody pasted: %s", (pasted, read) => {
  expect(readLink(pasted)).toEqual(read);
});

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
