import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { productSources } from "./copied-code.ts";
import { lineAt, parsed, walk, withoutTypeWrappers, type Node, type ParsedFile } from "./syntax.ts";

const shortestPattern = 12;

/**
 * Places that hold a different thing with the same values today. Keep this short:
 * an entry stands for one place, and the check asks for its removal once it's gone.
 */
export const sameValuesForAReason: readonly { file: string; name: string; reason: string }[] = [
  {
    file: "packages/auth/src/native-sign-in/local.ts",
    name: "socialProviders",
    reason: "What an iPhone offers, which is every provider only for now.",
  },
];

export const messages = {
  list: (name: string, home: string) =>
    `These values are already \`${name}\` in ${home}. Import it or its type, so a new value reaches every place. If this is a different thing that only has the same values today, add it to sameValuesForAReason in tooling/checks/contracts-again.ts with the reason.`,
  type: (name: string, home: string) =>
    `\`${name}\` is already in ${home}. Import it, so a change reaches every place. If this is a different thing, give it another name, or build it from the contract's type with Pick or Omit.`,
  pattern: (home: string) =>
    `This pattern is already in ${home}. Keep it once in the product's contracts and import it, so every place accepts the same text.`,
};

interface Place {
  path: string;
  line: number;
  name: string;
}

interface Hit extends Place {
  message: string;
}

const directoryOf = (path: string) =>
  /^(apps\/[^/]+\/[^/]+|packages\/[^/]+)\//.exec(path)?.[1] ?? "";
const productOf = (path: string) => /^apps\/([^/]+)\//.exec(path)?.[1];
const isContract = (path: string) =>
  /^(?:apps\/[^/]+\/contracts|packages\/[^/]+\/src\/contracts|packages\/i18n\/src)\//.test(path);

function textsOf(node: Node): string[] | null {
  const list = withoutTypeWrappers(node);
  const values =
    list.type === "ArrayExpression"
      ? list.elements.map((element) => element?.type === "Literal" && element.value)
      : list.type === "TSUnionType"
        ? list.types.map(
            (type) =>
              type.type === "TSLiteralType" &&
              type.literal.type === "Literal" &&
              type.literal.value,
          )
        : [];
  const texts = values.filter((value) => typeof value === "string");
  return texts.length > 1 && texts.length === values.length ? texts : null;
}

const sameTexts = (texts: readonly string[]) => JSON.stringify([...texts].sort());

function declarations({ program }: ParsedFile) {
  return program.body.flatMap((statement) => {
    const exported = statement.type === "ExportNamedDeclaration";
    const node = exported ? statement.declaration : statement;
    return node ? [{ node, exported }] : [];
  });
}

function typesIn(file: ParsedFile) {
  return declarations(file).flatMap(({ node, exported }) =>
    node.type === "TSTypeAliasDeclaration" || node.type === "TSInterfaceDeclaration"
      ? [{ name: node.id.name, exported, path: file.path, line: lineAt(file, node.start) }]
      : [],
  );
}

function exportedLists(file: ParsedFile) {
  return declarations(file).flatMap(({ node, exported }) => {
    if (!exported) return [];
    const named =
      node.type === "VariableDeclaration"
        ? node.declarations.map(({ id, init }) => ({ id, value: init }))
        : node.type === "TSTypeAliasDeclaration"
          ? [{ id: node.id, value: node.typeAnnotation }]
          : [];
    return named.flatMap(({ id, value }) => {
      const texts = value && textsOf(value);
      if (!texts || id.type !== "Identifier") return [];
      const start = withoutTypeWrappers(value).start;
      return [{ name: id.name, path: file.path, start, key: sameTexts(texts) }];
    });
  });
}

