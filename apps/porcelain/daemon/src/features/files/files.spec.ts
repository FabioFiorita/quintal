import {
  fileLayoutSchema,
  filesFoundSchema,
  layoutOf,
  suggestedLayoutSchema,
} from "@porcelain/contracts";
import { expect, test } from "vitest";
import { testDaemon, testRepository } from "../../testing.ts";
import type { AskChecker } from "../claims/checker.ts";

const agentSays =
  (answer: () => unknown, seen: string[] = []): AskChecker =>
  async ({ prompt, schema }) => {
    seen.push(prompt);
    return { checkedBy: "claude", value: schema.parse(answer()), problem: null };
  };

const monorepo = {
  "apps/desk/src/main.ts": "export const desk = 1;\n",
  "apps/desk/src/seats.ts":
    "import { db } from './db.ts';\n\nexport function ownsSeat(person, seat) {\n  return seat.owner === person.id;\n}\n",
  "apps/kiosk/main.ts": "export const kiosk = 1;\n",
  "vendor/maps/tiles.js": "ownsSeat();\n",
};

test("what the person pins or hides is kept for the project and beats every suggestion", async () => {
  const repository = testRepository();
  repository.commit("Add the apps", monorepo);
  const pin = (path: string) => ({ path, reason: "People work here." });
  const agent = () => ({
    pin: [pin("apps/desk/"), pin("vendor"), pin("apps/gone"), pin("../outside")],
    hide: [pin("apps/kiosk"), pin("docs")],
  });
  const seen: string[] = [];
  const { call, review } = testDaemon({ askChecker: agentSays(agent, seen) });
  const { projectId } = await review(repository.root);
  const files = `/projects/${projectId}/files`;
  const choose = async (path: string, place: string) =>
    fileLayoutSchema.parse(await (await call("PUT", `${files}/choice`, { path, place })).json());

  await choose("vendor", "hidden");
  const suggested = suggestedLayoutSchema.parse(
    await (await call("POST", `${files}/suggestion`, {})).json(),
  );
  expect(suggested.layout.suggestion?.items).toMatchObject([
    { path: "apps/desk", place: "pinned", files: 2 },
    { path: "apps/kiosk", place: "hidden" },
    { path: "docs", place: "hidden" },
  ]);
  expect(suggested.layout.choices).toHaveLength(1);
  expect(seen[0]).toContain("The person already decided these, so leave them out: vendor");

  await choose("apps", "pinned");
  const accepted = ["apps/desk", "apps/kiosk", "docs"];
  await call("PUT", `${files}/suggestion`, { accepted });
  await choose("docs", "plain");
  const kept = fileLayoutSchema.parse(await (await call("GET", files)).json());
  expect(kept.suggestion).toBeNull();
  const placeOf = (path: string) => layoutOf(kept.choices).choiceFor(path)?.place;
  expect(placeOf("apps/kiosk/main.ts")).toBe("pinned");
  expect(placeOf("vendor/maps/tiles.js")).toBe("hidden");
  expect(placeOf("docs/notes.md")).toBe("plain");
  expect(placeOf("src/retry.ts")).toBeUndefined();
});

test("a synced project's copy says nothing about pins, hides or suggestions", async () => {
  const { root } = testRepository();
  const sent: unknown[] = [];
  const cloud = {
    putTopic: async (copy: unknown) => void sent.push(copy),
    deleteProject: async () => {},
  };
  const { call, review } = testDaemon({ cloud });
  const topic = await review(root, "synced");
  await call("PUT", `/projects/${topic.projectId}/files/choice`, { path: "docs", place: "hidden" });
  await call("POST", `/topics/${topic.id}/sync`);
  expect(sent).toHaveLength(1);
  expect(JSON.stringify(sent)).not.toMatch(/hidden|"docs"/);
});

test("a place counts only when Git lists the file and the line says it", async () => {
  const repository = testRepository();
  repository.commit("Add the apps", { ...monorepo, ".gitignore": ".env\n" });
  repository.write(".env", "OWNER_KEY=1\n");
  const place = { startLine: 1, endLine: 3, reason: " It compares\nthe owner. " };
  const owns = "export function ownsSeat(person, seat) {";
  const matches = [
    { ...place, path: "../../etc/passwd", firstLine: "root" },
    { ...place, path: ".git/config", firstLine: "[core]" },
    { ...place, path: ".env", firstLine: "OWNER_KEY=1" },
    { ...place, path: "apps/desk/src/owner.ts", firstLine: owns },
    { ...place, path: "apps/desk/src/main.ts", firstLine: "export const nothing = 1;" },
    { ...place, path: "apps/desk/src/seats.ts", firstLine: owns },
    { ...place, path: "apps/desk/src/seats.ts", firstLine: "return seat.owner === person.id;" },
    { ...place, path: "vendor/maps/tiles.js", firstLine: "ownsSeat();", endLine: 9000 },
  ];
  const seen: string[] = [];
  const { call, review } = testDaemon({ askChecker: agentSays(() => ({ matches }), seen) });
  const topic = await review(repository.root);
  await call("PUT", `/projects/${topic.projectId}/files/choice`, {
    path: "vendor",
    place: "hidden",
  });
  const ask = () =>
    call("POST", `/topics/${topic.id}/files/ask`, { question: "Who ownsSeat 14A?" });
  const found = filesFoundSchema.parse(await (await ask()).json());
  expect(found.matches).toEqual([
    { path: "apps/desk/src/seats.ts", startLine: 3, endLine: 5, reason: "It compares the owner." },
    { path: "vendor/maps/tiles.js", startLine: 1, endLine: 1, reason: "It compares the owner." },
  ]);
  expect(seen[0]).toContain("- apps/desk/src/seats.ts\n- vendor/maps/tiles.js");

  repository.git("switch", "--quiet", "main");
  expect(await (await ask()).json()).toMatchObject({ error: "wrong_branch" });
  expect(seen).toHaveLength(1);
});

test("a topic with no worktree is answered from its own branch, whatever is checked out", async () => {
  const repository = testRepository();
  repository.commit("Add the apps", monorepo);
  repository.git("switch", "--quiet", "main");
  repository.commit("Start the desk elsewhere", {
    "apps/desk/src/other.ts": "export const other = 1;\n",
  });
  const here = { startLine: 1, endLine: 1, reason: "Here." };
  const matches = [
    { ...here, path: "apps/desk/src/other.ts", firstLine: "export const other = 1;" },
    { ...here, path: "apps/desk/src/main.ts", firstLine: "export const desk = 1;" },
  ];
  const { call, review } = testDaemon({ askChecker: agentSays(() => ({ matches })) });
  const { projectId } = await review(repository.root);
  const saved = { projectId, slug: "away", title: "Away", baseRef: "main", branch: "feature" };
  const { id } = (await (await call("POST", "/topics", saved)).json()) as { id: string };
  const found = await call("POST", `/topics/${id}/files/ask`, { question: "Where is the desk?" });
  expect(await found.json()).toMatchObject({ matches: [{ path: "apps/desk/src/main.ts" }] });
});
