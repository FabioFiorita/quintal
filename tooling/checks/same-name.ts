import { fileURLToPath } from "node:url";
import { productSources } from "./copied-code.ts";
import { topLevelFunctions } from "./named-functions.ts";
import { lineAt, parsed, walk, type Node } from "./syntax.ts";

/**
 * Rules written once per file when the check arrived. Remove a name by giving its rule
 * one home. Never add a name or a file: a clearer name is always possible.
 */
export const namesToSettle: readonly { name: string; files: readonly string[] }[] = [
  {
    name: "addDays",
    files: [
      "apps/capshug/mobile/src/ui/dates.ts",
      "apps/capshug/server/src/features/medicines/occurrences.pure.ts",
    ],
  },
  {
    name: "dayNumber",
    files: [
      "apps/capshug/mobile/src/ui/dates.ts",
      "apps/capshug/server/src/features/medicines/occurrences.pure.ts",
    ],
  },
  {
    name: "instantAt",
    files: [
      "apps/capshug/mobile/src/features/today/clock-time.ts",
      "apps/capshug/server/src/features/medicines/occurrences.pure.ts",
    ],
  },
  {
    name: "isMissedBy",
    files: [
      "apps/capshug/mobile/src/features/today/plan.ts",
      "apps/capshug/server/src/features/doses/status.pure.ts",
    ],
  },
  {
    name: "isoWeekday",
    files: [
      "apps/capshug/mobile/src/features/import/clean.ts",
      "apps/capshug/mobile/src/features/onboarding/first-run.tsx",
      "apps/capshug/server/src/features/medicines/occurrences.pure.ts",
    ],
  },
  {
    name: "monthBefore",
    files: [
      "apps/capshug/mobile/src/features/rhythm-month/wording.ts",
      "apps/capshug/server/src/features/rhythm/months.pure.ts",
    ],
  },
  {
    name: "monthName",
    files: [
      "apps/capshug/mobile/src/features/rhythm-month/wording.ts",
      "apps/capshug/server/src/features/rhythm/month-job.ts",
    ],
  },
  {
    name: "moreBoxesText",
    files: [
      "apps/capshug/mobile/src/features/medicines/wording.ts",
      "apps/capshug/site/src/features/packs/stock.ts",
    ],
  },
  {
    name: "runsOutText",
    files: [
      "apps/capshug/mobile/src/features/medicines/wording.ts",
      "apps/capshug/site/src/features/packs/stock.ts",
    ],
  },
  {
    name: "weekdayName",
    files: [
      "apps/capshug/mobile/src/features/medicine-form/schedule-fields.tsx",
      "apps/capshug/mobile/src/features/rhythm-chapter/wording.ts",
      "apps/capshug/server/src/features/reports/report-pdf.pure.ts",
    ],
  },
  {
    name: "attachProblem",
    files: [
      "apps/tastik/mobile/src/features/edit-item/attachments.tsx",
      "apps/tastik/web/src/features/list/item-attachments.tsx",
    ],
  },
  {
    name: "convertedRecord",
    files: [
      "apps/tastik/client/src/features/lists/items.ts",
      "apps/tastik/server/src/features/lists/items/records.pure.ts",
    ],
  },
  {
    name: "createAnalytics",
    files: [
      "apps/tastik/mobile/src/integrations/analytics/events.ts",
      "apps/tastik/web/src/integrations/analytics/events.ts",
    ],
  },
  {
    name: "itemValue",
    files: [
      "apps/tastik/mobile/src/features/list/item-menu.tsx",
      "apps/tastik/mobile/src/features/lists/item-value.ts",
      "apps/tastik/web/src/features/lists/list-chat.tsx",
    ],
  },
  {
    name: "listToReopen",
    files: [
      "apps/tastik/mobile/src/features/lists/reopen.ts",
      "apps/tastik/web/src/features/lists/last-list.ts",
    ],
  },
  {
    name: "openFailure",
    files: [
      "apps/tastik/mobile/src/features/edit-item/attachments.tsx",
      "apps/tastik/web/src/features/list/item-attachments.tsx",
    ],
  },
  {
    name: "reachedLimit",
    files: [
      "apps/tastik/mobile/src/features/organize/screen.tsx",
      "apps/tastik/web/src/features/organize/dialog.tsx",
    ],
  },
  {
    name: "readingProblem",
    files: [
      "apps/tastik/mobile/src/features/organize/screen.tsx",
      "apps/tastik/web/src/features/organize/dialog.tsx",
    ],
  },
  {
    name: "sameName",
    files: [
      "apps/tastik/client/src/features/lists/typed-items.ts",
      "apps/tastik/server/src/features/lists/tags/domain.ts",
    ],
  },
  {
    name: "toThousandths",
    files: [
      "apps/tastik/contracts/src/lists/schemas.ts",
      "apps/tastik/mobile/src/features/import/clean.ts",
    ],
  },
  {
    name: "withChanges",
    files: [
      "apps/tastik/client/src/features/lists/items.ts",
      "apps/tastik/server/src/features/lists/items/records.pure.ts",
    ],
  },
];