interface Manifest {
  name: string;
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

function importsFrom(files: ReadonlyMap<string, string>) {
  const manifests = new Map(
    [...files]
      .filter(([path]) => path.endsWith("/package.json"))
      .map(([path, source]) => [directoryOf(path), JSON.parse(source) as Manifest]),
  );
  return (path: string, home: string) => {
    if (directoryOf(path) === directoryOf(home)) return true;
    const own = manifests.get(directoryOf(path));
    const name = manifests.get(directoryOf(home))?.name;
    return name !== undefined && name in { ...own?.dependencies, ...own?.peerDependencies };
  };
}

function listHits(files: readonly ParsedFile[], canImport: ReturnType<typeof importsFrom>): Hit[] {
  const homes = files.filter(({ path }) => isContract(path)).flatMap(exportedLists);
  return files.flatMap((file) => {
    const hits: Hit[] = [];
    walk(file.program, (node) => {
      if (node.type !== "ArrayExpression" && node.type !== "TSUnionType") return;
      const texts = textsOf(node);
      if (!texts) return;
      const key = sameTexts(texts);
      if (homes.some(({ path, start }) => path === file.path && start === node.start)) return;
      const home = homes.find((list) => list.key === key && canImport(file.path, list.path));
      if (!home) return;
      const message = messages.list(home.name, home.path);
      hits.push({ path: file.path, line: lineAt(file, node.start), name: home.name, message });
    });
    return hits;
  });
}

function typeHits(files: readonly ParsedFile[]): Hit[] {
  const homes = files
    .filter(({ path }) => /^apps\/[^/]+\/contracts\//.test(path))
    .flatMap(typesIn)
    .filter(({ exported }) => exported);
  return files
    .filter(({ path }) => /^apps\/[^/]+\/server\//.test(path))
    .flatMap(typesIn)
    .flatMap((type) => {
      const home = homes.find(
        ({ name, path }) => name === type.name && productOf(path) === productOf(type.path),
      );
      return home ? [{ ...type, message: messages.type(type.name, home.path) }] : [];
    });
}

function patternHits(files: readonly ParsedFile[]): Hit[] {
  const places = files.flatMap((file) => {
    const found: Place[] = [];
    walk(file.program, (node) => {
      if (node.type !== "Literal" || !("regex" in node)) return;
      const { pattern } = node.regex;
      if (pattern.length < shortestPattern) return;
      found.push({ path: file.path, line: lineAt(file, node.start), name: pattern });
    });
    return found;
  });
  const ordered = places.toSorted(
    (a, b) => Number(isContract(b.path)) - Number(isContract(a.path)),
  );
  return ordered.flatMap((place, index) => {
    const home = ordered
      .slice(0, index)
      .find(
        ({ path, name }) =>
          name === place.name &&
          path !== place.path &&
          (productOf(path) ?? productOf(place.path)) === (productOf(place.path) ?? productOf(path)),
      );
    return home ? [{ ...place, message: messages.pattern(`${home.path}:${home.line}`) }] : [];
  });
}

export function contractsAgainProblems(
  sources: ReadonlyMap<string, string>,
  allowed: readonly { file: string; name: string }[] = sameValuesForAReason,
): string[] {
  const files = [...sources]
    .filter(([path]) => !path.endsWith(".json"))
    .map(([path, source]) => parsed(path, source));
  const left = [...allowed];
  const refused = [
    ...listHits(files, importsFrom(sources)),
    ...typeHits(files),
    ...patternHits(files),
  ].filter(({ path, name }) => {
    const entry = left.findIndex((place) => place.file === path && place.name === name);
    if (entry !== -1) left.splice(entry, 1);
    return entry === -1;
  });
  return [
    ...refused.map(({ path, line, message }) => `${path}:${line}: ${message}`),
    ...left.map(
      ({ file, name }) =>
        `${file} no longer repeats \`${name}\`. Remove its entry from sameValuesForAReason in tooling/checks/contracts-again.ts, so nobody can type it again.`,
    ),
  ];
}

function sourcesWithManifests(root: string) {
  const sources = productSources(root);
  const manifests = [...new Set([...sources.keys()].map(directoryOf))]
    .map((directory) => `${directory}/package.json`)
    .filter((path) => existsSync(join(root, path)));
  return new Map([
    ...sources,
    ...manifests.map((path) => [path, readFileSync(join(root, path), "utf8")] as const),
  ]);
}

if (import.meta.main) {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const problems = contractsAgainProblems(sourcesWithManifests(root));
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = 1;
}
