import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const anonymousAnalyticsMessage =
  'PostHog stays strictly anonymous, so the App Store privacy label can say "Data Not Linked to You": it gets a random ID and never an account ID, email or person profile. Don\'t call identify or pass a distinctId, don\'t attach $posthogUserId to RevenueCat, and keep person_profiles (personProfiles) at "never".';

const anonymousRules: readonly { pattern: RegExp; found: string }[] = [
  { pattern: /\.\s*identify\s*\(/, found: "calls .identify(" },
  { pattern: /\$posthogUserId/, found: "sets $posthogUserId" },
  { pattern: /\bdistinctId\s*:/, found: "passes PostHog a distinctId" },
  {
    pattern: /\b(?:person_profiles|personProfiles)\s*:\s*(?!["']never["']|false\b)[^\s,}]/,
    found: 'sets person profiles to something other than "never"',
  },
];

export function anonymousAnalyticsProblems(path: string, source: string): string[] {
  return source
    .split("\n")
    .flatMap((text, index) =>
      anonymousRules
        .filter(({ pattern }) => pattern.test(text))
        .map(({ found }) => `${path}:${index + 1} ${found}. ${anonymousAnalyticsMessage}`),
    );
}

export interface Vendor {
  readonly name: string;
  readonly dependencies?: readonly string[];
  readonly code?: string;
  readonly file?: RegExp;
}

export const vendors: readonly Vendor[] = [
  { name: "Cloudflare", file: /(?:^|\/)wrangler\.jsonc$/ },
  { name: "Resend", code: "api.resend.com" },
  { name: "PostHog", dependencies: ["posthog-js", "posthog-react-native", "posthog-node"] },
  { name: "RevenueCat", dependencies: ["react-native-purchases", "@revenuecat/purchases-js"] },
  { name: "Stripe", dependencies: ["@revenuecat/purchases-js"] },
  { name: "Anthropic", dependencies: ["@tanstack/ai-anthropic", "@anthropic-ai/sdk"] },
  { name: "Apple", code: "bundleIdentifier" },
  { name: "Expo", dependencies: ["expo-notifications"] },
];

export interface ProductUsage {
  readonly dependencies: ReadonlySet<string>;
  readonly files: readonly string[];
  readonly code: string;
}

export const privacyLocales = ["en", "pt-BR"] as const;
export type PrivacyText = Readonly<Record<(typeof privacyLocales)[number], string>>;

export function vendorsUsed(usage: ProductUsage): string[] {
  return vendors
    .filter(
      ({ dependencies, code, file }) =>
        dependencies?.some((name) => usage.dependencies.has(name)) ||
        (code !== undefined && usage.code.includes(code)) ||
        (file !== undefined && usage.files.some((path) => file.test(path))),
    )
    .map(({ name }) => name);
}

export function undocumentedVendorProblems(
  product: string,
  usage: ProductUsage,
  privacy: PrivacyText,
): string[] {
  return vendorsUsed(usage).flatMap((vendor) =>
    privacyLocales
      .filter((locale) => !privacy[locale].includes(vendor))
      .map(
        (locale) =>
          `${product} sends data to ${vendor}, but its ${locale} privacy text never names ${vendor}. People are told who handles their data (LGPD, and the App Store's privacy details), so add a plain sentence on what ${vendor} receives to a privacy.* entry in apps/${product}/i18n/src/locales/${locale}/translation.ts.`,
      ),
  );
}

export function privacyEntries(source: string): string {
  return [...source.matchAll(/"privacy\.[^"]+":\s*("(?:[^"\\]|\\.)*")/g)]
    .map(([, value]) => JSON.parse(value ?? '""') as string)
    .join("\n");
}

interface PackageJson {
  readonly name?: string;
  readonly dependencies?: Readonly<Record<string, string>>;
}

const sourceFile = /\.(?:[cm]?[jt]sx?|json|jsonc)$/;
const testFile = /\.spec\.[cm]?[jt]sx?$/;
const hiddenFolder = /(?:^|\/)\.[^/]+\//;

export function trackedFiles(root: string) {
  return execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", "apps", "packages"],
    { cwd: root, encoding: "utf8" },
  )
    .split("\n")
    .filter(
      (path) =>
        sourceFile.test(path) &&
        !testFile.test(path) &&
        !hiddenFolder.test(path) &&
        existsSync(join(root, path)),
    );
}

export function productUsage(
  root: string,
  product: string,
  files: readonly string[],
): ProductUsage {
  const read = (path: string) => readFileSync(join(root, path), "utf8");
  const manifests = new Map(
    files
      .filter((path) => /^packages\/[^/]+\/package\.json$/.test(path))
      .map((path) => [
        (JSON.parse(read(path)) as PackageJson).name,
        path.replace(/package\.json$/, ""),
      ]),
  );
  const folders = files
    .filter((path) => new RegExp(`^apps/${product}/[^/]+/package\\.json$`).test(path))
    .map((path) => path.replace(/package\.json$/, ""));
  const dependencies = new Set<string>();
  for (let index = 0; index < folders.length; index += 1) {
    const { dependencies: listed = {} } = JSON.parse(
      read(`${folders[index]}package.json`),
    ) as PackageJson;
    for (const name of Object.keys(listed)) {
      dependencies.add(name);
      const folder = manifests.get(name);
      if (folder && !folders.includes(folder)) folders.push(folder);
    }
  }
  const owned = files.filter((path) => folders.some((folder) => path.startsWith(folder)));
  return {
    dependencies,
    files: owned,
    code: owned
      .filter((path) => !path.includes("/i18n/"))
      .map(read)
      .join("\n"),
  };
}

export function repositoryPrivacyProblems(root: string): string[] {
  const files = trackedFiles(root);
  const products = [
    ...new Set(files.flatMap((path) => /^apps\/([^/]+)\//.exec(path)?.[1] ?? [])),
  ].sort();
  const vendorProblems = products.flatMap((product) => {
    const usage = productUsage(root, product, files);
    const text = (locale: string) => {
      const path = join(root, `apps/${product}/i18n/src/locales/${locale}/translation.ts`);
      return existsSync(path) ? privacyEntries(readFileSync(path, "utf8")) : "";
    };
    return undocumentedVendorProblems(product, usage, { en: text("en"), "pt-BR": text("pt-BR") });
  });
  const analyticsProblems = files
    .filter((path) => !path.endsWith(".json") && !path.endsWith(".jsonc"))
    .flatMap((path) => anonymousAnalyticsProblems(path, readFileSync(join(root, path), "utf8")));
  return [...analyticsProblems, ...vendorProblems];
}

if (import.meta.main) {
  const problems = repositoryPrivacyProblems(fileURLToPath(new URL("../../", import.meta.url)));
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = 1;
}
