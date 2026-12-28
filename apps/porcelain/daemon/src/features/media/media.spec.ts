import { symlinkSync } from "node:fs";
import { join } from "node:path";
import { mediaTicketSchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { testDaemon, testRepository } from "../../testing.ts";

async function shown() {
  const { root, write } = testRepository();
  const daemon = testDaemon();
  const { id } = await daemon.review(root);
  write("../clip.mp4", "0123456789");
  write("../page/index.html", "<h1>Retries</h1>");
  write("../page/style.css", "h1 { color: red }");
  write("../page/notes.txt", "not served");
  write("../secret.css", "secret");
  symlinkSync("../secret.css", join(root, "../page/link.css"));
  await daemon.call("POST", `/topics/${id}/evidence`, {
    evidence: [
      { id: "clip", kind: "video", title: "Clip", after: { path: join(root, "../clip.mp4") } },
    ],
  });
  await daemon.call("PUT", `/topics/${id}/explainer/explainer`, {
    htmlPath: join(root, "../page/index.html"),
  });
  const answered = await daemon.call("POST", `/topics/${id}/media-ticket`);
  const { path } = mediaTicketSchema.parse(await answered.json());
  const get = (asset: string, range?: string) =>
    daemon.send("GET", path.replace(/^\/api/, "") + asset, { headers: range ? { range } : {} });
  return { ...daemon, id, get, path };
}

test("a video can be played from any point with nothing but its topic's ticket", async () => {
  const { get, send, id } = await shown();
  const whole = await get("/evidence/clip/media/after");
  expect(whole.status).toBe(200);
  expect(whole.headers.get("accept-ranges")).toBe("bytes");
  expect(await whole.text()).toBe("0123456789");
  for (const [range, text, written] of [
    ["bytes=2-4", "234", "bytes 2-4/10"],
    ["bytes=7-", "789", "bytes 7-9/10"],
    ["bytes=-2", "89", "bytes 8-9/10"],
    ["bytes=8-99", "89", "bytes 8-9/10"],
  ] as const) {
    const part = await get("/evidence/clip/media/after", range);
    expect(part.status, range).toBe(206);
    expect(part.headers.get("content-range")).toBe(written);
    expect(part.headers.get("content-length")).toBe(String(text.length));
    expect(await part.text()).toBe(text);
  }
  const past = await get("/evidence/clip/media/after", "bytes=10-");
  expect(past.status).toBe(416);
  expect(past.headers.get("content-range")).toBe("bytes */10");
  expect((await get("/evidence/clip/media/before")).status).toBe(404);
  expect((await send("GET", `/topics/${id}/evidence/clip/media/after`)).status).toBe(401);
});

test("an explainer runs in a sandbox that can't call out, and reads only its own folder", async () => {
  const { get } = await shown();
  const page = await get("/explainer/explainer/index.html");
  const html = await page.text();
  expect(html).toMatch(/^<h1>Retries<\/h1>\n<script>/);
  expect(html).toContain('porcelain: "selected"');
  const policy = page.headers.get("content-security-policy") ?? "";
  expect(policy).toContain("default-src 'self' 'unsafe-inline' data: blob:;");
  expect(policy).toContain("connect-src 'none';");
  expect(policy).toMatch(/sandbox allow-scripts$/);
  expect((await get("/explainer/explainer/style.css")).status).toBe(200);
  for (const asset of ["%2e%2e%2fsecret.css", "..%2fsecret.css", ".git/config"]) {
    expect((await get(`/explainer/explainer/${asset}`)).status, asset).toBe(403);
  }
  for (const asset of ["notes.txt", "link.css"]) {
    expect((await get(`/explainer/explainer/${asset}`)).status, asset).toBe(404);
  }
});

test("a ticket opens one topic's media, for a while, and nothing else", async () => {
  const { send, path, context, id } = await shown();
  const ticket = path.split("/")[3] ?? "";
  const clip = `/tickets/${ticket}/topics/${id}/evidence/clip/media/after`;
  expect((await send("GET", `/tickets/${ticket}/topics/${id}/claims`)).status).toBe(401);
  expect((await send("GET", clip.replace(id, context.store.machineId))).status).toBe(401);
  expect((await send("GET", clip.replace(ticket, `${ticket}0`))).status).toBe(401);
  context.now = () => "2026-01-06T12:00:00.000Z";
  expect((await send("GET", clip)).status).toBe(401);
});
