import { expect, test } from "vitest";
import { machineAddress, readLink } from "./link.pure.ts";

test.each([
  ["http://100.64.0.7:4920/#token=abc_-9", { address: "http://100.64.0.7:4920", token: "abc_-9" }],
  ["  https://Studio.example/#token=abc\n", { address: "https://studio.example", token: "abc" }],
  [
    "http://studio:4920/topics/1#from=mail&token=abc",
    { address: "http://studio:4920", token: "abc" },
  ],
  ["http://ana:secret@studio:4920/#token=abc", { token: "abc" }],
  ["http://studio:99999/#token=abc", { token: "abc" }],
  ["abc_-9", { token: "abc_-9" }],
  ["#token=abc", { token: "abc" }],
])("reads what somebody pasted or scanned: %s", (pasted, read) => {
  expect(readLink(pasted)).toEqual(read);
});

test.each([
  [" http://Studio:4920/ ", "http://studio:4920"],
  ["100.64.0.7:4920", "http://100.64.0.7:4920"],
  ["http://[fd7a::7]:4920", "http://[fd7a::7]:4920"],
  ["https://studio.example/topics?view=claims", "https://studio.example"],
])("reads the machine's address in %j", (written, address) => {
  expect(machineAddress(written)).toBe(address);
});

test.each([
  "http://ana@studio:4920",
  "http://ana:secret@studio",
  "studio@outside.example",
  "http://studio\\@outside.example",
  "http:studio",
  "http://studio:",
  "http://300.1.1.1",
  "ftp://studio",
  "two words",
  "",
])("finds no address in %j", (written) => {
  expect(machineAddress(written)).toBeUndefined();
});
