import type { SocialSignInLink } from "@quintal/auth/contracts";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

describe("ways to sign in", () => {
  const { state, open } = useTestApp(320);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const security = "/account?section=security";

  test("opens Google to add it, and comes back to this page", async () => {
    const asked: SocialSignInLink[] = [];
    await open(security, {
      before: (client) => {
        const link = client.addSignInMethodLink.bind(client);
        client.addSignInMethodLink = async (input) => {
          asked.push(input);
          return link(input);
        };
      },
    });
    await expect
      .element(page.getByRole("tab", { name: "Security" }))
      .toHaveAttribute("aria-selected", "true");
    const ways = page.getByRole("region", { name: "Ways to sign in" });
    await expect.element(ways.getByText("Password")).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(320);
    await button("Connect Google").click();
    await expect.poll(() => state.left).toHaveLength(1);
    expect(state.left[0]).toContain("accounts.google.com");
    expect(asked).toEqual([
      {
        provider: "google",
        returnTo: `${import.meta.env.BASE_URL}account?section=security`,
        returnOnFailure: `${import.meta.env.BASE_URL}account?section=security&adding=google`,
      },
    ]);
  });

  test("the Mac app shows the ways the account has and offers only a password", async () => {
    const signInInBrowser = {
      start: () => new Promise<never>(() => undefined),
      cancel: () => undefined,
    };
    await open(security, {
      signInInBrowser,
      before: (client) => {
        client.signInMethods = async () => ["google"];
      },
    });
    const ways = page.getByRole("region", { name: "Ways to sign in" });
    await expect.element(ways.getByText("Google")).toBeVisible();
    await expect.element(ways.getByRole("button", { name: "Create a password" })).toBeVisible();
    expect(ways.getByText("Apple").elements()).toHaveLength(0);
  });
});
