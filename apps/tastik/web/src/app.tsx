import {
  endsSession,
  sessionQueryOptions,
  TastikApiError,
  TastikClientProvider,
  type StarterListOnDevice,
  type TastikClient,
} from "@tastik/client";
import type { SocialProvider } from "@quintal/auth/contracts";
import type { BrowserSignIn } from "@quintal/auth/web";
import { forgetJourneyOnSignOut, type OnboardingOnDevice } from "@quintal/onboarding/client";
import type { Locale } from "@tastik/i18n";
import { hashKey, QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import {
  createRouter,
  parseSearchWith,
  RouterProvider,
  stringifySearchWith,
  type RouterHistory,
} from "@tanstack/react-router";
import type { AppUpdateStore } from "./features/app-update/store.ts";
import { IntegrationsProvider } from "./integrations/index.tsx";
import type { Integrations } from "./integrations/startup.ts";
import { LanguageProvider } from "./language.tsx";
import {
  UpdateRequiredScreen,
  type UpdateRequiredServices,
} from "./features/update-required/screen.tsx";
import { routeTree } from "./routeTree.gen.ts";
import { MotionRoot } from "./ui/motion.tsx";
import { isSignedOutScreen, type Screen } from "./screens.ts";
import "./theme.css";

declare module "@tanstack/react-router" {
  interface Register {
    router: TastikRouter["router"];
  }
  interface StaticDataRouteOption {
    screen?: Screen;
  }
}

export type TastikRouter = ReturnType<typeof createTastikRouter>;

export interface TastikServices {
  client: TastikClient;
  queryClient: QueryClient;
  onboarding: OnboardingOnDevice;
  starterList: StarterListOnDevice;
  leave: (address: string) => void;
  signInProviders: readonly SocialProvider[];
  signInInBrowser?: BrowserSignIn;
  appUpdates?: AppUpdateStore;
}

export interface TastikRouterContext extends TastikServices {
  isLaunching: () => boolean;
}

function valueAsWritten(value: string) {
  return value;
}

function errorCode(error: unknown) {
  return error instanceof TastikApiError ? error.body.error : undefined;
}

export function createTastikRouter(
  { analytics, reporting }: Integrations,
  locale: Locale,
  context: TastikServices,
  history?: RouterHistory,
) {
  let launching = true;
  const router = createRouter({
    routeTree,
    history,
    context: { ...context, isLaunching: () => launching } satisfies TastikRouterContext,
    basepath: import.meta.env.BASE_URL,
    parseSearch: parseSearchWith(valueAsWritten),
    stringifySearch: stringifySearchWith(String),
    defaultOnCatch: (error) => reporting.report(error, { where: "screen", screen: screen() }),
  });
  function screen(): Screen | "unknown" {
    const leaf = router.state.matches.at(-1);
    if (!leaf) return "unknown";
    if (leaf.status === "notFound" || leaf.routeId === "__root__") return "not_found";
    return leaf.staticData.screen ?? "unknown";
  }
  router.subscribe("onResolved", ({ fromLocation, pathChanged }) => {
    launching = false;
    const current = screen();
    if (current !== "unknown" && (!fromLocation || pathChanged)) {
      analytics.screenViewed({ screen: current, locale });
    }
  });
  function sessionEnded() {
    if (isSignedOutScreen(screen())) return;
    void router.navigate({
      to: "/sign-in",
      search: { next: router.state.location.href, ended: true },
    });
  }
  function redirectFor(error: unknown) {
    const code = errorCode(error);
    if (endsSession(error)) sessionEnded();
    if (
      code === "subscription_required" &&
      screen() !== "paywall" &&
      !isSignedOutScreen(screen())
    ) {
      void router.navigate({ to: "/subscribe", search: { next: router.state.location.href } });
    }
  }
  const session = sessionQueryOptions(context.client).queryKey;
  forgetJourneyOnSignOut(context.queryClient, session, context.onboarding);
  forgetJourneyOnSignOut(context.queryClient, session, context.starterList);
  let signedIn = context.queryClient.getQueryData(session) != null;
  context.queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated") return;
    if (event.action.type === "error") redirectFor(event.action.error);
    if (event.query.queryHash !== hashKey(session) || event.action.type !== "success") return;
    const wasSignedIn = signedIn;
    signedIn = event.action.data != null;
    if (!wasSignedIn || signedIn) return;
    if (!event.action.manual) sessionEnded();
  });
  context.queryClient.getMutationCache().subscribe((event) => {
    if (event.type === "updated" && event.action.type === "error") redirectFor(event.action.error);
  });
  return { router, screen };
}

export function TastikWeb({
  client,
  integrations,
  locale,
  queryClient,
  router,
  updateRequired,
}: {
  client: TastikClient;
  integrations: Integrations;
  locale: Locale;
  queryClient: QueryClient;
  router: TastikRouter;
  updateRequired?: UpdateRequiredServices;
}) {
  return (
    <LanguageProvider locale={locale}>
      <IntegrationsProvider integrations={integrations}>
        <TastikClientProvider client={client}>
          <QueryClientProvider client={queryClient}>
            <MotionRoot>
              <RouterProvider router={router.router} />
              {updateRequired ? <UpdateRequiredScreen {...updateRequired} /> : null}
            </MotionRoot>
          </QueryClientProvider>
        </TastikClientProvider>
      </IntegrationsProvider>
    </LanguageProvider>
  );
}
