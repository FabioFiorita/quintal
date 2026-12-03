import type { Page, Route } from "playwright";
import type { BrowserCommandContext } from "vitest/node";

const offerings = {
  current_offering_id: "default",
  custom_web_checkout_enabled: true,
  offerings: [
    {
      description: "The standard set of packages",
      identifier: "default",
      metadata: null,
      packages: [
        {
          identifier: "$rc_weekly",
          platform_product_identifier: "weekly",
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

const products = {
  product_details: [
    {
      current_price: {
        amount: 99,
        amount_micros: 990000,
        currency: "USD",
      },
      default_purchase_option_id: "base_option",
      default_subscription_option_id: "base_option",
      description: null,
      identifier: "weekly",
      normal_period_duration: "P1W",
      product_type: "subscription",
      purchase_options: {
        base_option: {
          base: {
            cycle_count: 1,
            period_duration: "P1W",
            price: {
              amount: 99,
              amount_micros: 990000,
              currency: "USD",
            },
          },
          discount: null,
          id: "base_option",
          intro_price: null,
          price_id: "prc78535721c8804334ae25",
          trial: null,
        },
      },
      subscription_options: {
        base_option: {
          base: {
            cycle_count: 1,
            period_duration: "P1W",
            price: {
              amount: 99,
              amount_micros: 990000,
              currency: "USD",
            },
          },
          discount: null,
          id: "base_option",
          intro_price: null,
          price_id: "prc78535721c8804334ae25",
          trial: null,
        },
      },
      title: "Weekly",
    },
    {
      current_price: {
        amount: 1999,
        amount_micros: 19990000,
        currency: "USD",
      },
      default_purchase_option_id: "base_option",
      default_subscription_option_id: "base_option",
      description: null,
      identifier: "yearly",
      normal_period_duration: "P1Y",
      product_type: "subscription",
      purchase_options: {
        base_option: {
          base: {
            cycle_count: 1,
            period_duration: "P1Y",
            price: {
              amount: 1999,
              amount_micros: 19990000,
              currency: "USD",
            },
          },
          discount: null,
          id: "base_option",
          intro_price: null,
          price_id: "prc3e2a1acc0a87433e986d",
          trial: null,
        },
      },
      subscription_options: {
        base_option: {
          base: {
            cycle_count: 1,
            period_duration: "P1Y",
            price: {
              amount: 1999,
              amount_micros: 19990000,
              currency: "USD",
            },
          },
          discount: null,
          id: "base_option",
          intro_price: null,
          price_id: "prc3e2a1acc0a87433e986d",
          trial: null,
        },
      },
      title: "Yearly",
    },
  ],
};

declare module "vitest/browser" {
  interface BrowserCommands {
    serveTestStore: () => Promise<void>;
  }
}

async function answer(route: Route) {
  const path = new URL(route.request().url()).pathname;
  if (path.endsWith("/offerings")) return route.fulfill({ json: offerings });
  if (path.includes("/rcbilling/v1/subscribers/") && path.endsWith("/products")) {
    return route.fulfill({ json: products });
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
  async serveTestStore({ page }: BrowserCommandContext & { page: Page }) {
    await page.route("**/__tastik_revenuecat/**", answer);
    await page.route("https://e.revenue.cat/**", (route) => route.fulfill({ json: {} }));
  },
};
