import {
  fileSchema,
  lookedSchema,
  samplesOfChangeSchema,
  samplesOfProjectSchema,
} from "@porcelain/contracts";
import { expect, test } from "vitest";
import type { AskChecker } from "../claims/checker.ts";
import { testDaemon, testRepository } from "../../testing.ts";
import { mainFolders } from "./folders.ts";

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
  const { call, published } = daemon;
  const look = async (area: string) =>
    lookedSchema.parse(await (await call("POST", at, { area })).json());
  const read = async () => samplesOfProjectSchema.parse(await (await call("GET", at)).json());
  const file = (path: string, area = "forms") =>
    call("GET", `${at}/file?${new URLSearchParams({ area, path })}`);
  return { ...repository, look, read, file, published, letItFail };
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
  const { look, read, published, letItFail } = await project([sample]);
  await look("forms");
  const failing = look("boats");
  await expect.poll(async () => (await read()).reading).toEqual(["boats"]);
  published.length = 0;
  letItFail();
  expect(await failing).toEqual({ problem: "checker_timed_out" });
  expect(published.map(({ type }) => type)).toEqual(["project.updated"]);
  const { looks, reading } = await read();
  expect(looks.map(({ area }) => area)).toEqual(["forms"]);
  expect(reading).toEqual([]);
});

test("a project starts with its largest folders", () => {
  const files = (folder: string, count: number) =>
    Array.from({ length: count }, (_, at) => `${folder}/${at}.ts`);
  const code = [
    ...files("apps/shop/web/src", 30),
    ...files("apps/shop/server/src", 20),
    ...files("packages/ui/src", 10),
    ...files("one-off", 1),
    "index.ts",
  ];
  expect(mainFolders(code)).toEqual([
    "apps/shop/web/src",
    "apps/shop/server/src",
    "packages/ui/src",
  ]);
  expect(mainFolders(["index.ts"])).toEqual([]);
});

test("a change's samples stay inside the code it wrote", async () => {
  const { root, git, commit } = testRepository();
  git("switch", "--quiet", "main");
  commit("Add a form", { "src/forms/ferry.ts": form("ferry"), "src/forms/gone.ts": form("gone") });
  git("switch", "--quiet", "-c", "more-forms");
  git("rm", "--quiet", "src/forms/gone.ts");
  commit("Add more forms", {
    "src/forms/pier.ts": form("pier"),
    "src/forms/boat.ts": form("boat"),
    "src/forms/old.ts": form("old"),
    "src/forms/pier.test.ts": "test.todo();\n",
  });
  const asked: string[] = [];
  const askChecker: AskChecker = async ({ prompt, schema }) => {
    asked.push(prompt);
    const samples = [sample, { ...sample, path: "src/forms/ferry.ts", opening: form("ferry") }];
    return { checkedBy: "claude", value: schema.parse({ samples }), problem: null };
  };
  const { call, review } = testDaemon({ askChecker });
  const { id, headSha } = await review(root);
  const at = `/topics/${id}/samples`;
  const read = async () => samplesOfChangeSchema.parse(await (await call("GET", at)).json());
  expect(await read()).toEqual({ look: null, reading: false });
  expect(lookedSchema.parse(await (await call("POST", at)).json())).toEqual({ problem: null });
  expect(asked[0]).toContain("src/forms/pier.ts new +5 -0");
  expect(asked[0]).not.toMatch(/gone|ferry|pier\.test/);
  const { look } = await read();
  expect(look?.headSha).toBe(headSha);
  expect(look?.samples.map(({ path, startLine, alike }) => ({ path, startLine, alike }))).toEqual([
    {
      path: "src/forms/pier.ts",
      startLine: 3,
      alike: [
        { path: "src/forms/boat.ts", differs: null },
        { path: "src/forms/old.ts", differs: "Saves by itself" },
      ],
    },
  ]);
});
