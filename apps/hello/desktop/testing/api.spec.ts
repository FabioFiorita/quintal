import { once } from "node:events";
import { createServer } from "node:http";
import { expect, test } from "vitest";
import { forwardApiRequest, readApiOrigin, upstreamUrl } from "../src/api.mjs";

test("uses loopback HTTP in development and requires an explicit HTTPS origin in production", () => {
  expect(readApiOrigin(undefined, true).href).toBe("http://127.0.0.1:8787/");
  expect(readApiOrigin("https://api.example.test", false).href).toBe("https://api.example.test/");
  expect(() => readApiOrigin(undefined, false)).toThrow("HELLO_DESKTOP_API_ORIGIN");
  expect(() => readApiOrigin("https://api.example.test", true)).toThrow("loopback HTTP");
  expect(() => readApiOrigin("http://127.0.0.1:8787", false)).toThrow("deployed HTTPS");
});

test.each([
  "https://user:password@api.example.test",
  "https://api.example.test/path",
  "https://api.example.test/?debug=1",
  "https://api.example.test/#debug",
])("rejects settings that are more than an origin", (setting) => {
  expect(() => readApiOrigin(setting, false)).toThrow("HELLO_DESKTOP_API_ORIGIN");
});

test("a request path and query cannot change the configured host", () => {
  const origin = readApiOrigin("http://127.0.0.1:8787", true);
  const request = new URL("hello://app/api//other.example.test/greetings?page=2");
  const target = upstreamUrl(origin, request);
  expect(target.href).toBe("http://127.0.0.1:8787//other.example.test/greetings?page=2");
});

test("refuses an upstream redirect without sending a second request", async () => {
  const received: (string | undefined)[] = [];
  const server = createServer((request, response) => {
    received.push(request.url);
    if (request.url === "/redirect") response.writeHead(302, { location: "/second" });
    response.end();
  }).listen(0, "127.0.0.1");

  try {
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("No local HTTP port.");
    const origin = readApiOrigin(`http://127.0.0.1:${address.port}`, true);
    const url = new URL("hello://app/api/redirect");
    expect((await forwardApiRequest(new Request(url), url, origin)).status).toBe(502);
    expect(received).toEqual(["/redirect"]);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
