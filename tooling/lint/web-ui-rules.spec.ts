import { expect, test } from "vitest";
import { lintSamples } from "./lint-snippet.ts";

const lint = lintSamples();

const styled = lint.apps({
  "site/src/features/badge.tsx":
    'export const Badge = () => <span style={{ background: "#0f5f43" }}>3</span>;',
  "web/src/features/dot.tsx":
    'export const Dot = () => <svg><circle r="2" fill="#ff9500" /></svg>;',
  "desktop/src/renderer/note.tsx": "export const Note = () => <p style={{ padding: 4 }}>Hi</p>;",
});

test("web UI in a site, web app or desktop renderer fails on inline styles and raw colors", () => {
  const result = styled();
  expect(result.stdout).toMatch(/site\/src\/features\/badge\.tsx.*shadcn\(no-inline-styles\)/);
  expect(result.stdout).toMatch(/web\/src\/features\/dot\.tsx.*shadcn\(no-raw-colors\)/);
  expect(result.stdout).toMatch(/desktop\/src\/renderer\/note\.tsx.*shadcn\(no-inline-styles\)/);
});
