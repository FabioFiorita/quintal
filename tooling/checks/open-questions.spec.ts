import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { openQuestions } from "./open-questions.ts";

const template = readFileSync(
  fileURLToPath(new URL("../../.github/pull_request_template.md", import.meta.url)),
  "utf8",
);

describe("openQuestions", () => {
  it("finds the section and no questions in the template, even with lists in other sections", () => {
    expect(openQuestions(`${template}\n## Testing\n\n- Ran the site tests.\n`)).toEqual({
      section: true,
      questions: [],
    });
  });

  it("reports a missing section", () => {
    expect(openQuestions("## What changed and why\n\n- A list item.\n")).toEqual({
      section: false,
      questions: [],
    });
  });

  it("doesn't count a heading inside an HTML comment as the section", () => {
    expect(openQuestions("<!--\n## Open questions\n-->\n").section).toBe(false);
  });

  it("lists each bullet, numbered item and checkbox under Open questions", () => {
    const description =
      "## Open questions\n\n- Tailwind or plain CSS? I recommend Tailwind.\n1. Which vendor?\n* [ ] Ship on Friday?\n  Some detail that isn't a question.\n";
    expect(openQuestions(description).questions).toEqual([
      "Tailwind or plain CSS? I recommend Tailwind.",
      "Which vendor?",
      "Ship on Friday?",
    ]);
  });

  it("reads None. as no questions, as a line or a bullet", () => {
    expect(openQuestions("## Open questions\n\nNone.\n").questions).toEqual([]);
    expect(openQuestions("## Open questions\n\n- None\n").questions).toEqual([]);
  });

  it("reads the section until the next heading of the same level, including subheadings", () => {
    const description =
      "### Open questions\n\n#### Styling\n\n- Tailwind?\n\n### Testing\n\n- Ran it.\n";
    expect(openQuestions(description).questions).toEqual(["Tailwind?"]);
  });

  it("ignores questions inside an HTML comment", () => {
    expect(openQuestions("## Open questions\n\n<!--\n- An example question\n-->\n")).toEqual({
      section: true,
      questions: [],
    });
  });
});

describe("open questions command", () => {
  const script = fileURLToPath(new URL("./open-questions.ts", import.meta.url));
  const run = (description: string) =>
    spawnSync(process.execPath, [script], {
      encoding: "utf8",
      env: { ...process.env, PR_DESCRIPTION: description },
    });

  it("passes the pull request template", () => {
    const result = run(template);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });

  it("passes an Open questions section that says None.", () => {
    const result = run("## What changed and why\n\nA fix.\n\n## Open questions\n\nNone.\n");
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });

  it("fails when the Open questions heading is missing", () => {
    const result = run("## What changed and why\n\nA fix.\n");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('no "## Open questions" section');
    expect(result.stderr).toContain('"None."');
  });

  it("fails when the heading is renamed", () => {
    const result = run("## Questions for the owner\n\n- Which vendor?\n");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('no "## Open questions" section');
  });

  it("fails an empty description", () => {
    expect(run("").status).toBe(1);
  });

  it("fails while a question is open and names it", () => {
    const result = run("## Open questions\n\n- Which vendor?\n");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("- Which vendor?");
    expect(result.stderr).toContain("quote their words in the description");
  });
});
