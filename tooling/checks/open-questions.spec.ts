import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { openQuestions, questionsStatus } from "./open-questions.ts";

const template = readFileSync(
  fileURLToPath(new URL("../../.github/pull_request_template.md", import.meta.url)),
  "utf8",
);

describe("openQuestions", () => {
  it("finds no questions in the template, even with lists in other sections", () => {
    expect(openQuestions(`${template}\n## Testing\n\n- Ran the site tests.\n`)).toEqual([]);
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

it("waits for the owner while a question is open, and lets the merge go once there is none", () => {
  const status = (...questions: string[]) =>
    questionsStatus(`## Open questions\n\n${questions.map((one) => `- ${one}\n`).join("")}`);
  expect(status("Which vendor?")).toMatchObject({
    state: "pending",
    description: expect.stringContaining("1 question waits for the owner."),
  });
  expect(status("Which vendor?", "Which color?").description).toContain("2 questions wait");
  expect(status("None.")).toMatchObject({ state: "success" });
});
