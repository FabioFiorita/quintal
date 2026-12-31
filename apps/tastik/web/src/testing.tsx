import type { BrowserSignIn } from "@quintal/auth/web";
import type { AppVersionGate } from "@quintal/api/client";
import { aiChoices, type AiChoice, type AiChoiceOnDevice } from "@quintal/ai/client";
import { memoryStorage } from "@quintal/api/client/local";
import type { SavedJourney } from "@quintal/onboarding/contracts";
import { createTastikQueryClient, firstRunOnDevice, type FirstRunOnDevice } from "@tastik/client";
import type { CreateStarterList } from "@tastik/contracts";
import {
  anotherPerson,
  openTastikSandbox,
  type TastikPerson,
  type TastikSandbox,
} from "@tastik/client/sandbox";
import type { DesktopAppUpdates } from "@tastik/contracts/desktop";
import type { Locale } from "@tastik/i18n";
import { createMemoryHistory } from "@tanstack/react-router";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach } from "vitest";
import { page } from "vitest/browser";
import { createTastikRouter, TastikWeb } from "./app.tsx";
import { appUpdateStore } from "./features/app-update/store.ts";
import { createLocalAnalytics } from "@quintal/integrations/analytics/local";
import { createLocalErrorReporting } from "@quintal/integrations/error-reporting/local";
import { pageErrorSchema } from "@quintal/integrations/web/error-context";
import type { SpeechRecognition } from "@quintal/integrations/speech";
import { createLocalSpeech, type LocalSpeechOptions } from "@quintal/integrations/speech/local";
import { eventSchemas } from "./integrations/analytics/events.ts";
import { screens } from "./screens.ts";
import { checkoutInBrowser } from "./integrations/purchases/checkout-in-browser.ts";
import { createLocalPurchases } from "./integrations/purchases/local.ts";

const errorSchema = pageErrorSchema(screens);

export const thisPage = {
  host: location.origin,
  newId: () => crypto.randomUUID(),
};

export function useTestApp(width: number) {
  const state = {} as {
    root: Root;
    container: HTMLDivElement;
    analytics: ReturnType<typeof createLocalAnalytics<typeof eventSchemas>>;
    errors: ReturnType<typeof createLocalErrorReporting<typeof errorSchema>>;
    client: TastikSandbox;
    purchases: ReturnType<typeof createLocalPurchases>;
    speech: ReturnType<typeof createLocalSpeech>;
    router: ReturnType<typeof createTastikRouter>;
    opened: string[];
    left: string[];
    firstRun: FirstRunOnDevice;
    aiChoice: AiChoiceOnDevice;
  };

  beforeEach(async () => {
    await page.viewport(width, 800);
    state.analytics = createLocalAnalytics(eventSchemas);
    state.errors = createLocalErrorReporting(errorSchema);
    state.firstRun = firstRunOnDevice(memoryStorage());
    state.container = document.createElement("div");
    document.body.append(state.container);
    state.root = createRoot(state.container);
  });

  afterEach(() => {
    state.root.unmount();
    state.container.remove();
  });

  async function open(
    path: string | ((client: TastikSandbox) => string | Promise<string>),
    {
      locale = "en",
      signedOut = false,
      checkout,
      before,
      speech = {},
      onboardingLeftAt,
      starterListLeft,
      signInInBrowser,
      versionGate,
      appUpdates,
      aiChoice = { enabled: true, consented: true },
      world,
      now,
      ...options
    }: Omit<TastikPerson, "signedIn"> & {
      world?: TastikSandbox;
      now?: () => string;
      locale?: Locale;
      signedOut?: boolean;
      checkout?: string;
      speech?: LocalSpeechOptions | SpeechRecognition;
      before?: (client: TastikSandbox) => unknown;
      onboardingLeftAt?: SavedJourney;
      starterListLeft?: CreateStarterList;
      signInInBrowser?: BrowserSignIn;
      versionGate?: AppVersionGate;
      appUpdates?: DesktopAppUpdates;
      aiChoice?: AiChoice;
    } = {},
  ) {
    if (onboardingLeftAt) await state.firstRun.onboarding.save(onboardingLeftAt);
    if (starterListLeft) await state.firstRun.starterList.save(starterListLeft);
    state.root.unmount();
    state.root = createRoot(state.container);
    const person = {
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      ...options,
      signedIn: !signedOut,
    };
    state.client = world
      ? await anotherPerson(world, person)
      : await openTastikSandbox({ ...thisPage, ...person, now });
    await before?.(state.client);
    state.purchases = createLocalPurchases({ locale, onBought: state.client.subscribe });
    state.opened = [];
    state.left = [];
    state.speech = createLocalSpeech("listen" in speech ? {} : speech);
    const choices = aiChoices(memoryStorage());
    let firstAccount = true;
    const integrations = {
      aiChoice: (accountId: string | undefined) => {
        const choice = choices(accountId);
        if (firstAccount) {
          if (aiChoice.consented) void choice.allow();
          if (!aiChoice.enabled) void choice.setEnabled(false);
          firstAccount = false;
        }
        state.aiChoice = choice;
        return choice;
      },
      speech: "listen" in speech ? speech : state.speech.speech,
      analytics: state.analytics.analytics,
      reporting: state.errors.reporting,
      purchases:
        checkout === undefined
          ? state.purchases.purchases
          : checkoutInBrowser({ checkout, open: (url) => state.opened.push(url) }),
    };
    const queryClient = createTastikQueryClient(state.client);
    const { queries } = queryClient.getDefaultOptions();
    queryClient.setDefaultOptions({
      queries: { ...queries, retry: false },
      mutations: { retryDelay: 0 },
    });
    state.router = createTastikRouter(
      integrations,
      locale,
      {
        client: state.client,
        queryClient,
        ...state.firstRun,
        leave: (address) => state.left.push(address),
        signInInBrowser,
        appUpdates: appUpdates && appUpdateStore(appUpdates),
      },
      createMemoryHistory({
        initialEntries: [typeof path === "string" ? path : await path(state.client)],
      }),
    );
    state.root.render(
      <TastikWeb
        client={state.client}
        integrations={integrations}
        locale={locale}
        queryClient={queryClient}
        router={state.router}
        updateRequired={
          versionGate && { gate: versionGate, openInBrowser: (url) => state.opened.push(url) }
        }
      />,
    );
    return state.client;
  }

  return { state, open };
}

export function dropConnection<Client extends object>(
  client: Client,
  operations: (keyof Client)[],
) {
  const failed = new Map<keyof Client, number>();
  const originals = operations.map((operation) => [operation, client[operation]] as const);
  for (const operation of operations) {
    Object.assign(client, {
      [operation]: async () => {
        failed.set(operation, (failed.get(operation) ?? 0) + 1);
        throw new TypeError("Failed to fetch");
      },
    });
  }
  return {
    failures: (operation: keyof Client) => failed.get(operation) ?? 0,
    restore: () => {
      for (const [operation, original] of originals)
        Object.assign(client, { [operation]: original });
    },
  };
}

export async function openAccountMenu() {
  if (window.innerWidth < 768) {
    await page
      .getByRole("button", { name: /^(Show or hide your lists|Mostrar ou esconder suas listas)$/ })
      .click();
  }
  await page.getByRole("button", { name: /^(Your account|Sua conta):/ }).click();
}