export const messages = {
  shared: (name: string, home: string) =>
    `\`${name}\` also exists in ${home}. If it is the same rule, keep one in the product's contracts or client. If not, give one of them a name that says the difference.`,
  settled: (name: string, file: string) =>
    `${file} no longer shares \`${name}\`. Take the file out of namesToSettle in tooling/checks/same-name.ts, so nobody can write it again.`,
};

interface Place {
  path: string;
  line: number;
  product: string;
  part: string;
  name: string;
}

const boundToItsPart = /\/(?:adapters|routes|pages|app|drizzle)\/|\/development|\/worker\.ts$/;
const oneRulePerName = (name: string) =>
  /^[a-z]+[A-Z]/.test(name) && !/^(?:use|start)[A-Z]|Of$/.test(name);

function draws(node: Node) {
  let found = false;
  walk(node, ({ type }) => {
    found ||= type === "JSXElement" || type === "JSXFragment";
  });
  return found;
}

function placesIn(path: string, source: string): Place[] {
  const [, product, part] = /^apps\/([^/]+)\/([^/]+)\//.exec(path) ?? [];
  if (!product || !part || boundToItsPart.test(path)) return [];
  const file = parsed(path, source);
  return topLevelFunctions(file)
    .filter(({ name, node }) => oneRulePerName(name) && !draws(node))
    .map(({ name, node }) => ({ path, line: lineAt(file, node.start), product, part, name }));
}

export function sameNameProblems(
  files: ReadonlyMap<string, string>,
  listed: typeof namesToSettle = namesToSettle,
): string[] {
  const places = [...files].flatMap(([path, source]) => placesIn(path, source));
  const shared = [
    ...Map.groupBy(places, ({ product, name }) => `${product} ${name}`).values(),
  ].filter((same) => new Set(same.map(({ part }) => part)).size > 1);
  const isListed = ({ name, path }: Place) =>
    listed.some((entry) => entry.name === name && entry.files.includes(path));
  return [
    ...shared.flatMap((same) => {
      const home = same.find(isListed) ?? same[0]!;
      return same
        .filter((place) => place !== home && !isListed(place))
        .map(
          ({ path, line, name }) =>
            `${path}:${line}: ${messages.shared(name, `${home.path}:${home.line}`)}`,
        );
    }),
    ...listed.flatMap(({ name, files: paths }) =>
      paths
        .filter(
          (path) => !shared.flat().some((place) => place.name === name && place.path === path),
        )
        .map((path) => messages.settled(name, path)),
    ),
  ];
}

if (import.meta.main) {
  const problems = sameNameProblems(
    productSources(fileURLToPath(new URL("../../", import.meta.url))),
  );
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = 1;
}
