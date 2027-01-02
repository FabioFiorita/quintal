import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  interface ProvidedContext {
    pages: string;
  }
}

export default async function buildPages({ provide }: TestProject) {
  const pages = mkdtempSync(join(tmpdir(), "porcelain-pages-"));
  process.env.VITE_PORCELAIN_INTEGRATIONS = "local";
  await build({
    root: fileURLToPath(new URL("..", import.meta.url)),
    logLevel: "error",
    build: { outDir: pages, emptyOutDir: true, reportCompressedSize: false },
  });
  provide("pages", pages);
  return () => rmSync(pages, { recursive: true, force: true });
}
