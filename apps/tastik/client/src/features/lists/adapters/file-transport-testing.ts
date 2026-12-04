import { expect, test } from "vitest";
import type { FileTransport } from "./file-transport.ts";

export type FileServer = (request: Request) => Promise<Response>;

const url = "http://tastik.test/api/lists/a/items/b/attachments/c?name=beach+day.png";
const signedIn = { authorization: "Bearer token", "expo-origin": "tastik://" };

function bytes(size: number) {
  return Uint8Array.from({ length: size }, (_, index) => index % 251);
}

export function testFileTransport(create: (server: FileServer) => FileTransport) {
  test("uploads a file's bytes to the client's URL with its method and headers, and gives back the answer", async () => {
    const sent = bytes(2048);
    const received: { url: string; method: string; headers: Headers; bytes: Uint8Array }[] = [];
    const transport = create(async (request) => {
      const { url: target, method, headers } = request;
      received.push({
        url: target,
        method,
        headers,
        bytes: new Uint8Array(await request.arrayBuffer()),
      });
      return Response.json({ id: "c" }, { status: 201 });
    });
    const answer = await transport.upload(url, {
      method: "PUT",
      headers: { ...signedIn, "content-type": "image/png" },
      body: new Blob([sent], { type: "image/png" }),
    });
    expect(answer.status).toBe(201);
    expect(await answer.json()).toEqual({ id: "c" });
    expect(received).toMatchObject([{ url, method: "PUT" }]);
    const [request] = received;
    expect(request?.headers.get("authorization")).toBe("Bearer token");
    expect(request?.headers.get("expo-origin")).toBe("tastik://");
    expect(request?.headers.get("content-type")).toBe("image/png");
    expect(request?.bytes).toEqual(sent);
  });

  test("downloads a file's bytes from the client's URL with its headers", async () => {
    const stored = bytes(4096);
    const received: Request[] = [];
    const transport = create(async (request) => {
      received.push(request);
      return new Response(stored, { headers: { "content-type": "application/octet-stream" } });
    });
    const file = await transport.download(url, { headers: signedIn });
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(stored);
    expect(received.map((request) => request.url)).toEqual([url]);
    expect(received[0]?.headers.get("authorization")).toBe("Bearer token");
    expect(received[0]?.headers.get("expo-origin")).toBe("tastik://");
  });

  test("a refused download fails", async () => {
    const transport = create(async () =>
      Response.json({ error: "attachment_not_found" }, { status: 404 }),
    );
    await expect(transport.download(url, { headers: signedIn })).rejects.toBeDefined();
  });
}
