import { expect, test } from "vitest";
import { rendererFile } from "../src/files.mjs";

test("serves the web app's built files with their types", () => {
  expect(rendererFile("/assets/index-a1B2.js")).toEqual({
    file: "assets/index-a1B2.js",
    contentType: "text/javascript",
  });
  expect(rendererFile("/assets/module.no-external-DM5nG8RE.js")).toEqual({
    file: "assets/module.no-external-DM5nG8RE.js",
    contentType: "text/javascript",
  });
  expect(rendererFile("/assets/index-a1B2.css").contentType).toBe("text/css");
  expect(rendererFile("/assets/figtree-latin-wght-normal-a1B2.woff2").contentType).toBe(
    "font/woff2",
  );
  expect(rendererFile("/favicon.svg").contentType).toBe("image/svg+xml");
});

test("answers every screen address with the app page", () => {
  for (const path of ["/", "/lists/abc", "/nowhere", "/assets/../main.mjs", "/main.mjs"]) {
    expect(rendererFile(path)).toEqual({ file: "index.html", contentType: "text/html" });
  }
});
