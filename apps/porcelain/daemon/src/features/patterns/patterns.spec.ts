import { fileSchema, patternsOfProjectSchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { findPlacesIfWanted } from "../../actions/find-places.ts";
import type { AskChecker } from "../../checker.ts";
import { claudeChecks, testDaemon, testRepository } from "../../testing.ts";

const form = (name: string, after = "") =>
  `import { save } from "../save.ts";\n\nexport function ${name}Form() {\n  return save("${name}")${after};\n}\n`;

const piece = (name: string, first = 2) => ({
  path: `./src/forms/${name}.ts`,
  first,
  last: first + 2,
  opening: `export function ${name}Form() {`,
  key: { first: first + 1, last: first + 1 },
});

const silent = {
  name: "Says nothing",
  how: "A failed save\n shows nothing.",
  reason: null,
  sign: null,
  piece: piece("old"),
  files: [
    { path: "src/forms/old.ts", line: 4 },
    { path: "src/forms/gone.ts", line: 4 },
  ],
};
const loud = {
  name: "Says it failed",
  how: "A failed save shows an error.",
  reason: null,
  sign: ".catch(tell)",
  piece: piece("pier"),
  files: [],
};
const forms = {
  name: "Forms",
  job: "Save what the person typed.",
  like: ["src/forms/*.ts"],
  except: ["src/forms/index.ts"],
  ways: [silent, loud],
  finding: "One form loses what the person typed.",
  keep: 2,
  proof: [
    { way: 1, piece: piece("old") },
    { way: 2, piece: piece("pier", 1) },
  ],
  worth: true,
};

async function project(kinds: readonly object[] = [forms]) {
  const repository = testRepository();
  const { root, git, commit } = repository;
  git("switch", "--quiet", "main");
  commit("Add the forms", {
    "src/forms/pier.ts": form("pier", ".catch(tell)"),
    "src/forms/boat.ts": form("boat", ".catch(tell)"),
    "src/forms/old.ts": form("old"),
    "src/forms/odd.ts": "export const odd = true;\n",
    "src/forms/index.ts": 'export * from "./pier.ts";\n',
    "src/forms/pier.test.ts": "test.todo();\n",
    "src/secret.ts": 'export const secret = "no";\n',
  });
  const { promise: failed, resolve: letItFail } = Promise.withResolvers<void>();
  const asked: string[] = [];
  const places = [
    { part: "App", folder: "./src/", name: "Forms", like: ["src/forms/*.ts"], except: [] },
    { part: "App", folder: "src", name: "Ghosts", like: ["src/ghosts/*.ts"], except: [] },
    { part: "Elsewhere", folder: "other", name: "Forms", like: ["src/forms/*.ts"], except: [] },
  ];
  const askChecker: AskChecker = async ({ prompt, schema }) => {
    asked.push(prompt);
    if (prompt.includes("<part>boats</part>")) {
      await failed;
      return { checkedBy: null, value: null, problem: "checker_timed_out" };
    }
    const value = schema.parse({ places, kinds });
    return { checkedBy: "claude", value, problem: null };
  };
  const daemon = testDaemon({ askChecker });
  const { call, store } = daemon;
  const { projectId } = await daemon.review(root);
  const at = `/projects/${projectId}/patterns`;
  const read = async () => patternsOfProjectSchema.parse(await (await call("GET", at)).json());
  const find = (area?: string) => call("POST", at, { area, language: "en" });
  const settled = async () => {
    await expect.poll(async () => (await read()).working).toEqual([]);
    return read();
  };
  const file = (path: string, area = "forms") =>
    call("GET", `${at}/file?${new URLSearchParams({ area, path })}`);
  return {
    ...daemon,
    ...repository,
    asked,
    find,
    read,
    settled,
    file,
    projectId,
    store,
    letItFail,
  };
}

test("the files of each way and the lines that prove it come from Git, whatever the agent says", async () => {
  const { find, settled } = await project();
  expect((await find("forms")).status).toBe(204);
  const { headSha, readings, problems } = await settled();
  expect(problems).toEqual([]);
  expect(readings).toMatchObject([{ area: "forms", headSha, madeBy: "claude" }]);
  const line = (path: string) => ({ path, startLine: 4, endLine: 4 });
  expect(readings[0]?.patterns).toEqual([
    {
      name: "Forms",
      finding: "One form loses what the person typed.",
      worth: true,
      keep: 0,
      proof: [
        { way: 0, ...line("src/forms/pier.ts") },
        { way: 1, ...line("src/forms/old.ts") },
      ],
      ways: [
        {
          name: "Says it failed",
          how: "A failed save shows an error.",
          reason: null,
          example: line("src/forms/pier.ts"),
          files: [
            { path: "src/forms/boat.ts", line: 4 },
            { path: "src/forms/pier.ts", line: 4 },
          ],
        },
        {
          name: "Says nothing",
          how: "A failed save shows nothing.",
          reason: null,
          example: line("src/forms/old.ts"),
          files: [{ path: "src/forms/old.ts", line: 4 }],
        },
      ],
      unsorted: ["src/forms/odd.ts"],
    },
  ]);
});

test("a pattern whose proof isn't in the code isn't shown", async () => {
  const madeUp = { ...piece("old"), opening: "export function harborForm() {" };
  const [, pier] = forms.proof;
  const { find, settled } = await project([
    { ...forms, proof: [{ way: 1, piece: madeUp }, pier] },
    { ...forms, proof: [pier] },
  ]);
  await find("forms");
  expect((await settled()).readings).toMatchObject([{ patterns: [] }]);
});

test("a file opens as it was read, and only when a pattern names it", async () => {
  const { find, settled, file, commit } = await project();
  await find("forms");
  const before = await settled();
  commit("Rename the pier", { "src/forms/pier.ts": form("quay") });
  const after = await settled();
  expect(after.readings).toEqual(before.readings);
  expect(after.headSha).not.toBe(before.headSha);
  const opened = await file("src/forms/pier.ts");
  expect(fileSchema.parse(await opened.json()).content).toBe(form("pier", ".catch(tell)"));
  expect((await file("src/secret.ts")).status).toBe(404);
  expect((await file("src/forms/pier.ts", "boats")).status).toBe(404);
});

test("a part says it is being read until it fails, and the others stay", async () => {
  const { find, read, settled, projectId, store, letItFail } = await project();
  await find("forms");
  await settled();
  await find("boats");
  await find("boats");
  expect((await read()).working).toEqual(["boats"]);
  const before = store.news().projects;
  letItFail();
  const { readings, problems } = await settled();
  expect(problems).toEqual([{ area: "boats", problem: "checker_timed_out" }]);
  expect(readings.map(({ area }) => area)).toEqual(["forms"]);
  await expect.poll(() => store.news().projects).not.toEqual(before);
  expect(store.news().projects).toEqual([{ projectId, changedAt: expect.any(String) }]);
});

test("the places to look are counted in Git, and listed by themselves only when asked to", async () => {
  const { call, context, projectId, store, asked, settled } = await project();
  const change = (body: object) => call("PUT", `/projects/${projectId}`, body);
  await change({ checker: claudeChecks });
  await findPlacesIfWanted(context, store.project(projectId));
  expect(asked).toEqual([]);
  await change({ findsPlacesIn: "pt-BR" });
  const { headSha, places } = await settled();
  expect(places).toMatchObject({ headSha, madeBy: "claude" });
  expect(places?.parts).toEqual([
    { name: "App", folder: "src", kinds: [{ name: "Forms", files: 5 }] },
  ]);
  await findPlacesIfWanted(context, store.project(projectId));
  expect(asked).toHaveLength(1);
  expect(asked[0]).toContain("src/forms: boat.ts, index.ts, odd.ts, old.ts, pier.ts");
  expect(asked[0]).toContain("Brazilian Portuguese");
});
