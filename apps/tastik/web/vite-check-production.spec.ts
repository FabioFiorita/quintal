import { webBuildProblem } from "@quintal/integrations/build/check-web-production";
import { describe, expect, it } from "vitest";
import { tastikBuild } from "./vite-check-production.ts";

const production = { VITE_POSTHOG_KEY: "phc_real", VITE_REVENUECAT_KEY: "rcb_key" };
const preview = {
  VITE_TASTIK_INTEGRATIONS: "preview",
  VITE_REVENUECAT_KEY: "test_key",
};
const problem = (env: Record<string, string>) => webBuildProblem(tastikBuild, env);

describe("the release build check", () => {
  it("refuses a build for a server without a RevenueCat key", () => {
    expect(problem({ ...production, VITE_REVENUECAT_KEY: " " })).toContain(
      "Set VITE_REVENUECAT_KEY",
    );
    expect(problem({ ...preview, VITE_REVENUECAT_KEY: "" })).toContain("Set VITE_REVENUECAT_KEY");
    expect(problem(production)).toBeUndefined();
    expect(problem({ VITE_TASTIK_INTEGRATIONS: "local" })).toBeUndefined();
  });

  it("refuses a production build that sells through RevenueCat's Test Store", () => {
    expect(problem({ ...production, VITE_REVENUECAT_KEY: " test_key" })).toContain(
      "not a Test Store key (test_)",
    );
    expect(problem(preview)).toBeUndefined();
  });

  it("refuses a production build that shows a RevenueCat offering that isn't current", () => {
    const offering = { VITE_REVENUECAT_PREVIEW_OFFERING: "paywall_a_preview" };
    expect(problem({ ...production, ...offering })).toContain(
      "Production builds show RevenueCat's current offering",
    );
    expect(problem({ ...production, VITE_REVENUECAT_PREVIEW_OFFERING: " " })).toBeUndefined();
    expect(problem({ ...preview, ...offering })).toBeUndefined();
  });
});
