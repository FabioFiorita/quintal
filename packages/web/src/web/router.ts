import { endsSession } from "@quintal/api/client";
import type { Locale } from "@quintal/i18n/locales";
import type { PageErrorReporting } from "@quintal/integrations/web/error-context";
import { reportUncaughtPageErrors } from "@quintal/integrations/web/uncaught-errors";
import { hashKey, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { parseSearchWith, stringifySearchWith, type AnyRouter } from "@tanstack/react-router";
import { isSignedOutScreen, type AccountScreen } from "./screens.ts";

const asWritten = (value: string) => value;

export const routerDefaults = {
  parseSearch: parseSearchWith(asWritten),
  stringifySearch: stringifySearchWith(String),
  defaultPreload: "intent",
  defaultPreloadStaleTime: 0,
} as const;

type AnyScreen<Screen> = Screen | AccountScreen;

export interface FollowedApp<Screen extends string> {
  readonly router: AnyRouter;
  readonly screens: readonly Screen[];
  readonly locale: () => Locale;
  readonly analytics: {
    record(event: "screen_viewed", properties: { screen: AnyScreen<Screen>; locale: Locale }): void;
  };
  readonly reporting: PageErrorReporting<AnyScreen<Screen>>;
  readonly queryClient: QueryClient;
  readonly sessionKey: QueryKey;
  readonly onFailure?: (error: unknown) => void;
}

function screenReader<Screen extends string>({
  router,
  screens,
}: Pick<FollowedApp<Screen>, "router" | "screens">) {
  return (): AnyScreen<Screen> | "unknown" => {
    const leaf = router.state.matches.at(-1);
    if (!leaf) return "unknown";
    if (leaf.status === "notFound" || leaf.routeId === "__root__") return "not_found";
    const { screen }: { screen?: unknown } = leaf.staticData;
    return screens.find((candidate) => candidate === screen) ?? "unknown";
  };
}

function watchSession(
  {
    queryClient,
    sessionKey,
    onFailure,
  }: Pick<FollowedApp<string>, "queryClient" | "sessionKey" | "onFailure">,
  ended: () => void,
) {
  const failed = (error: unknown) => {
    if (endsSession(error)) ended();
    onFailure?.(error);
  };
  let signedIn = queryClient.getQueryData(sessionKey) != null;
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated") return;
    if (event.action.type === "error") failed(event.action.error);
    if (event.query.queryHash !== hashKey(sessionKey) || event.action.type !== "success") return;
    const wasSignedIn = signedIn;
    signedIn = event.action.data != null;
    if (wasSignedIn && !signedIn && !event.action.manual) ended();
  });
  queryClient.getMutationCache().subscribe((event) => {
    if (event.type === "updated" && event.action.type === "error") failed(event.action.error);
  });
}

export function followRouter<Screen extends string>(app: FollowedApp<Screen>) {
  const { router, analytics, reporting, locale } = app;
  const screen = screenReader(app);
  router.update({
    ...router.options,
    defaultOnCatch: (error) => reporting.report(error, { where: "screen", screen: screen() }),
  });
  router.subscribe("onResolved", ({ fromLocation, pathChanged }) => {
    const current = screen();
    if (current !== "unknown" && (!fromLocation || pathChanged)) {
      analytics.record("screen_viewed", { screen: current, locale: locale() });
    }
  });
  watchSession(app, () => {
    if (isSignedOutScreen(screen())) return;
    const search = stringifySearchWith(String)({ next: router.state.location.href, ended: true });
    void router.navigate({ href: `/sign-in${search}`, ignoreBlocker: true });
  });
  return {
    screen,
    reportUncaughtErrors: () =>
      reportUncaughtPageErrors((error, from) =>
        reporting.report(error, {
          where: from === "error" ? "window" : "promise",
          screen: screen(),
        }),
      ),
  };
}
