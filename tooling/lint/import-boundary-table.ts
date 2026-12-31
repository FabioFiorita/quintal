import { appParts, browserParts, frontendParts, partsGlob } from "./app-parts.ts";

interface Boundary {
  files: string;
  unless?: { files: string; modules?: RegExp };
  mode: "deny" | "allow-only" | "types-only";
  modules: RegExp;
  /** For "allow-only": modules the file may also take types from. */
  types?: RegExp;
  workspace?: RegExp;
  names?: readonly string[];
  wholeModule?: boolean;
  message: string;
}

const source = "*.{ts,tsx,js,jsx,mts,cts,mjs,cjs,astro}";
const server = "apps/*/server";
const sharedServer = "packages/{*/src/server,server/src}";
const servers = `{${server},${sharedServer}}`;
const besideServers = partsGlob(appParts.filter((part) => part !== "server" && part !== "daemon"));
const daemon = "apps/*/daemon";
const client = "apps/*/client";
const frontend = partsGlob(frontendParts);
const browser = partsGlob(browserParts);
const app = `{apps/*/*,packages/*}/**/${source}`;
const reactHookOwner = { files: `{${frontend},packages/*}/src/ui/hooks/**` };
const hono = /(?:^|\/)hono(?:\/|$)|^@hono\/zod-openapi(?:\/|$)/i;

