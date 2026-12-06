import type { Page, Route } from "playwright";
import type { BrowserCommandContext } from "vitest/node";

type Shorter = "monthly" | "weekly";

const shorterPlans = {
  monthly: { packageId: "$rc_monthly", title: "Monthly", period: "P1M", cents: 299 },
  weekly: { packageId: "$rc_weekly", title: "Weekly", period: "P1W", cents: 99 },
} as const satisfies Record<Shorter, unknown>;

const yearlyPlan = { title: "Yearly", period: "P1Y", cents: 1999 };

function offerings(shorter: Shorter) {
  return {
    current_offering_id: "default",
    custom_web_checkout_enabled: true,
    offerings: [
      {
        description: "The standard set of packages",
        identifier: "default",
        metadata: null,
        packages: [
          {
            identifier: shorterPlans[shorter].packageId,
            platform_product_identifier: shorter,
          },
          {
            identifier: "$rc_annual",
            platform_product_identifier: "yearly",
          },
        ],
      },
    ],
    placements: {
      fallback_offering_id: "default",
    },
  };
}

function product(
  identifier: string,
  { title, period, cents }: { title: string; period: string; cents: number },
) {
  const price = { amount: cents, amount_micros: cents * 10_000, currency: "USD" };
  const option = {
    base: { cycle_count: 1, period_duration: period, price },
    discount: null,
    id: "base_option",
    intro_price: null,
    price_id: `prc_${identifier}`,
    trial: null,
  };
  return {
    current_price: price,
    default_purchase_option_id: "base_option",
    default_subscription_option_id: "base_option",
    description: null,
    identifier,
    normal_period_duration: period,
    product_type: "subscription",
    purchase_options: { base_option: option },
    subscription_options: { base_option: option },
    title,
  };
}

function products(shorter: Shorter) {
  return {
    product_details: [product(shorter, shorterPlans[shorter]), product("yearly", yearlyPlan)],
  };
}

declare module "vitest/browser" {
  interface BrowserCommands {
    serveTestStore: (shorter?: Shorter) => Promise<void>;
  }
}

async function answer(route: Route, shorter: Shorter) {
  const path = new URL(route.request().url()).pathname;
  if (path.endsWith("/offerings")) return route.fulfill({ json: offerings(shorter) });
  if (path.includes("/rcbilling/v1/subscribers/") && path.endsWith("/products")) {
    return route.fulfill({ json: products(shorter) });
  }
  if (path.includes("/v1/subscribers/")) {
    return route.fulfill({
      json: {
        request_date: "2026-12-03T06:00:00Z",
        request_date_ms: 1796364000000,
        subscriber: {
          entitlements: {},
          first_seen: "2026-12-03T06:00:00Z",
          last_seen: "2026-12-03T06:00:00Z",
          management_url: null,
          non_subscriptions: {},
          original_app_user_id: path.split("/").at(-1),
          original_application_version: null,
          original_purchase_date: null,
          other_purchases: {},
          subscriptions: {},
        },
      },
    });
  }
  return route.fulfill({ status: 404, json: {} });
}

export const revenueCatTestStore = {
  async serveTestStore(
    { page }: BrowserCommandContext & { page: Page },
    shorter: Shorter = "monthly",
  ) {
    await page.unroute("**/__tastik_revenuecat/**");
    await page.route("**/__tastik_revenuecat/**", (route) => answer(route, shorter));
    await page.route("https://e.revenue.cat/**", (route) => route.fulfill({ json: {} }));
  },
};
