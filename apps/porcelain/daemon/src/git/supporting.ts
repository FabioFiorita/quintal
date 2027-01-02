import { nameOf, type SupportKind } from "@porcelain/contracts";

const sourceFolder = /^(?:src|lib|app|internal|pkg)$/;

const testFolder =
  /^(?:tests?|__tests__|specs?|testing|test-?utils|testdata|e2e|cypress|(?:__)?(?:fixtures|mocks|snapshots)(?:__)?)$/i;
const testName =
  /[._-](?:tests?|spec|mocks?|e2e|stories|cy)\.\w+$|^(?:test_.+|conftest)\.py$|(?:Tests?|Spec)\.(?:java|kt|cs|swift|scala|php|groovy)$|\.snap$/;

const generatedFolder = /^(?:__generated__|generated|dist|node_modules)$/;
const generatedName =
  /^(?:package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|bun\.lockb|go\.sum)$|\.lock$|[._](?:gen|generated)\.\w+$|\.pb\.go$|_pb2(?:_grpc)?\.pyi?$|\.min\.(?:js|css)$|\.map$/;

const agentFolder = /^\.(?:agents|claude|codex|cursor)$/;
const agentName =
  /^(?:AGENTS|CLAUDE|GEMINI|SKILL|copilot-instructions)(?:\.[\w-]+)?\.md$|^\.cursorrules$/;

const docsFolder = /^docs?$/i;
const docsName =
  /\.(?:mdx?|markdown|rst|adoc)$|^(?:readme|changelog|licen[cs]e|notice|contributing|authors|codeowners)(?:\.txt)?$/i;

const setupFolder =
  /^(?:infra|infrastructure|terraform|k8s|kubernetes|helm|ansible|docker|deploy|deployment|ci|scripts|tooling)$/i;
const setupName =
  /^(?:package|tsconfig[\w.-]*|jsconfig|deno|turbo|nx|lerna|project|vercel|renovate|components|biome|knip|nest-cli)\.jsonc?$|^(?:pnpm-workspace|(?:docker-)?compose[\w.-]*)\.ya?ml$|^(?:[\w.-]*Dockerfile[\w.-]*|Makefile|Jenkinsfile|Procfile|Justfile|Gemfile|Rakefile|Podfile|go\.mod|pom\.xml|Cargo\.toml|pyproject\.toml|setup\.py|requirements[\w.-]*\.txt)$|\.(?:tf|tfvars|hcl|gradle|gradle\.kts|grit)$/;
const setupOutsideSource = /\.config\.\w+$|\.(?:ya?ml|toml|ini|cfg|properties)$/;

export function supportKind(path: string): SupportKind | null {
  const name = nameOf(path);
  const folders = path.split("/").slice(0, -1);
  const source = folders.findIndex((folder) => sourceFolder.test(folder));
  const outside = source < 0 ? folders : folders.slice(0, source);
  const isInside = (pattern: RegExp) => folders.some((folder) => pattern.test(folder));

  if (testName.test(name) || isInside(testFolder)) return "tests";
  if (generatedName.test(name) || isInside(generatedFolder)) return "generated";
  if (agentName.test(name) || isInside(agentFolder)) return "agents";
  if (docsName.test(name) || docsFolder.test(folders[0] ?? "")) return "docs";
  if (setupName.test(name) || name.startsWith(".") || isInside(/^\../)) return "setup";
  if (outside.some((folder) => setupFolder.test(folder))) return "setup";
  return source < 0 && setupOutsideSource.test(name) ? "setup" : null;
}
