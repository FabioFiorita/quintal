import {
  onUnseenRemovalFailure,
  RecordAiUsed,
  sessionQueryOptions,
  TastikClientProvider,
  type FirstRunOnDevice,
  type TastikClient,
} from "@tastik/client";
import type { BrowserSignIn } from "@quintal/auth/contracts";
import type { AppUpdateStore, DesktopShell } from "@quintal/desktop/web";
import { requiresSubscription } from "@quintal/subscriptions/client";
import type { Locale } from "@tastik/i18n";
import { onSite } from "@tastik/i18n/site";
import { followRouter, routerDefaults } from "@quintal/web";
import { isSignedOutScreen } from "@quintal/web/screens";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { createRouter, RouterProvider, type RouterHistory } from "@tanstack/react-router";
import { useSyncExternalStore } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@quintal/ui/shadcn/alert-dialog";
import { Button } from "@quintal/ui/web";
import { forgetLastListOnceGone } from "./features/lists/last-list.ts";
import { IntegrationsProvider } from "./integrations/provider.ts";
import type { Integrations } from "./integrations/startup.ts";
import { LanguageProvider, useLanguage } from "./language.tsx";
import { UpdateRequiredScreen } from "./features/account/account.tsx";
import { saveFailure } from "./features/saving.ts";
import { routeTree } from "./routeTree.gen.ts";
import { MotionRoot } from "./ui/motion.tsx";
import { screens, type Screen } from "./screens.ts";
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

export interface TastikServices extends FirstRunOnDevice {
  client: TastikClient;
  queryClient: QueryClient;
  leave: (address: string) => void;
  signInInBrowser?: BrowserSignIn;
  appUpdates?: AppUpdateStore;
}

export interface TastikRouterContext extends TastikServices {
  isLaunching: () => boolean;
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
  updateRequired?: DesktopShell["updateRequired"];
}) {
  return (
    <LanguageProvider locale={locale}>
      <IntegrationsProvider integrations={integrations}>
        <TastikClientProvider client={client}>
          <QueryClientProvider client={queryClient}>
            <RecordAiUsed analytics={integrations.analytics} />
            <MotionRoot>
              <RouterProvider router={router.router} />
              <RemovalFailure store={router.removalFailure} />
              {updateRequired ? (
                <UpdateRequiredScreen
                  {...updateRequired}
                  downloadUrl={onSite(locale, "download")}
                />
              ) : null}
            </MotionRoot>
          </QueryClientProvider>
        </TastikClientProvider>
      </IntegrationsProvider>
    </LanguageProvider>
  );
}

function removalFailureStore(queryClient: QueryClient) {
  let state: { open: boolean; error?: unknown } = { open: false };
  const listeners = new Set<() => void>();
  const show = (next: typeof state) => {
    state = next;
    for (const listener of listeners) listener();
  };
  onUnseenRemovalFailure(queryClient, (error) => show({ open: true, error }));
  return {
    state: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    close: () => show({ ...state, open: false }),
  };
}

export function createTastikRouter(
  { analytics, reporting }: Integrations,
  locale: Locale,
  context: TastikServices,
  history?: RouterHistory,
) {
  let launching = true;
  const router = createRouter({
    ...routerDefaults,
    routeTree,
    history,
    context: { ...context, isLaunching: () => launching } satisfies TastikRouterContext,
    basepath: import.meta.env.BASE_URL,
  });
  router.subscribe("onResolved", () => {
    launching = false;
  });
  const sessionKey = sessionQueryOptions(context.client).queryKey;
  const followed = followRouter({
    router,
    screens,
    locale: () => locale,
    analytics,
    reporting,
    queryClient: context.queryClient,
    sessionKey,
    onFailure: askToSubscribe,
  });
  function askToSubscribe(error: unknown) {
    const screen = followed.screen();
    if (!requiresSubscription(error) || screen === "paywall" || isSignedOutScreen(screen)) return;
    void router.navigate({
      to: "/subscribe",
      search: { next: router.state.location.href },
      ignoreBlocker: true,
    });
  }
  forgetLastListOnceGone(context);
  context.forgetOnSignOut(context.queryClient, sessionKey);
  return { router, ...followed, removalFailure: removalFailureStore(context.queryClient) };
}

function RemovalFailure({ store }: { store: TastikRouter["removalFailure"] }) {
  const { t } = useLanguage();
  const { open, error } = useSyncExternalStore(store.subscribe, store.state);
  return (
    <AlertDialog open={open} onOpenChange={(next) => (next ? undefined : store.close())}>
      <AlertDialogContent className="rounded-xl">
        <AlertDialogHeader>
          <AlertDialogTitle>{t(saveFailure(error))}</AlertDialogTitle>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel render={<Button variant="outline" />}>
            {t("app.close")}
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
