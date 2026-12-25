import { fileURLToPath } from "node:url";
import { productSources } from "./copied-code.ts";
import { topLevelFunctions } from "./named-functions.ts";
import { lineAt, parsed, walk, type Node } from "./syntax.ts";

export const messages = {
  shared: (name: string, home: string) =>
    `\`${name}\` also exists in ${home}. If it is the same rule, keep one in the product's contracts or client. If not, give one of them a name that says the difference.`,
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

export function sameNameProblems(files: ReadonlyMap<string, string>): string[] {
  const places = [...files].flatMap(([path, source]) => placesIn(path, source));
  return [...Map.groupBy(places, ({ product, name }) => `${product} ${name}`).values()]
    .filter((same) => new Set(same.map(({ part }) => part)).size > 1)
    .flatMap(([home, ...others]) =>
      others.map(
        ({ path, line, name }) =>
          `${path}:${line}: ${messages.shared(name, `${home!.path}:${home!.line}`)}`,
      ),
    );
}

if (import.meta.main) {
  const problems = sameNameProblems(
    productSources(fileURLToPath(new URL("../../", import.meta.url))),
  );
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = 1;
}
