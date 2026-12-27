import type { Page, Route } from "playwright";
import type { BrowserCommandContext } from "vitest/node";

const monthlyPlan = { title: "Monthly", period: "P1M", cents: 299 };
const yearlyPlan = { title: "Yearly", period: "P1Y", cents: 1499 };

const none = { bottom: 0, leading: 0, top: 0, trailing: 0 };
const fill = { type: "fill", value: null };
const fit = { type: "fit", value: null };

function text(id: string) {
  return {
    background_color: null,
    color: {
      dark: { type: "hex", value: "#fbfaf9ff" },
      light: { type: "hex", value: "#0c0a09ff" },
    },
    font_size: 16,
    font_weight: "regular",
    horizontal_alignment: "center",
    id,
    margin: none,
    name: id,
    padding: none,
    size: { height: fit, width: fill },
    text_lid: id,
    type: "text",
  };
}

function paywall(id: string, title: { en_US: string; pt_BR: string }) {
  return {
    asset_base_url: "https://assets.pawwalls.com",
    automatically_scale_font_size: false,
    components_config: {
      base: {
        background: {
          type: "color",
          value: {
            dark: { type: "hex", value: "#141211ff" },
            light: { type: "hex", value: "#ffffffff" },
          },
        },
        header: null,
        sticky_footer: null,
        stack: {
          background: null,
          background_color: null,
          border: null,
          components: [text("title"), text("list"), text("surface")],
          dimension: { alignment: "center", distribution: "start", type: "vertical" },
          id: "root",
          margin: none,
          name: "Root",
          padding: none,
          shadow: null,
          shape: null,
          size: { height: fill, width: fill },
          spacing: 8,
          type: "stack",
        },
      },
    },
    components_localizations: {
      en_US: { title: title.en_US, list: "{{ custom.list }}", surface: "{{ custom.surface }}" },
      pt_BR: { title: title.pt_BR, list: "{{ custom.list }}", surface: "{{ custom.surface }}" },
    },
    default_locale: "en_US",
    exit_offers: {},
    haptic_feedback_enabled: false,
    id,
    play_store_product_change_mode: {},
    revision: 1,
    state_declarations: {},
    template_name: "components",
    zero_decimal_place_countries: {},
  };
}

const uiConfig = {
  app: { colors: {}, fonts: {} },
  custom_variables: {
    list: { default_value: "Your lists", type: "string" },
    surface: { default_value: "phone", type: "string" },
  },
  localizations: {},
  variable_config: { function_compatibility_map: {}, variable_compatibility_map: {} },
};

const packages = [
  { identifier: "$rc_monthly", platform_product_identifier: "monthly" },
  { identifier: "$rc_annual", platform_product_identifier: "yearly" },
];

function offerings() {
  return {
    current_offering_id: "default",
    custom_web_checkout_enabled: true,
    offerings: [
      {
        description: "The standard set of packages",
        identifier: "default",
        metadata: null,
        packages,
        paywall_components: paywall("pw_current", {
          en_US: "The current paywall",
          pt_BR: "O paywall atual",
        }),
      },
      {
        description: "A paywall that isn't current yet",
        identifier: "paywall_a_preview",
        metadata: null,
        packages,
        paywall_components: paywall("pw_preview", {
          en_US: "The preview paywall",
          pt_BR: "O paywall em teste",
        }),
      },
    ],
    placements: {
      fallback_offering_id: "default",
    },
    ui_config: uiConfig,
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

function products() {
  return {
    product_details: [product("monthly", monthlyPlan), product("yearly", yearlyPlan)],
  };
}

declare module "vitest/browser" {
  interface BrowserCommands {
    serveTestStore: () => Promise<void>;
  }
}

async function answer(route: Route) {
  const path = new URL(route.request().url()).pathname;
  if (path.endsWith("/offerings")) return route.fulfill({ json: offerings() });
  if (path.endsWith("/workflows")) {
    return route.fulfill({ json: { ui_config: uiConfig, workflows: [] } });
  }
  if (path.includes("/rcbilling/v1/subscribers/") && path.endsWith("/products")) {
    return route.fulfill({ json: products() });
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
    await page.unroute("**/__tastik_revenuecat/**");
    await page.route("**/__tastik_revenuecat/**", (route) => answer(route));
    await page.route("https://e.revenue.cat/**", (route) => route.fulfill({ json: {} }));
  },
};
