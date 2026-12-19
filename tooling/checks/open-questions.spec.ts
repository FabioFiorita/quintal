import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { openQuestions } from "./open-questions.ts";

const template = readFileSync(
  fileURLToPath(new URL("../../.github/pull_request_template.md", import.meta.url)),
  "utf8",
);

describe("openQuestions", () => {
  it("finds no questions in the template, even with lists in other sections", () => {
    expect(openQuestions(`${template}\n## Testing\n\n- Ran the site tests.\n`)).toEqual([]);
  });

  it("finds no questions when the section is left out or the description is empty", () => {
    expect(openQuestions("## What changed and why\n\n- A list item.\n")).toEqual([]);
    expect(openQuestions("")).toEqual([]);
  });

  it("lists each bullet, numbered item and checkbox under Open questions", () => {
    const description =
      "## Open questions\n\n- Tailwind or plain CSS? I recommend Tailwind.\n1. Which vendor?\n* [ ] Ship on Friday?\n  Some detail that isn't a question.\n";
    expect(openQuestions(description)).toEqual([
      "Tailwind or plain CSS? I recommend Tailwind.",
      "Which vendor?",
      "Ship on Friday?",
    ]);
  });

  it("accepts words around the heading", () => {
    expect(openQuestions("## Open questions for the owner\n\n- Which vendor?\n")).toEqual([
      "Which vendor?",
    ]);
  });

  it("reads None. as no questions, as a line, a bullet or with a note after it", () => {
    expect(openQuestions("## Open questions\n\nNone.\n")).toEqual([]);
    expect(openQuestions("## Open questions\n\n- None\n")).toEqual([]);
    expect(openQuestions("## Open questions\n\n- None. Ready for review.\n")).toEqual([]);
  });

  it("reads the section until the next heading of the same level, including subheadings", () => {
    const description =
      "### Open questions\n\n#### Styling\n\n- Tailwind?\n\n### Testing\n\n- Ran it.\n";
    expect(openQuestions(description)).toEqual(["Tailwind?"]);
  });

  it("ignores questions inside an HTML comment", () => {
    expect(openQuestions("## Open questions\n\n<!--\n- An example question\n-->\n")).toEqual([]);
  });
});

describe("open questions command", () => {
  const script = fileURLToPath(new URL("./open-questions.ts", import.meta.url));
  const run = (description: string) =>
    spawnSync(process.execPath, [script], {
      encoding: "utf8",
      env: { ...process.env, PR_DESCRIPTION: description },
    });

  it("passes a description without open questions", () => {
    const result = run("## What changed and why\n\nA fix.\n");
    expect([result.status, result.stderr]).toEqual([0, ""]);
  });

  it("fails while a question is open and names it", () => {
    const result = run("## Open questions\n\n- Which vendor?\n");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("- Which vendor?");
    expect(result.stderr).toContain("quote their words in the description");
  });
});
