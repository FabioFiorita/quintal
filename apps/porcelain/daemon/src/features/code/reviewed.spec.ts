import { projectTreeSchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { testDaemon, testRepository } from "../../testing.ts";
import { reviewedFolders } from "./reviewed.ts";

const tree = [
  "package.json",
  "apps/crew/package.json",
  "apps/crew/tsconfig.json",
  "apps/crew/src/pages/one.ts",
  "apps/crew/src/pages/one.test.ts",
  "apps/crew/src/pages/two.ts",
  "apps/crew/src/server.ts",
  "apps/office/web/package.json",
  "apps/office/web/src/shifts.ts",
  "apps/office/server/package.json",
  "apps/office/server/src/shifts.ts",
  "apps/office/phone/package.json",
  "apps/office/phone/src/shifts.ts",
  "packages/libs/db/package.json",
  "packages/libs/db/src/people.ts",
  "packages/libs/ui/package.json",
  "packages/libs/ui/src/button.ts",
  "packages/libs/map/package.json",
  "packages/libs/map/src/pin.ts",
];
const foldersFor = (...reviews: string[][]) =>
  reviewedFolders(tree, reviews).map(({ folder }) => folder);

test("an app shows the code beside each change, without its settings and tests", () => {
  const changed = ["apps/crew/src/pages/one.ts", "apps/crew/tsconfig.json"];
  expect(reviewedFolders(tree, [changed])).toEqual([
    { folder: "apps/crew", paths: ["apps/crew/src/pages/one.ts", "apps/crew/src/pages/two.ts"] },
  ]);
  expect(foldersFor(["apps/crew/src/pages/one.test.ts", "README.md"])).toEqual([]);
});

test("the newest review comes first, and a folder shows once", () => {
  const database = ["packages/libs/db/src/people.ts"];
  const crew = ["apps/crew/src/server.ts", "packages/libs/db/src/people.ts"];
  expect(foldersFor(database, crew)).toEqual(["packages/libs/db", "apps/crew"]);
});

test("a product changed in most of its packages is one folder", () => {
  const [web, server] = ["apps/office/web/src/shifts.ts", "apps/office/server/src/shifts.ts"];
  expect(foldersFor([web])).toEqual(["apps/office/web"]);
  expect(foldersFor([web], [web, server])).toEqual(["apps/office"]);
});

test("a project that is a single app has no folders to choose from", () => {
  expect(reviewedFolders(["package.json", "src/one.ts"], [["src/one.ts"]])).toEqual([]);
  expect(reviewedFolders(["app/package.json", "app/one.ts"], [["app/one.ts"]])).toEqual([]);
});

test("a folder that isn't in the main checkout yet waits for it", () => {
  expect(foldersFor(["apps/kiosk/src/new.ts", "apps/crew/src/old/gone.ts"])).toEqual([]);
});

test("a review's folders are there from its first change until it's archived", async () => {
  const { root, git, write, commit } = testRepository();
  git("switch", "--quiet", "main");
  commit("Two apps", {
    "apps/crew/package.json": "{}\n",
    "apps/crew/src/page.ts": "export {};\n",
    "apps/office/package.json": "{}\n",
    "apps/office/src/pay.ts": "export {};\n",
  });
  git("switch", "--quiet", "--create", "page");
  const { call, review } = testDaemon();
  const { id, projectId } = await review(root);
  const reviewed = async () =>
    projectTreeSchema
      .parse(await (await call("GET", `/projects/${projectId}/tree`)).json())
      .reviewed?.map(({ folder }) => folder);
  expect(await reviewed()).toEqual([]);
  write("apps/crew/src/page.ts", "export const page = 1;\n");
  write("apps/office/src/new.ts", "export {};\n");
  expect(await reviewed()).toEqual(["apps/crew", "apps/office"]);
  git("add", "--all");
  git("commit", "--quiet", "--message=Both");
  expect(await reviewed()).toEqual(["apps/crew", "apps/office"]);
  expect((await call("PUT", `/topics/${id}/archive`, { archived: true })).status).toBeLessThan(300);
  expect(await reviewed()).toEqual([]);
});
