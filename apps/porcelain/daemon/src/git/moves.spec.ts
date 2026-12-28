import { chmodSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { testRepository } from "../testing.ts";
import { changedFiles } from "./changes.ts";

const charge = `import { bank, type Card } from "./bank.ts";
import { log } from "../log.ts";
import { z } from "zod";

export const attempts = 3;

export async function charge(card: Card) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const answer = await bank.ask(card);
    log("import { log } from './bank.ts'", answer);
    if (answer.paid) return answer;
  }
  return z.never().parse(card);
}
`;
const moved = charge.replace("../log.ts", "../shared/log.ts");
const template = "export const page = `\nimport { bank } from './bank.ts';\n`;\n";

async function proofsAfter(
  change: (repository: ReturnType<typeof testRepository>) => void,
  at = "src/money/charge.ts",
) {
  const repository = testRepository();
  const { root, git, commit } = repository;
  git("switch", "--quiet", "main");
  const bank = "export const bank = { ask };\nexport const name = 1;\nexport const open = 2;\n";
  commit("Pay", {
    "src/pay/charge.ts": charge,
    "src/pay/bank.ts": bank,
    "src/pay/page.ts": `${template}${charge}`,
    "src/log.ts": "export const log = (event: string) => console.log(event);\n",
  });
  git("switch", "--quiet", "--create", "tidy");
  repository.write("src/money/.keep", "");
  repository.write("src/shared/.keep", "");
  git("mv", "src/pay/bank.ts", "src/money/bank.ts");
  git("mv", "src/log.ts", "src/shared/log.ts");
  git("mv", "src/pay/charge.ts", at);
  change(repository);
  const baseSha = git("rev-parse", "main");
  const headSha = git("rev-parse", "HEAD");
  const files = await changedFiles({ workspace: { root, commit: null }, baseSha, headSha });
  return new Map(files.map(({ path, moved: proof }) => [path, proof]));
}

test("a file with the same bytes in a new place is proven, and one with new import paths too", async () => {
  const proofs = await proofsAfter(({ commit }) =>
    commit("Move", { "src/money/charge.ts": moved, "src/new.ts": "export {};\n" }),
  );
  expect(proofs.get("src/money/bank.ts")).toBe("same");
  expect(proofs.get("src/money/charge.ts")).toBe("imports");
  expect(proofs.get("src/new.ts")).toBeNull();
});

test("a proof holds for files nobody committed, and ends with the next edit", async () => {
  const proofs = await proofsAfter(({ git, write }) => {
    write("src/money/charge.ts", moved);
    git("add", "--all");
    write("src/money/bank.ts", "export const bank = { ask };\nexport const name = 1;\n");
  });
  expect(proofs.get("src/money/charge.ts")).toBe("imports");
  expect(proofs.get("src/money/bank.ts")).toBeNull();
});

test("an import that wraps over several lines is still the same import", async () => {
  const wrapped = moved.replace("{ bank, type Card }", "{\n  bank,\n  type Card,\n}");
  const proofs = await proofsAfter(({ write }) => write("src/money/charge.ts", wrapped));
  expect(proofs.get("src/money/charge.ts")).toBe("imports");
});

test.each([
  ["one number", moved.replace("attempts = 3", "attempts = 4")],
  ["one comparison", moved.replace("attempt <= attempts", "attempt < attempts")],
  ["a space inside a text", moved.replace("'./bank.ts'\"", "'./bank.ts' \"")],
  ["an import path inside a text", moved.replace("from './bank.ts'", "from './shared.ts'")],
  [
    "a new line of code",
    moved.replace("    if (answer.paid)", "    count();\n    if (answer.paid)"),
  ],
  ["another module", moved.replace("../shared/log.ts", "../shared/quiet-log.ts")],
  ["another package", moved.replace('"zod"', '"zod/mini"')],
  ["another name", moved.replace("{ log }", "{ quietLog as log }")],
  ["a module that runs when imported", `import "./start.ts";\n${moved}`],
  ["the order that modules run in", moved.replace(/^(.*\n)(.*\n)/, "$2$1")],
  ["a comment that turns checks off", `// @ts-nocheck\n${moved}`],
])("%s changed, so a moved file isn't proven", async (_what, text) => {
  const proofs = await proofsAfter(({ write }) => write("src/money/charge.ts", text));
  expect(proofs.has("src/money/charge.ts")).toBe(true);
  expect(proofs.get("src/money/charge.ts")).toBeNull();
});

test("a path inside a template isn't an import, and a file that can now run isn't the same", async () => {
  const proofs = await proofsAfter(({ root, git, write }) => {
    git("mv", "src/pay/page.ts", "src/money/page.ts");
    write("src/money/page.ts", `${template.replace("./bank", "./shared")}${moved}`);
    chmodSync(join(root, "src/money/bank.ts"), 0o755);
  });
  expect(proofs.get("src/money/page.ts")).toBeNull();
  expect(proofs.get("src/money/bank.ts")).toBeNull();
});
