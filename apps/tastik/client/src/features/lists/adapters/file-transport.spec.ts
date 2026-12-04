import { describe } from "vitest";
import { fetchFileTransport } from "./file-transport.ts";
import { testFileTransport } from "./file-transport-testing.ts";

describe("fetch file transport", () => {
  testFileTransport((server) =>
    fetchFileTransport((input, init) => server(new Request(input, init))),
  );
});