export const importBoundaries: readonly Boundary[] = [
  {
    files: `apps/*/site/**/${source}`,
    mode: "deny",
    modules: /^@(?:quintal\/(?:auth|subscriptions|ai|onboarding)|[^/]+\/client)(?:\/|$)/,
    message:
      "Marketing sites serve static marketing and legal pages. Keep account flows and product features in apps/*/web and password reset handling in @quintal/auth/server.",
  },
  {
    files: `${frontend}/**/${source}`,
    unless: { files: `${frontend}/src/integrations/analytics/**` },
    mode: "deny",
    modules: /^@[^/]+\/analytics\/adapter$/,
    message: "Only src/integrations/analytics may use the analytics adapter entry.",
  },
  {
    files: "**/*",
    unless: { files: "packages/integrations/src/web/posthog{,.spec}.ts" },
    mode: "deny",
    modules: /^posthog-js(?:\/|$)/,
    message:
      "Only packages/integrations/src/web/posthog.ts imports PostHog's browser SDK, so the web apps and sites send the same privacy-filtered events and errors. A web app passes its key, events and screens to startPageReporting from @quintal/integrations/web/start-reporting, and a site's start is in packages/landing.",
  },
  {
    files: `apps/*/web/**/${source}`,
    mode: "deny",
    modules: /^@quintal\/integrations\/web\/(?:posthog|uncaught-errors)$/,
    message:
      "Every web app starts the same way: startPageReporting from @quintal/integrations/web/start-reporting sends events and errors, and followRouter from @quintal/web records the screens, reports what broke and asks for a sign-in when the session ends. A web app gives them its screens and events.",
  },
  {
    files: `apps/*/web/**/${source}`,
    mode: "deny",
    modules: /^@tanstack\/react-router$/,
    names: ["parseSearchWith", "stringifySearchWith"],
    message:
      "Every web app reads and writes its addresses the same way, with routerDefaults from @quintal/web.",
  },
  {
    files: "**/*",
    unless: { files: "packages/integrations/src/mobile/posthog.ts" },
    mode: "deny",
    modules: /^posthog-react-native(?:\/|$)/,
    message:
      "Only packages/integrations/src/mobile/posthog.ts imports the PostHog React Native SDK, so both phone apps send the same privacy-filtered events. A phone app passes its key and event list to startPhoneIntegrations from @quintal/phone.",
  },
  {
    files: "**/*",
    unless: { files: "packages/integrations/src/server/posthog.ts" },
    mode: "deny",
    modules: /^posthog-node(?:\/|$)/,
    message:
      "Only packages/integrations/src/server/posthog.ts imports PostHog's server SDK, so both servers send the same anonymous, privacy-filtered error reports. A server passes its key and the request's waitUntil to startServerErrorReporting from @quintal/integrations/server/posthog.",
  },
  {
    files: "**/*",
    unless: { files: "packages/integrations/src/speech/mobile{,.spec}.ts" },
    mode: "deny",
    modules: /^expo-speech-recognition(?:\/|$)/,
    message:
      "Only packages/integrations/src/speech/mobile.ts imports expo-speech-recognition, so both phone apps ask for the microphone, keep recognition on the phone where it can, and report the same error codes. startPhoneIntegrations from @quintal/phone creates the recognizer with createExpoSpeech.",
  },
  {
    files: "**/*",
    unless: { files: "packages/phone/src/mobile/start-integrations.ts" },
    mode: "deny",
    modules: /^@quintal\/integrations\/speech\/mobile$/,
    message:
      "Only packages/phone/src/mobile/start-integrations.ts creates the phone's own speech recognizer from @quintal/integrations/speech/mobile. A phone app takes speech from useIntegrations, web and desktop use @quintal/integrations/speech/web, and everything else takes the SpeechRecognition type from @quintal/integrations/speech.",
  },
  {
    files: "**/*",
    unless: { files: "apps/*/web/**" },
    mode: "deny",
    modules: /^@quintal\/integrations\/speech\/web$/,
    message:
      "@quintal/integrations/speech/web wraps the browser's speech recognition, so only web apps (apps/*/web, which the desktop app also shows) import it. Phone apps use @quintal/integrations/speech/mobile, and everything else takes the SpeechRecognition type from @quintal/integrations/speech.",
  },
  {
    files: "**/*",
    unless: { files: "packages/integrations/src/review/mobile.ts" },
    mode: "deny",
    modules: /^expo-store-review(?:\/|$)/,
    message:
      "Only packages/integrations/src/review/mobile.ts imports expo-store-review, so both phone apps ask for a store review by the same rule and the local adapter can record each request in development builds and tests. startPhoneIntegrations from @quintal/phone asks through createReviewPrompt from @quintal/integrations/review.",
  },
  {
    files: "**/*",
    unless: { files: "apps/*/mobile/**" },
    mode: "deny",
    modules: /^@quintal\/integrations\/review\/mobile$/,
    message:
      "@quintal/integrations/review/mobile wraps the phone's store review prompt, so only phone apps (apps/*/mobile) import it. Everything else takes the StoreReview type and createReviewPrompt from @quintal/integrations/review.",
  },
  {
    files: "**/*",
    unless: { files: "packages/auth/src/native-sign-in/mobile{,.spec}.ts" },
    mode: "deny",
    modules: /^(?:expo-apple-authentication|@react-native-google-signin\/google-signin)(?:\/|$)/,
    message:
      "Only packages/auth/src/native-sign-in/mobile.ts imports Sign in with Apple and Google Sign-In, so both phone apps hash Apple's nonce, pass on the authorization code the server revokes when an account is deleted, and treat a closed sheet the same way. startPhoneIntegrations from @quintal/phone creates it with createNativeSignIn.",
  },
  {
    files: "**/*",
    unless: { files: "packages/phone/src/mobile/start-app-integrations.ts" },
    mode: "deny",
    modules: /^@quintal\/auth\/native-sign-in\/mobile$/,
    message:
      "Only packages/phone/src/mobile/start-app-integrations.ts opens the phone's own Apple and Google sign-in sheets from @quintal/auth/native-sign-in/mobile. Everything else takes the NativeSignIn type from @quintal/auth/native-sign-in, and tests use @quintal/auth/native-sign-in/local.",
  },
  {
    files: `packages/*/src/error-reporting/**/${source}`,
    unless: { files: "packages/*/src/error-reporting/**/*.spec.ts" },
    mode: "allow-only",
    modules: /^(?:zod|\.\/[^/]+\.ts)$/,
    message:
      "The shared error-reporting core (@quintal/integrations/error-reporting) runs in the web app, the site and both phone apps, so it imports only zod and its own files. Keep React Native, Expo and vendor SDKs in src/mobile or the app's own integration, and pass each app's context schema in.",
  },
  {
    files: "**/*",
    unless: { files: "apps/*/web/src/integrations/purchases/revenuecat.ts" },
    mode: "deny",
    modules: /^@revenuecat\/purchases-js(?:\/|$)/,
    message:
      "Only the web app's src/integrations/purchases/revenuecat.ts imports RevenueCat's web SDK, and it only sells. Screens read whether the account is subscribed from the product client (useSubscription), so the server stays the one answer.",
  },
  {
    files: "**/*",
    unless: { files: "packages/subscriptions/src/mobile/purchases/revenuecat{,.spec}.ts" },
    mode: "deny",
    modules: /^react-native-purchases(?:-ui)?(?:\/|$)/,
    message:
      "Only packages/subscriptions/src/mobile/purchases/revenuecat.ts imports RevenueCat's phone SDK, so both phone apps sell the same way, and it only sells. startPhoneIntegrations from @quintal/phone creates it with startPurchases; screens read whether the account is subscribed from the product client (useSubscription), so the server stays the one answer.",
  },
  {
    files: "**/*",
    unless: { files: "packages/ai/src/server/tanstack.ts" },
    mode: "deny",
    modules:
      /^(?:@tanstack\/ai(?:-[^/]+)?|openai|@anthropic-ai\/sdk|@google\/genai|@google\/generative-ai|@mistralai\/mistralai|groq-sdk|cohere-ai|ai|@ai-sdk\/[^/]+)(?:\/|$)/,
    message:
      "Only packages/ai/src/server/tanstack.ts imports TanStack AI, and no file imports a model vendor's SDK. Use @quintal/ai/server for AI requests and its local model for tests. A new server vendor plugs into @quintal/ai as a TanStack AI adapter.",
  },
  {
    files: "**/*",
    unless: { files: "packages/integrations/src/haptics/mobile.ts" },
    mode: "deny",
    modules: /^expo-haptics(?:\/|$)/,
    message:
      "Only packages/integrations/src/haptics/mobile.ts imports expo-haptics, so both phone apps trigger haptics the same way and the local adapter can record each tap in development builds and tests. startPhoneIntegrations from @quintal/phone creates it with createExpoHaptics, and screens call haptics.tap from the integrations.",
  },
  {
    files: "**/*",
    unless: { files: "packages/phone/src/mobile/start-app-integrations.ts" },
    mode: "deny",
    modules: /^@quintal\/integrations\/haptics\/mobile$/,
    message:
      "Only packages/phone/src/mobile/start-app-integrations.ts starts the phone's haptics from @quintal/integrations/haptics/mobile. Everything else takes the Haptics type from @quintal/integrations/haptics, and tests use @quintal/integrations/haptics/local.",
  },
  {
    files: "**/*",
    unless: { files: "packages/ui/src/ui/hooks/use-window-background.ts" },
    mode: "deny",
    modules: /^expo-system-ui(?:\/|$)/,
    message:
      "Only packages/ui/src/ui/hooks/use-window-background.ts imports expo-system-ui. AppRoot from @quintal/ui/mobile paints the phone's window in the theme's background, which shows behind screens while they slide, so a second caller would fight it over that colour. Change the theme's --background instead.",
  },
  {
    files: "**/*",
    unless: {
      files:
        "{apps/*/mobile/src/integrations/notifications/expo.ts,packages/integrations/src/notifications/mobile.ts}",
    },
    mode: "deny",
    modules: /^expo-(?:notifications|task-manager)(?:\/|$)/,
    message:
      "Only packages/integrations/src/notifications/mobile.ts and a phone app's src/integrations/notifications/expo.ts import expo-notifications or expo-task-manager. Screens read permission and act on reminders through notifications from useIntegrations, so the local adapter stands in for the phone's notifications in development builds and tests, and one module owns the background task that clears reminders.",
  },
  {
    files: "**/*",
    unless: { files: "apps/*/mobile/src/integrations/{files,photo-picker}/expo.ts" },
    mode: "deny",
    modules: /^expo-image-picker(?:\/|$)/,
    message:
      "Only a phone app's src/integrations/files/expo.ts or src/integrations/photo-picker/expo.ts imports expo-image-picker. Screens pick photos through the integration from useIntegrations, so the local adapter stands in for the camera and the photo library in development builds and tests.",
  },
  {
    files: "**/*",
    unless: {
      files:
        "{apps/*/mobile/src/integrations/{files,share}/expo.ts,packages/import/src/device/mobile.ts}",
    },
    mode: "deny",
    modules: /^expo-(?:file-system|sharing)(?:\/|$)/,
    message:
      "Only a phone app's src/integrations/files/expo.ts or src/integrations/share/expo.ts, and packages/import/src/device/mobile.ts, import expo-file-system or expo-sharing. Screens share a file through the integrations (files.share or sharing.share), so the local adapter records what was shared in tests and the app clears its cached copies on start; the old app's files are read only through @quintal/import/device.",
  },
  {
    files: "**/*",
    unless: { files: "packages/import/src/device/mobile.ts" },
    mode: "deny",
    modules: /^expo-sqlite(?:\/|$)/,
    message:
      "Only packages/import/src/device/mobile.ts imports expo-sqlite. It opens a copy of the old app's database and returns plain rows, so the product's mapping runs the same against fixtures in tests and development builds. Read old data through the oldAppData integration from useIntegrations.",
  },
  {
    files: "**/*",
    unless: {
      files: "{packages/phone/src/mobile/start-integrations.ts,apps/*/mobile/src/**/*.spec.ts}",
    },
    mode: "deny",
    modules: /^@quintal\/import\/device\/mobile$/,
    message:
      "Only packages/phone/src/mobile/start-integrations.ts creates the phone's old-app reader from @quintal/import/device/mobile. Screens and features read the old app through the oldAppData integration, so tests and development builds can hand them a fixture instead; a spec may run the reader against files on disk.",
  },
  {
    files: "**/*",
    unless: { files: "packages/api/src/mobile/offline.ts" },
    mode: "deny",
    modules: /^expo-network(?:\/|$)/,
    message:
      "Only packages/api/src/mobile/offline.ts imports expo-network, so both phone apps follow the network the same way, including ignoring the no-network report Android sends while a picker covers the app. A phone app calls followNetwork and restoreOffline from @quintal/api/mobile; screens read useIsOffline from the product client.",
  },
  {
    files: "**/*",
    unless: {
      files:
        "{packages/{api/src/mobile/offline,phone/src/mobile/{start-integrations,start-app-integrations,development,app-development}}{,.spec},apps/*/mobile/src/{integrations/startup,kept}}.ts",
    },
    mode: "deny",
    modules: /^@react-native-async-storage\/async-storage(?:\/|$)/,
    message:
      "Only packages/api/src/mobile/offline.ts, start-integrations.ts and start-app-integrations.ts in packages/phone/src/mobile, and a phone app's src/integrations/startup.ts or src/kept.ts import AsyncStorage. offline.ts keeps the query cache on the device, and the others hand the storage to what remembers something between launches, such as PostHog's anonymous ID, the first run and the ID of the device for reminders. In a development build, packages/phone/src/mobile/app-development.ts empties it when the sample data starts over. A phone app calls restoreOffline from @quintal/api/mobile; screens read useIsOffline from the product client.",
  },
  {
    files: "**/*",
    unless: { files: "packages/i18n/src/translator.ts" },
    mode: "deny",
    modules: /^(?:i18next|react-i18next)(?:\/|$)/,
    message:
      "Only packages/i18n/src/translator.ts imports i18next, so every product reads its wording the same way. A product's i18n package passes its wording to createTranslator from @quintal/i18n and types i18next with its own keys through `declare module`.",
  },
  {
    files: `${servers}/**/{domain,*.pure}.ts`,
    mode: "allow-only",
    modules:
      /^\.\.?\/(?:.*\/)?(?:domain|[^/]*\.pure)\.ts$|^@(?:quintal\/)?[^/]+\/contracts\/rules$|^@[^/]+\/i18n\/(?:dates|medicine-words)$/,
    types: /^@[^/]+\/contracts$|^@[^/]+\/i18n$|^@quintal\/i18n\/locales$/,
    message:
      "domain.ts and .pure.ts helpers may import only other domain.ts files and .pure.ts helpers, any type from @<product>/contracts, Locale from @quintal/i18n/locales, Translate from @<product>/i18n, the words for dates and medicines from @<product>/i18n/dates and @<product>/i18n/medicine-words, and values from @<product>/contracts/rules or @quintal/api/contracts/rules, the entries without Zod. Don't type a list, a limit or a type again: when rules lacks a value, move it to a .pure.ts file in the contracts and export it from src/rules.ts. Use a route file in routes/ for schemas, store.ts for storage and worker.ts for Worker bindings.",
  },
  {
    files: "{apps/*/contracts/src,packages/*/src/contracts}/{rules,**/*.pure}.ts",
    mode: "allow-only",
    modules: /^\.\.?\/(?:.*\/)?[^/]*\.pure\.ts$|^@quintal\/api\/contracts\/rules$/,
    types: /^\.\.?\//,
    message:
      "The contracts' src/rules.ts and .pure.ts files hold the lists, limits and rules a server's domain.ts runs, so they may import values only from other .pure.ts files and @quintal/api/contracts/rules. That keeps Zod out. Take types from anywhere in the contracts, and keep schemas in the feature's schemas.ts.",
  },
  {
    files: `{${server},packages/*}/**/${source}`,
    unless: { files: `${servers}/**/{tables,store}.ts` },
    mode: "deny",
    modules: /(?:^|\/)drizzle-orm(?:\/|$)/i,
    message:
      "Only tables.ts and store.ts import Drizzle ORM. In a shared package they live under src/server.",
  },
  {
    files: `{${server},packages/*}/**/${source}`,
    unless: {
      files: `{${server}/src/features/*/routes/*,${server}/src/http/*,${server}/src/app,${server}/src/worker,${sharedServer}/routes/*,packages/server/src/app{,.spec}}.ts`,
    },
    mode: "deny",
    modules: hono,
    message:
      "Only route files, src/http, app.ts and worker.ts import Hono. src/http holds what every route starts from: the environment, who may call and the error answers. Put each endpoint in its own file at src/features/<feature>/routes/<endpoint>.ts (src/server/routes/<endpoint>.ts in a shared package), named for what it does, like routes/join.ts.",
  },
  {
    files: `${server}/src/**/${source}`,
    unless: {
      files: `${server}/src/{actions/**,features/medicines/doses/domain.ts}`,
    },
    mode: "deny",
    modules: /(?:^|\/)(?:domain|record\.pure)\.ts$/,
    names: [
      "takeDoses",
      "editDose",
      "takeAsNeeded",
      "importLegacy",
      "awardAchievements",
      "awardReachedBadges",
      "unlockChapters",
      "unlockReachedChapters",
    ],
    message:
      "This does one part of a change that touches several features, so calling it alone leaves the badges or rhythm chapters behind. Call the whole change from src/actions, like recordTakenDoses.",
  },
  {
    files: `${besideServers}/**/${source}`,
    mode: "deny",
    modules: /^@quintal\/(?:[^/]+\/)?server(?:\/|$)/,
    message:
      "@quintal/server and a shared package's server entry run only in apps/*/server, like the product's own server. Import its contracts entry, like @quintal/auth/contracts, and call the server through the product's client.",
  },
  {
    files: `${daemon}/**/${source}`,
    unless: { files: "**/*.spec.ts" },
    mode: "deny",
    modules:
      /^@quintal\/(?!api\/(?:contracts(?:\/|$)|server$))|^@[^/]+\/server(?:\/|$)|drizzle-orm|^cloudflare:/,
    message:
      "A daemon runs on a person's own computer with Node and SQLite. It may use the route helpers in @quintal/api/server and the error rules in @quintal/api/contracts, and nothing made for Workers, accounts or screens. It reaches the product's server over HTTP, through its features/account/cloud.ts.",
  },
  {
    files: `${daemon}/**/${source}`,
    unless: { files: `${daemon}/src/{app,routes,start,access/guard,**/routes}.ts` },
    mode: "deny",
    modules: hono,
    message:
      "Only a daemon's app.ts, start.ts, access/guard.ts and routes.ts files import Hono. Each feature keeps its endpoints in its own routes.ts, and the work they do in plain functions beside it.",
  },
  {
    files: `packages/*/src/{contracts,client,mobile,web}/**/${source}`,
    mode: "deny",
    modules: /^(?:\.\.\/)+server(?:\/|$)|^@quintal\/(?:[^/]+\/)?server(?:\/|$)/,
    message:
      "Apps import the contracts, client, mobile and web entries, so they can't reach server code, which would ship server secrets and Node-only modules to phones and browsers. Keep what both sides need in src/contracts and import it from src/server, src/client, src/mobile and src/web.",
  },
  {
    files: "**/*",
    unless: { files: "{apps/*/mobile,packages/*/src/mobile}/**" },
    mode: "deny",
    modules: /^@quintal\/(?:[^/]+\/mobile|phone)(?:\/|$)/,
    message:
      "A shared package's mobile entry, like @quintal/auth/mobile, and all of @quintal/phone hold React Native screens and parts, so only phone apps (apps/*/mobile) and other shared phone code use it. Web apps use the package's web entry, like @quintal/auth/web, and servers and clients stay free of React Native.",
  },
  {
    files: "**/*",
    unless: { files: `{${browser},packages/*/src/web}/**` },
    mode: "deny",
    modules: /^@quintal\/[^/]+\/web(?:\/|$)/,
    message:
      "A shared package's web entry, like @quintal/auth/web or @quintal/ui/web, holds DOM screens and parts built on @quintal/ui/shadcn, so only web apps and sites (apps/*/web, apps/*/site) and other shared web code use it. Phone apps use the package's mobile entry, and servers, clients and contracts stay free of the DOM.",
  },
  {
    files: `packages/*/src/web/**/${source}`,
    mode: "deny",
    modules: /^(?:\.\.\/)+mobile(?:\/|$)|^(?:react-native|expo)(?:-[^/]+)?(?:\/|$)|^@expo\//,
    message:
      "A shared package's src/web runs in browsers, so it imports neither React Native, Expo nor the package's src/mobile. Put what both platforms need, like the wording and mutation types in src/client/account-mutation.ts, in src/client or src/contracts and import it from both.",
  },
  {
    files: `packages/*/src/{contracts,client,mobile}/**/${source}`,
    mode: "deny",
    modules: /^(?:\.\.\/)+web(?:\/|$)/,
    message:
      "A shared package's src/contracts, src/client and src/mobile run on phones, so they never import the package's src/web, which holds DOM screens. Put what both platforms need in src/client or src/contracts and import it from both.",
  },
  {
    files: `{apps/*/mobile,packages/*/src/mobile}/**/${source}`,
    mode: "deny",
    modules:
      /^(?:@quintal\/ui\/shadcn|@ui-sdk\/[^/]+|react-dom)(?:\/|$)|(?:^|\/)ui\/shadcn(?:\/|$)/,
    message:
      "The shadcn components in @quintal/ui/shadcn and their DOM libraries (@ui-sdk, react-dom) are for web apps and sites. Phone apps run React Native on Hermes, where they don't render and would bloat the bundle. Use the phone parts from @quintal/ui/mobile.",
  },
  {
    files: `${client}/**/${source}`,
    unless: {
      files: `${client}/{**/*.spec.{ts,tsx},src/server-testing.ts,vitest.sandboxes.ts,development/*.ts}`,
      modules: /^@[^/]+\/server\/(?:testing|sandbox)$/i,
    },
    mode: "types-only",
    modules: /^@[^/]+\/server(?:\/|$)|^(?:\.\.\/)+server(?:\/|$)/i,
    message:
      "Client code may import only types from the server package, by its name (@<product>/server). Use the product's contracts for values. The server/testing and server/sandbox entries are for specs, src/server-testing.ts, vitest.sandboxes.ts and development/, which run in Node. Tests and development builds use the real server from server/sandbox, never a pretend one written in the client.",
  },
  {
    files: `${client}/src/*.ts`,
    unless: {
      files: `${client}/src/{*.spec,index,read-ahead,sandbox,server-testing,starting-points,testing}.ts`,
    },
    mode: "deny",
    modules: /^\.\/features\//,
    message:
      "The files beside src/features, such as keys.ts and refresh.ts, are what every feature starts from, so they import none: a feature that used one would reach the others behind the table in tooling/lint/feature-imports.ts. Only the files that put the whole client together do, like index.ts and read-ahead.ts.",
  },
  {
    files: app,
    unless: {
      files:
        "{**/{*.spec.{ts,tsx},testing.ts,*-testing.ts},apps/*/server/sandbox.ts,packages/sandbox/src/*.ts}",
    },
    mode: "deny",
    modules: /^@quintal\/.+\/testing$/,
    message:
      "A shared package's testing entry, like @quintal/auth/testing, is for specs, the testing files they share and the sandboxes, which run the real server for tests and development. Product code never generates test values such as two-step codes.",
  },
  {
    files: `${frontend}/**/${source}`,
    mode: "deny",
    modules: /(?:^|\/)hono(?:\/|$)|^@hono\//i,
    message: "Import the product's @<product>/client package for API calls.",
  },
  {
    files: "**/*",
    unless: { files: `${client}/**` },
    mode: "deny",
    modules: /^hono\/client(?:\/|$)/i,
    message:
      "Only apps/*/client may import hono/client. Use the product's @<product>/client package.",
  },
  {
    files: `${frontend}/src/ui/**/${source}`,
    mode: "deny",
    modules:
      /^(?:@[^/]+\/(?:contracts(?!\/rules$)|client)(?:\/|$)|(?:@\/|src\/|\.\.?\/(?:[^/]+\/)*)features(?:\/|$))/,
    message:
      "Keep src/ui generic. Compose with contracts and clients in src/features. Plain functions from @<product>/contracts/rules, such as the calendar's, may be used here.",
  },
  {
    files: `${browser}/**/${source}`,
    unless: { files: `${browser}/src/ui/**` },
    mode: "deny",
    modules:
      /^(?:@ui-sdk\/(?:react|core)|cn|class-variance-authority|tailwind-merge|clsx|lucide-react|motion)(?:\/|$)/,
    message: "Import the app's components from src/ui. Only src/ui may import UI vendors.",
  },
  {
    files: `apps/*/mobile/**/${source}`,
    unless: { files: "apps/*/mobile/{src/ui/**,metro.config.cjs}" },
    mode: "deny",
    modules:
      /^(?:@expo\/ui|@quintal\/ui|@react-native-community\/datetimepicker|nativewind|uniwind|react-native-reorderable-list|react-native-svg|cn|class-variance-authority|tailwind-merge|clsx)(?:\/|$)/,
    message:
      "Import the mobile app's components from src/ui, which re-exports the shared parts from @quintal/ui/mobile. Only src/ui may import UI vendors.",
  },
  {
    files: `apps/*/mobile/**/${source}`,
    unless: { files: "apps/*/mobile/src/ui/**" },
    mode: "deny",
    modules: /^react-native$/,
    names: ["StyleSheet"],
    message: "Keep native styles in the mobile app's src/ui.",
  },
  {
    files: `apps/*/mobile/src/**/${source}`,
    unless: {
      files:
        "{**/*.spec.tsx,apps/capshug/mobile/src/ui/{late-time,picker-button,stock-text}.tsx,apps/porcelain/mobile/src/ui/{code/code-line,code/code-list,spot-picture,status-text}.tsx,apps/tastik/mobile/src/ui/stepper.tsx}",
    },
    mode: "deny",
    modules: /^react-native$/,
    names: ["Text", "ActivityIndicator"],
    message:
      "Every phone app writes words with Text and waits with Loading from @quintal/ui/mobile, so the apps look alike and a fix reaches them all. If the shared part lacks something, add it there as an option. The files let through draw what the shared text can't, such as a line of code.",
  },
  {
    files: `apps/*/mobile/src/**/${source}`,
    unless: {
      files:
        "{apps/capshug/mobile/src/ui/{card-mark,late-time,medicine-mark}.tsx,apps/porcelain/mobile/src/ui/glyph-mark.tsx,apps/tastik/mobile/src/ui/{answer-glyph,list-mark}.tsx}",
    },
    mode: "deny",
    modules: /^lucide-react-native(?:\/|$)/,
    message:
      "Draw an icon with Icon from @quintal/ui/mobile and add a missing name to its list, so the phone apps share one set of icons. The files let through draw a product's own marks, such as the kind of a medicine or a list.",
  },
  {
    files: `apps/*/mobile/src/features/**/${source}`,
    unless: { files: "apps/*/mobile/src/features/{onboarding/**,edit-dose/screen.tsx}" },
    mode: "deny",
    modules: /(?:^|\/)ui\/index\.ts$/,
    names: ["Loading"],
    message:
      "When this load fails or the phone is offline, the circle turns for ever. Return NotLoaded from src/ui while the data is missing: it asks for the words for both. Loading is for what never comes from the server, like the first run saved on this phone.",
  },
  {
    files: "**/*",
    unless: { files: "packages/ui/src/mobile/keyboard-screen.tsx" },
    mode: "deny",
    modules: /^react-native-keyboard-controller(?:\/|$)/,
    message:
      "Only packages/ui/src/mobile/keyboard-screen.tsx imports react-native-keyboard-controller, so every screen in both phone apps moves with the keyboard the same way, frame by frame on the UI thread. Wrap the screen in KeyboardScreen or FormScreen, or put the fields in a Sheet, from @quintal/ui/mobile. AppRoot already supplies the keyboard provider.",
  },
  {
    files: "**/*",
    unless: { files: "packages/ui/src/mobile/motion.tsx" },
    mode: "deny",
    modules: /^react-native-(?:reanimated|worklets)(?:\/|$)/,
    message:
      "Only packages/ui/src/mobile/motion.tsx imports Reanimated, so every drawing that moves in both phone apps runs on the UI thread and shows its finished pose at once for people who turned on reduced motion. Build the motion from DrawnStroke or Hug in @quintal/ui/mobile, or add the piece to motion.tsx with its reduced-motion case.",
  },
  {
    files: "**/*",
    mode: "deny",
    modules: /^react-native$/,
    names: ["Animated", "LayoutAnimation"],
    message:
      "React Native's Animated and LayoutAnimation ignore reduced motion unless each screen checks it. Build the motion from DrawnStroke or Hug in @quintal/ui/mobile, or add the piece to packages/ui/src/mobile/motion.tsx with its reduced-motion case.",
  },
  {
    files: `{apps/*/mobile,packages/*}/src/**/${source}`,
    unless: {
      files:
        "{**/*.spec.tsx,packages/ui/**,packages/ai/src/mobile/use-ai-consent.ts,packages/auth/src/mobile/settings.tsx,apps/capshug/mobile/src/features/alarms/start.ts}",
    },
    mode: "deny",
    modules: /^react-native$/,
    names: ["Alert"],
    message:
      "Ask before doing something with useAskFirst, which writes Cancel, and say what went wrong with tellProblem, whose text Android never cuts. Both are in @quintal/ui/mobile and each app's src/ui. The files let through ask with buttons of their own.",
  },
  {
    files: `{apps/*/mobile,packages/*}/src/**/${source}`,
    unless: {
      files:
        "{**/*.{ios,android}.{ts,tsx},apps/*/mobile/src/{integrations/**,development.ts},apps/capshug/mobile/src/features/reminders/device.ts,packages/apple/src/mobile/{menu-tap-guard,native}.ts,packages/auth/src/mobile/start-client.ts,packages/import/src/device/mobile.ts,packages/phone/src/mobile/{app-development,start-app-integrations}.ts}",
    },
    mode: "deny",
    modules: /^react-native$/,
    names: ["Platform"],
    message:
      "A screen never asks which phone it is on. Put what differs in a shared part with an .ios and an .android file that take the same props, like packages/ui/src/mobile/menu.ios.tsx, and import it without an extension. The files let through talk to the phone or the server and draw nothing.",
  },
  {
    files: `{apps/*/mobile,packages/*}/src/**/${source}`,
    unless: { files: "packages/ui/src/mobile/{menu,sheet}.ios.tsx" },
    mode: "deny",
    modules: /^(?:@expo\/ui|react-native-screens\/experimental)(?:\/|$)/,
    message:
      "What stays on the screen is ours, in the product's own look: Choice, Button, Pill, TextField, Rows. Only what opens over it for a moment is the system's, through Menu, HoldMenu and Sheet from @quintal/ui/mobile.",
  },
  {
    files: `{apps/*/mobile,packages/*}/src/**/${source}`,
    unless: { files: "packages/ui/src/mobile/{drawn-sheet,update-required}.tsx" },
    mode: "deny",
    modules: /^react-native$/,
    names: ["Modal", "ActionSheetIOS"],
    message:
      "Show it in Sheet or Menu from @quintal/ui/mobile, which use the iPhone's own sheets and menus and ours on Android.",
  },
  {
    files: "**/*",
    mode: "deny",
    modules: /^react-native$/,
    names: ["KeyboardAvoidingView"],
    message:
      "React Native's KeyboardAvoidingView animates after the keyboard, so the iPhone keyboard outran the quick-add bar. Wrap the screen in KeyboardScreen or FormScreen, or put the fields in a Sheet, from @quintal/ui/mobile; they follow the keyboard frame by frame.",
  },
  {
    files: app,
    unless: reactHookOwner,
    mode: "deny",
    modules: /^react$/,
    names: ["useEffect", "useLayoutEffect", "useInsertionEffect"],
    message:
      "Derive during render, use TanStack Query for server data, put user actions in an event handler, or use useSyncExternalStore for outside state. Put necessary effects in src/ui/hooks.",
  },
  {
    files: app,
    unless: reactHookOwner,
    mode: "deny",
    modules: /^(?:expo-router|@react-navigation\/[^/]+)$/,
    names: ["useFocusEffect"],
    message:
      "useFocusEffect is useEffect for a screen in front. Read useIsFocused during render, let TanStack Query refetch stale data, or send people elsewhere with Redirect. Put necessary effects in src/ui/hooks.",
  },
  {
    files: app,
    mode: "deny",
    modules: /^react$/,
    names: ["useMemo", "useCallback"],
    message:
      "Derive during render. The React Compiler memoizes values and callbacks everywhere, including in src/ui/hooks.",
  },
  {
    files: app,
    unless: reactHookOwner,
    mode: "deny",
    modules: /^react$/,
    wholeModule: true,
    message: "Use named React imports so product code can only access its supported hooks.",
  },
  {
    files: `{apps,packages}/**/${source}`,
    unless: { files: "packages/desktop/src/{main,preload}/*.ts" },
    mode: "deny",
    modules: /^electron(?:\/|$)/,
    message:
      "The window belongs to @quintal/desktop, so every Mac app opens, signs in and updates the same way. Pass what the product adds to startDesktop and exposeDesktop, and ask for it in the page through window.desktopApp.",
  },
  {
    files: "**/*",
    unless: { files: "packages/desktop/src/main/desktop-app.ts" },
    mode: "deny",
    modules: /^electron-updater(?:\/|$)/,
    message:
      "Only packages/desktop/src/main/desktop-app.ts imports electron-updater, and it hands the updater to appUpdates in updates.ts, so the update rules run against a fake updater in updates.spec.ts. Pass the updater in instead of importing it.",
  },
  {
    files: `apps/*/desktop/**/${source}`,
    unless: { files: "apps/*/desktop/testing/**" },
    mode: "deny",
    modules: /^@[^/]+\/web(?:\/|$)/,
    workspace: /^apps\/[^/]+\/web$/,
    message: "Keep the desktop process separate from the renderer. Share data through contracts.",
  },
  {
    files: `${frontend}/**/${source}`,
    mode: "deny",
    modules: /^(?:@(?!quintal\/)[^/]+\/desktop(?:\/|$)|@quintal\/desktop\/(?:main|preload)$)/,
    workspace: /^apps\/[^/]+\/desktop$/,
    message:
      "Talk to the desktop process through window.desktopApp, which @quintal/desktop/web reads.",
  },
  {
    files: `{apps/*/client/src,packages/*/src/client}/**/${source}`,
    unless: { files: "{**/*.spec.{ts,tsx},packages/api/src/client/change.ts}" },
    mode: "deny",
    modules: /^@tanstack\/react-query$/,
    names: ["useMutation", "mutationOptions"],
    message:
      "Write a change with changeOptions or useChange from @quintal/api/client. They don't compile until the change says which line it waits in (scope, or inNoLine) and what it does with the answer (onSuccess or onSettled, or refreshesNothing), so neither is forgotten.",
  },
  {
    files: `{apps/*/{web,mobile,desktop}/src,packages/*/src/{web,mobile}}/**/${source}`,
    unless: {
      files:
        "{**/*.spec.{ts,tsx},**/testing/**,**/dev-tools.tsx,apps/capshug/mobile/src/features/reminders/{device.ts,handoff.tsx},apps/porcelain/mobile/src/features/start/start-screen.tsx,apps/porcelain/web/src/features/this-computer/queries.ts,packages/import/src/mobile/{import-screens.tsx,use-import-offer.ts},packages/phone/src/mobile/starting-points.tsx,packages/subscriptions/src/mobile/restore-purchases.ts}",
    },
    mode: "deny",
    modules: /^@(?:tanstack\/react-query|quintal\/api\/client)$/,
    names: ["useMutation", "mutationOptions", "MutationObserver", "useChange", "changeOptions"],
    message:
      "A screen doesn't make its own change. Write it once in apps/<product>/client, or in the package's src/client, so the web, the phone and the desktop send it, undo it and refresh the same lists, and call its hook here, or send it with sendChange outside a component. The files let through change something only this device has, such as its reminders.",
  },
  {
    files: `{apps/*/*,packages/*}/src/**/${source}`,
    unless: { files: "{**/*.spec.{ts,tsx},packages/sandbox/src/commands.ts}" },
    mode: "deny",
    modules: /^(?:node:)?timers(?:\/promises)?$/,
    message:
      "Wait for the event that makes the work ready. Keep time-based behavior in a dedicated scheduler.",
  },
];
