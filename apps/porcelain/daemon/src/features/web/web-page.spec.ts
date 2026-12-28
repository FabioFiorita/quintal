import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { temporaryFolder } from "../../testing.ts";
import { webPage } from "./web-page.ts";

function builtApp() {
  const root = temporaryFolder();
  const folder = join(root, "dist");
  mkdirSync(join(folder, "assets"), { recursive: true });
  writeFileSync(join(folder, "index.html"), "<title>Porcelain</title>");
  writeFileSync(join(folder, "assets/app.js"), "start()");
  writeFileSync(join(root, "secret.txt"), "secret");
  return (path: string) => webPage(new Request(`http://daemon.test${path}`), folder);
}

test("every address opens the app, framed content stays on the daemon", async () => {
  const open = builtApp();
  for (const path of ["/", "/topics/one/claims"]) {
    const page = await open(path);
    expect(await page.text()).toContain("Porcelain");
    expect(page.headers.get("content-security-policy")).toContain("frame-src 'self'");
  }
  expect((await open("/assets/app.js")).headers.get("cache-control")).toContain("immutable");
});

test("only the app's own files are served", async () => {
  const open = builtApp();
  for (const path of ["/%2e%2e%2fsecret.txt", "/assets/..%2f..%2fsecret.txt", "/missing.js"]) {
    expect((await open(path)).status, path).toBe(404);
  }
});
