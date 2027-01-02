import { expect, test } from "vitest";
import { supportKind } from "./supporting.ts";

test.each([
  [
    "tests",
    "src/plan/plan.spec.ts src/plan/plan.mock.ts test/checkout.test.ts pkg/limit_test.go tests/test_limit.py",
  ],
  ["tests", "src/AppTests.swift src/__snapshots__/a.snap src/fixtures/order.json e2e/pay.ts"],
  ["docs", "README.md src/plan/NOTES.md docs/diagram.svg LICENSE guide/start.mdx"],
  ["agents", "AGENTS.md apps/web/CLAUDE.md .claude/settings.json .agents/skills/ship/run.sh"],
  ["setup", ".github/workflows/check.yml .env.example apps/web/.storybook/main.ts Dockerfile"],
  ["setup", "infra/lib/stack.ts packages/scripts/src/release.ts modules/network/main.tf"],
  [
    "setup",
    "package.json apps/web/tsconfig.build.json vite.config.ts deny.toml biome.json lint/no-any.grit",
  ],
  ["generated", "pnpm-lock.yaml Cargo.lock src/routeTree.gen.ts src/generated/api.ts api.pb.go"],
])("%s: %s", (kind, paths) => {
  for (const path of paths.split(" ")) expect([path, supportKind(path)]).toEqual([path, kind]);
});

test("code that only sounds like support stays in the review", () => {
  const code = [
    "src/infrastructure/database.ts",
    "src/deploy/start.ts",
    "src/auth/auth.config.ts",
    "src/pricing/rules.yaml",
    "app/docs/page.tsx",
    "src/latest.ts",
    "src/contest.ts",
    "src/inspector.ts",
    "src/generate.ts",
    "db/migrations/0042_seats.sql",
    "scale.ts",
  ];
  expect(code.filter((path) => supportKind(path) !== null)).toEqual([]);
});
