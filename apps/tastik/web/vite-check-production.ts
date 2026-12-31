import {
  valueIn,
  type BuildEnv,
  type BuildFor,
  type WebBuild,
} from "@quintal/integrations/build/check-web-production";

function purchasesProblem(env: BuildEnv, buildFor: BuildFor) {
  const key = valueIn(env, "VITE_REVENUECAT_KEY");
  if (!key) {
    return "Set VITE_REVENUECAT_KEY to build the web app for a server; the paywall sells through RevenueCat. Build with VITE_TASTIK_INTEGRATIONS=local only to verify it locally.";
  }
  if (buildFor !== "production") return;
  if (valueIn(env, "VITE_REVENUECAT_PREVIEW_OFFERING")) {
    return "Production builds show RevenueCat's current offering, so leave VITE_REVENUECAT_PREVIEW_OFFERING unset. Look at a new paywall in a development build, then make its offering current in RevenueCat.";
  }
  if (key.startsWith("test_")) {
    return "Production builds sell to real people, so VITE_REVENUECAT_KEY takes RevenueCat's Web Billing public key (rcb_), not a Test Store key (test_). Build with VITE_TASTIK_INTEGRATIONS=development to sell through the Test Store.";
  }
}

export const tastikBuild: WebBuild = {
  product: "Tastik",
  localModules: [
    new URL("./src/integrations/purchases/local.ts", import.meta.url).href,
    import.meta.resolve("@quintal/integrations/speech/local"),
  ],
  sampleData: [
    import.meta.resolve("@tastik/client/sandbox"),
    import.meta.resolve("@quintal/api/sandbox/client"),
  ],
  problem: purchasesProblem,
};
