import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { openQuestions } from "./open-questions.ts";

const template = `## What changed and why

Describe the change.

## Open questions

<!-- List each question for the owner as a bullet, with your recommendation. -->

## Testing

- Ran the site tests.
`;

describe("openQuestions", () => {
  it("finds none in the empty template, even with lists in other sections", () => {
    expect(openQuestions(template)).toEqual([]);
  });

  it("finds none when the section is missing", () => {
    expect(openQuestions("## What changed and why\n\n- A list item.\n")).toEqual([]);
  });

  it("lists each bullet, numbered item and checkbox under Open questions", () => {
    const description = template.replace(
      "<!-- List each question for the owner as a bullet, with your recommendation. -->",
      "- Tailwind or plain CSS? I recommend Tailwind.\n1. Which vendor?\n* [ ] Ship on Friday?\n  Some detail that isn't a question.",
    );
    expect(openQuestions(description)).toEqual([
      "Tailwind or plain CSS? I recommend Tailwind.",
      "Which vendor?",
      "Ship on Friday?",
    ]);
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

  it("passes the empty template", () => {
    const result = run(template);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });

  it("fails while a question is open and names it", () => {
    const result = run("## Open questions\n\n- Which vendor?\n");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("- Which vendor?");
    expect(result.stderr).toContain("quote their words in the description");
  });
});
