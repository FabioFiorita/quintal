import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

const words = {
  menu: "Your account: you@example.com",
  account: "Account",
  signOut: "Sign out",
  paywall: "Subscribe to keep your lists",
  welcome: "Every list in one place",
} as const;

describe("the account menu in the page header", () => {
  const { open } = useTestApp(1280);
  const heading = () => page.getByRole("heading", { level: 1 });

  test("shows the account as one avatar button that opens Account and signs out to the welcome", async () => {
    await open("/", { subscribed: false, locale: "en" });
    await expect.element(heading()).toHaveTextContent(words.paywall);
    const header = page.getByRole("banner");
    await expect
      .element(header.getByRole("button", { name: words.signOut, exact: true }))
      .not.toBeInTheDocument();
    await expect
      .element(header.getByRole("link", { name: words.account, exact: true }))
      .not.toBeInTheDocument();

    await header.getByRole("button", { name: words.menu }).click();
    await page.getByRole("menuitem", { name: words.account }).click();
    await expect.element(heading()).toHaveTextContent(words.account);

    const client = await open("/", { subscribed: false, locale: "en" });
    await page.getByRole("banner").getByRole("button", { name: words.menu }).click();
    await page.getByRole("menuitem", { name: words.signOut }).click();
    await expect.element(heading()).toHaveTextContent(words.welcome);
    expect(await client.session()).toBeNull();
  });
});
