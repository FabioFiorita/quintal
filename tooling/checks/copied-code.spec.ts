import { expect, test } from "vitest";
import { copiedCodeProblems, messages, minimumRun } from "./copied-code.ts";

const client = "apps/tastik/client/src/features/lists/items.ts";
const server = "apps/tastik/server/src/features/lists/domain.ts";

const problems = (one: string, other: string, listed: { lines: number; reason?: string }[] = []) =>
  copiedCodeProblems(
    new Map([
      [client, one],
      [server, other],
    ]),
    listed.map((pair) => ({ files: [client, server], ...pair })),
  );

const lines = (count: number, line: (index: number) => string) =>
  Array.from({ length: count }, (_, index) => line(index)).join("\n");
const steps = (count: number) => lines(count, (index) => `  runStep("number ${index}");`);

const streak = `export function longestStreak(days: readonly Day[]) {
  let longest = 0;
  let current = 0;
  for (const day of days) {
    current = day.done ? current + 1 : 0;
    longest = Math.max(longest, current);
  }
  return longest;
}
`;
const renamedStreak = `const bestRun = (list: Entry[]): number => {
  let best = 0;
  let run = 0;
  for (const entry of list as Entry[]) {
    run = entry.done ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
};
`;

test("refuses a function written again with other names, types and layout", () => {
  expect(problems(streak, `const gap = 1;\n\n${renamedStreak}`)).toEqual([
    `${client}:1 and ${server}:3 share 9 lines. ${messages.same}`,
  ]);
});

test("refuses a run of the same steps inside two different functions", () => {
  expect(
    problems(
      `function a() {\n  first();\n${steps(minimumRun)}\n}\n`,
      `function b() {\n${steps(minimumRun)}\n  last();\n}\n`,
    ),
  ).toEqual([`${client}:3 and ${server}:2 share ${minimumRun} lines. ${messages.same}`]);
});

test("refuses two functions with one name and almost the same code", () => {
  const rows = (name: string, format: (index: number) => string) =>
    `export function ${name}(input: Input) {\n${lines(10, (index) => `  add(input.part${index}, ${format(index)});`)}\n}\n`;
  const one = rows("reminderRows", () => "short(input)");
  const everyFifthOther = (index: number) => (index % 5 === 0 ? "long(input)" : "short(input)");
  expect(problems(one, rows("reminderRows", everyFifthOther))).toEqual([
    `${client}:1 and ${server}:1 share 12 lines. ${messages.almost}`,
  ]);
  expect(problems(one, rows("alarmRows", everyFifthOther))).toEqual([]);
  expect(
    problems(
      one,
      rows("reminderRows", (index) => `[${index}, input.end]`),
    ),
  ).toEqual([]);
});

test("accepts short code, the same imports and functions that do different things", () => {
  const imports = `import {\n${lines(minimumRun, (index) => `  part${index},`)}\n} from "./parts.ts";\n`;
  const short = (name: string) => `export const ${name} = (day: Day) => day.done && !day.late;\n`;
  const totals = streak.replace("Math.max(longest, current)", "longest + current");
  expect(
    problems(`${imports}${short("isKept")}${streak}`, `${imports}${short("isGood")}${totals}`),
  ).toEqual([]);
});

test("a listed pair can't grow, and its number goes down with the copy", () => {
  expect(problems(streak, renamedStreak, [{ lines: 9 }])).toEqual([]);
  expect(problems(streak, renamedStreak, [{ lines: 8 }])).toEqual([
    `${client}:1 and ${server}:1 share 9 lines. ${messages.grown(8)}`,
  ]);
  expect(problems(streak, renamedStreak, [{ lines: 8, reason: "Binds a product." }])).toEqual([
    `${client}:1 and ${server}:1 share 9 lines. ${messages.grownWithAReason(9, "Binds a product.")}`,
  ]);
  expect(problems(streak, renamedStreak, [{ lines: 10 }])).toEqual([
    `${client}:1 and ${server}:1 share 9 lines. ${messages.shrunk(9)}`,
  ]);
  expect(problems(streak, "", [{ lines: 9 }])).toEqual([
    `${client} and ${server} no longer share code. ${messages.gone}`,
  ]);
});
