import { expect, test } from "vitest";
import { messages, sameNameProblems } from "./same-name.ts";

const phone = "apps/capshug/mobile/src/features/today/plan.ts";
const server = "apps/capshug/server/src/features/doses/status.pure.ts";
const isMissed = "export const isMissedBy = (dueAt: string, now: string) => dueAt < now;\n";

const problems = (
  files: Record<string, string>,
  listed: { name: string; files: string[] }[] = [],
) => sameNameProblems(new Map(Object.entries(files)), listed);

test("refuses one name for a function in two parts of a product", () => {
  const files = {
    [phone]: `const day = 1;\n${isMissed}`,
    [server]: "function isMissedBy(dose: Dose, now: number) {\n  return dose.due + day < now;\n}\n",
  };
  expect(problems(files)).toEqual([`${server}:1: ${messages.shared("isMissedBy", `${phone}:2`)}`]);
});

test("accepts names that each part or product needs, and names used once in a part", () => {
  const code = `
    export const useAiFeatures = () => choices.use();
    export const startClient = () => connect();
    export const titleOf = (item: Item) => item.title;
    export const listed = (items: string[]) => items.join();
    export const itemRow = () => <Row />;
    export const EmptyList = () => null;
  `;
  expect(
    problems({
      "apps/tastik/mobile/src/features/list/parts.tsx": code,
      "apps/tastik/web/src/features/list/parts.tsx": code,
      "apps/tastik/client/src/features/lists/adapters/http.ts": isMissed,
      "apps/tastik/server/src/routes/doses.ts": isMissed,
      "apps/tastik/site/src/doses.ts": isMissed,
      "packages/ui/src/doses.ts": isMissed,
      [phone]: isMissed,
      "apps/capshug/mobile/src/features/history/plan.ts": isMissed,
    }),
  ).toEqual([]);
});

test("a listed name can't reach another file, and a file leaves the list once it's settled", () => {
  const listed = [{ name: "isMissedBy", files: [phone, server] }];
  const site = "apps/capshug/site/src/features/packs/stock.ts";
  expect(problems({ [phone]: isMissed, [server]: isMissed }, listed)).toEqual([]);
  expect(problems({ [phone]: isMissed, [server]: isMissed, [site]: isMissed }, listed)).toEqual([
    `${site}:1: ${messages.shared("isMissedBy", `${phone}:1`)}`,
  ]);
  expect(problems({ [server]: isMissed }, listed)).toEqual([
    messages.settled("isMissedBy", phone),
    messages.settled("isMissedBy", server),
  ]);
});
