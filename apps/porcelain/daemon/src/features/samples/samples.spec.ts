import { fileSchema, lookedSchema, samplesOfProjectSchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import type { AskChecker } from "../../checker.ts";
import { testDaemon, testRepository } from "../../testing.ts";

const form = (name: string) =>
  `import { save } from "../save.ts";\n\nexport function ${name}Form() {\n  return save("${name}");\n}\n`;

const sample = {
  part: "Form",
  text: "Keeps what the person types\n and saves it.",
  path: "./src/forms/pier.ts",
  first: 2,
  last: 4,
  opening: "export function pierForm() {",
  like: ["src/forms/*.ts"],
  except: ["src/forms/index.ts", "src/forms/old.ts"],
  different: [
    { path: "src/forms/old.ts", how: "Saves by itself" },
    { path: "src/forms/gone.ts", how: "Isn't there" },
  ],
};

async function project(samples: readonly object[]) {
  const repository = testRepository();
  const { root, git, commit } = repository;
  git("switch", "--quiet", "main");
  commit("Add the forms", {
    "src/forms/pier.ts": form("pier"),
    "src/forms/boat.ts": form("boat"),
    "src/forms/old.ts": form("old"),
    "src/forms/index.ts": 'export * from "./pier.ts";\n',
    "src/forms/pier.test.ts": "test.todo();\n",
    "src/secret.ts": 'export const secret = "no";\n',
  });
  const answers = { samples, areas: [" The  boats ", ""] };
  const { promise: failed, resolve: letItFail } = Promise.withResolvers<void>();
  const askChecker: AskChecker = async ({ prompt, schema }) => {
    if (prompt.includes("<part>forms</part>")) {
      return { checkedBy: "claude", value: schema.parse(answers), problem: null };
    }
    await failed;
    return { checkedBy: null, value: null, problem: "checker_timed_out" };
  };
  const daemon = testDaemon({ askChecker });
  const { projectId } = await daemon.review(root);
  const at = `/projects/${projectId}/samples`;
  const { call, store } = daemon;
  const look = async (area: string) =>
    lookedSchema.parse(await (await call("POST", at, { area })).json());
  const read = async () => samplesOfProjectSchema.parse(await (await call("GET", at)).json());
  const file = (path: string, area = "forms") =>
    call("GET", `${at}/file?${new URLSearchParams({ area, path })}`);
  return { ...repository, look, read, file, projectId, store, letItFail };
}

test("a sample's lines and the files like it come from Git, whatever the agent says", async () => {
  const { look, read } = await project([
    sample,
    { ...sample, opening: "export function harborForm() {" },
    { ...sample, path: "../secret.ts" },
  ]);
  expect(await look("forms")).toEqual({ problem: null });
  const { headSha, looks } = await read();
  expect(looks).toHaveLength(1);
  expect(looks[0]).toMatchObject({ area: "forms", headSha, areas: ["The boats"] });
  expect(looks[0]?.samples).toEqual([
    {
      part: "Form",
      text: "Keeps what the person types and saves it.",
      path: "src/forms/pier.ts",
      startLine: 3,
      endLine: 5,
      opening: 'export function pierForm() {\n  return save("pier");\n}',
      alike: [
        { path: "src/forms/boat.ts", differs: null },
        { path: "src/forms/old.ts", differs: "Saves by itself" },
      ],
    },
  ]);
});

test("a file opens as it was read, and only when a sample names it", async () => {
  const { look, read, file, commit } = await project([sample]);
  await look("forms");
  const before = await read();
  commit("Rename the pier", { "src/forms/pier.ts": form("quay") });
  const { headSha, looks } = await read();
  expect(looks).toEqual(before.looks);
  expect(headSha).not.toBe(before.headSha);
  const opened = await file("src/forms/pier.ts");
  expect(fileSchema.parse(await opened.json()).content).toBe(form("pier"));
  expect((await file("src/forms/old.ts")).status).toBe(200);
  expect((await file("src/secret.ts")).status).toBe(404);
  expect((await file("src/forms/pier.ts", "boats")).status).toBe(404);
});

test("a part says it is being read until it fails, and keeps the samples that were there", async () => {
  const { look, read, projectId, store, letItFail } = await project([sample]);
  await look("forms");
  const failing = look("boats");
  await expect.poll(async () => (await read()).reading).toEqual(["boats"]);
  const before = store.news().projects;
  letItFail();
  expect(await failing).toEqual({ problem: "checker_timed_out" });
  expect(store.news().projects).toEqual([{ projectId, changedAt: expect.any(String) }]);
  expect(store.news().projects).not.toEqual(before);
  const { looks, reading } = await read();
  expect(looks.map(({ area }) => area)).toEqual(["forms"]);
  expect(reading).toEqual([]);
});
