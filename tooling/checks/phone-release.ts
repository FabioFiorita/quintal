import { execFileSync } from "node:child_process";
import {
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { basename, join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  phoneApps,
  developmentEnvProblems,
  productionEnvProblems,
  readEasJson,
  sells,
  type PhoneApp,
} from "../release/eas-profile.ts";
import { iosEntitlementProblems } from "./ios-entitlements.ts";
import { iosReleaseBuild, iosUpdateProblems } from "./ios-update.ts";

export interface PhoneRelease {
  readonly mobile: URL;
  /** The app's own files that must reach a store build, named by how their paths end. */
  readonly includes: readonly string[];
}

const inEveryStoreRelease = [
  "node_modules/posthog-react-native/dist/posthog-rn.js",
  "auth/src/client/adapters/http.ts",
  "integrations/src/error-reporting/reports.ts",
  "integrations/src/haptics/mobile.ts",
  "integrations/src/mobile/error-reporting.ts",
  "integrations/src/mobile/posthog.ts",
  "integrations/src/review/mobile.ts",
];

const inEverySubscriptionRelease = [
  "apple/src/mobile/native.ts",
  "import/src/device/mobile.ts",
  "integrations/src/speech/mobile.ts",
  "onboarding/src/client/device.ts",
  "subscriptions/src/mobile/purchases/revenuecat.ts",
];

/** The local adapters, samples and developer pages, and the server's own rules. */
export const developmentFiles = [
  "development*.ts",
  "dev-tools.tsx",
  "domain.ts",
  "fixtures.ts",
  "local.ts",
  "local.tsx",
  "local-*.ts",
];

const platforms = [
  { name: "ios", label: "iOS" },
  { name: "android", label: "Android" },
] as const;

type Platform = (typeof platforms)[number];

function bundledSources(output: string, platform: Platform["name"]) {
  const maps = join("_expo", "static", "js", platform);
  return globSync("**/*.hbc.map", { cwd: join(output, maps) }).flatMap((map) => {
    const { sources } = JSON.parse(readFileSync(join(output, maps, map), "utf8")) as {
      sources: string[];
    };
    return sources.map((source) => source.replaceAll("\\", "/"));
  });
}

function isDevelopmentFile(path: string) {
  return (
    !path.includes("node_modules/") &&
    developmentFiles.some((name) => posix.matchesGlob(posix.basename(path), name))
  );
}

export function releaseProblems(
  sources: readonly string[],
  includes: readonly string[],
  platform: Platform["label"],
) {
  if (sources.length === 0) return [`The ${platform} export wrote no source map to check.`];
  return [
    ...includes
      .filter((name) => !sources.some((path) => path.endsWith(name)))
      .map((name) => `The ${platform} release bundle is missing ${name}.`),
    ...sources
      .filter(isDevelopmentFile)
      .map((path) => `The ${platform} release bundle includes development code from ${path}.`),
  ];
}

export function appVersionProblems(
  sources: readonly string[],
  linked: readonly string[],
  mobile: string,
  platform: Platform["label"],
) {
  const sendsPostHog = sources.some((path) => path.includes("node_modules/posthog-react-native/"));
  if (!sendsPostHog || linked.includes("expo-application")) return [];
  return [
    `${mobile} sends PostHog events, but its ${platform} build doesn't link expo-application, so every event and error report arrives with $app_version and $app_build empty. Expo skips posthog-react-native's optional peers when it links native modules: add expo-application to the dependencies in ${mobile}/package.json.`,
  ];
}

function linkedModules(mobile: URL, platform: Platform["name"]) {
  const output = execFileSync(
    "pnpm",
    ["exec", "expo-modules-autolinking", "resolve", "--platform", platform, "--json"],
    { cwd: mobile, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );
  const { modules } = JSON.parse(output) as { modules: { packageName: string }[] };
  return modules.map(({ packageName }) => packageName);
}

function buildProfileProblems(mobile: URL) {
  const app = basename(fileURLToPath(new URL("../", mobile)));
  const { development, production } = readEasJson(mobile).build;
  return [
    ...(development
      ? developmentEnvProblems(app, development.env ?? {})
      : [`apps/${app}/mobile/eas.json has no development profile.`]),
    ...(production
      ? productionEnvProblems(app, production.env ?? {})
      : [`apps/${app}/mobile/eas.json has no production profile.`]),
  ];
}

export interface FingerprintSource {
  readonly type: string;
  readonly filePath?: string;
  readonly id?: string;
  readonly reasons?: readonly string[];
}

export function fingerprintProblems(sources: readonly FingerprintSource[], mobile: string) {
  const config = `${mobile}/app.config.ts`;
  if (!sources.some(({ type, id }) => type === "contents" && id === "expoConfig"))
    return [
      `Expo's fingerprint has no app config, so ${config} failed to load and the fingerprint can't tell a native change from a JavaScript one. Run \`pnpm exec expo config\` in ${mobile} to see why.`,
    ];
  const loaded = sources
    .filter(({ type, reasons }) => type !== "package" && reasons?.includes("expoConfigPlugins"))
    .map(({ type, filePath, id }) =>
      type === "file" && filePath ? posix.join(mobile, filePath) : (id ?? "an unnamed module"),
    );
  if (!loaded.length) return [];
  return [
    `${config} loads files that change with ordinary work:\n${loaded.map((path) => `  - ${path}`).join("\n")}\nExpo's fingerprint hashes the app's own files and the workspace packages app.config.ts loads, so a change to any of them counts as a native change, and an over-the-air update made after it reaches no store build. Write the value into app.config.ts with a test that ties it to its source (as appStoreId), import it from a JSON file (as app-version.json), or put what every app needs in tooling/release/phone-app-config.ts. The fingerprint hashes neither of those files, only what they give.`,
  ];
}

const podPath = /:path\s*=>\s*File\.join\(\s*__dir__\s*((?:,\s*'[^']*'\s*)*)\)/g;

export function podPaths(podsRb: string, target: string) {
  return [...podsRb.matchAll(/^\s*pod\s.*$/gm)].map(([line]) => {
    const [match] = [...line.matchAll(podPath)];
    if (!match) return null;
    const parts = [...(match[1] ?? "").matchAll(/'([^']*)'/g)].map(([, part]) => part ?? "");
    return posix.join(target, ...parts);
  });
}

function podsInsideTargets(files: readonly string[]) {
  const targets = new Set(
    files.flatMap((file) =>
      /^targets\/[^/]+\/expo-target\.config\.(json|js)$/.test(file) ? [posix.dirname(file)] : [],
    ),
  );
  return files
    .filter((file) => posix.basename(file) === "pods.rb" && targets.has(posix.dirname(file)))
    .map((file) => {
      const target = posix.basename(posix.dirname(file));
      return `${file} is inside the ${target} target's folder. @bacons/apple-targets syncs every file in that folder into the extension, so it would ship inside the app as a resource. Move it to targets/_pods/${target}/pods.rb: the Podfile loads every targets/**/pods.rb and names the target after its folder, so the pods stay linked. Count one more '..' in its File.join(__dir__, ...) paths.`;
    });
}

function targetFiles(mobile: URL) {
  return globSync("targets/**/*", { cwd: fileURLToPath(mobile) });
}

export function appleTargetSources(mobile: URL) {
  const root = fileURLToPath(mobile);
  const targets = globSync("targets/*/expo-target.config.@(json|js)", { cwd: root }).map((file) =>
    posix.dirname(file),
  );
  const pods = globSync("targets/**/pods.rb", { cwd: root }).flatMap((file) =>
    podPaths(readFileSync(join(root, file), "utf8"), posix.dirname(file)).map((path) => {
      if (path === null) return `${file} (a pod without :path => File.join(__dir__, ...))`;
      const absolute = join(root, path);
      return existsSync(absolute) ? relative(root, realpathSync(absolute)) : path;
    }),
  );
  return [...targets, ...pods];
}

export function unhashedNativeSources(
  sources: readonly FingerprintSource[],
  native: readonly string[],
  mobile: string,
) {
  const hashed = sources
    .filter(({ type, filePath }) => type === "dir" && filePath)
    .map(({ filePath }) => posix.normalize(filePath ?? ""));
  const missing = native.filter((path) => {
    const normalized = posix.normalize(path);
    return !hashed.some((dir) => normalized === dir || normalized.startsWith(`${dir}/`));
  });
  if (!missing.length) return [];
  return [
    `Expo's fingerprint doesn't hash this native code in ${mobile}:\n${missing.map((path) => `  - ${path}`).join("\n")}\nA change to it needs a new store build, but the runtime version wouldn't change, so an over-the-air update would reach builds without it. Add the folder to extraSources in ${mobile}/fingerprint.config.cjs, or link the pod from a package Expo autolinks.`,
  ];
}

function releaseEnv(mobile: URL) {
  const app = phoneApp(mobile);
  return {
    EXPO_PUBLIC_POSTHOG_KEY: "phc_bundle_contract_test",
    EXPO_PUBLIC_REVENUECAT_KEY: "test_bundle_contract",
    [`EXPO_PUBLIC_${app.toUpperCase()}_SERVER`]: `https://${app}.invalid`,
  };
}

function checkFingerprint(mobile: URL) {
  const root = fileURLToPath(new URL("../../../", mobile));
  // Updates ship to iOS only (tooling/release/ota.ts), and both platforms load the same config.
  const output = execFileSync(
    "pnpm",
    ["exec", "expo-updates", "runtimeversion:resolve", "--platform", "ios", "--debug"],
    {
      cwd: mobile,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
      env: { ...process.env, EXPO_NO_TELEMETRY: "1", ...releaseEnv(mobile) },
    },
  );
  const { fingerprintSources } = JSON.parse(output) as {
    fingerprintSources: FingerprintSource[] | null;
  };
  const app = relative(root, fileURLToPath(mobile)).replace(/\/+$/, "");
  return [
    ...fingerprintProblems(fingerprintSources ?? [], app),
    ...unhashedNativeSources(fingerprintSources ?? [], appleTargetSources(mobile), app),
  ];
}

function checkFeaturesLoadInNode(mobile: URL) {
  const features = new URL("features.ts", mobile).href;
  try {
    execFileSync(
      process.execPath,
      ["--input-type=module", "-e", `(await import(${JSON.stringify(features)})).features();`],
      { cwd: mobile, stdio: "pipe" },
    );
  } catch (error) {
    const output = (error as { stderr?: Buffer }).stderr?.toString().trim() ?? String(error);
    throw new Error(
      `features.ts must load in plain Node, because the verify skill's \`features\` command imports it there to list what the app defines. Import only modules Node can run (no .tsx or React Native code), such as @quintal/integrations/mobile/error-context instead of @quintal/integrations/mobile.\n${output}`,
    );
  }
}

function phoneApp(mobile: URL): PhoneApp {
  const app = basename(fileURLToPath(new URL("../", mobile)));
  if (!phoneApps.includes(app as PhoneApp))
    throw new Error(`${app} isn't in phoneApps in tooling/release/products.ts.`);
  return app as PhoneApp;
}

export function checkPhoneRelease(release: PhoneRelease) {
  checkFeaturesLoadInNode(release.mobile);
  const before = [
    ...buildProfileProblems(release.mobile),
    ...iosEntitlementProblems(phoneApp(release.mobile), release.mobile),
    ...iosUpdateProblems(
      phoneApp(release.mobile),
      iosReleaseBuild(phoneApp(release.mobile), release.mobile),
    ),
    ...checkFingerprint(release.mobile),
    ...podsInsideTargets(targetFiles(release.mobile)),
  ];
  if (before.length) throw new Error(before.join("\n"));
  const verify = new URL(".verify/", release.mobile);
  mkdirSync(verify, { recursive: true });
  const output = mkdtempSync(fileURLToPath(new URL("release-", verify)));
  try {
    execFileSync(
      "pnpm",
      [
        "exec",
        "expo",
        "export",
        ...platforms.flatMap(({ name }) => ["--platform", name]),
        "--source-maps",
        "--max-workers",
        "2",
        "--output-dir",
        output,
      ],
      {
        cwd: release.mobile,
        stdio: "inherit",
        env: {
          ...process.env,
          NODE_ENV: "production",
          EXPO_NO_DOTENV: "1",
          EXPO_NO_TELEMETRY: "1",
          EXPO_OFFLINE: "1",
          ...releaseEnv(release.mobile),
        },
      },
    );
    const includes = [
      ...inEveryStoreRelease,
      ...(sells(phoneApp(release.mobile)) ? inEverySubscriptionRelease : []),
      ...release.includes,
    ];
    const problems = platforms.flatMap(({ name, label }) => {
      const sources = bundledSources(output, name);
      const app = `apps/${phoneApp(release.mobile)}/mobile`;
      return [
        ...releaseProblems(sources, includes, label),
        ...appVersionProblems(sources, linkedModules(release.mobile, name), app, label),
      ];
    });
    if (problems.length) throw new Error(problems.join("\n"));
    console.log(
      `Verified that the iOS and Android release bundles include ${includes.join(", ")}, and no development file; that an app sending PostHog events links expo-application; that the development and production profiles are right; that the native fingerprint covers no app code, contracts, wording or version number; and that every iOS build profile declares the entitlements tooling/release/apple-app-ids.ts lists.`,
    );
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
}
