import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { Linking } from "react-native";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import type { Subscription, SubscriptionManagement } from "../contracts/schemas.ts";
import { manageSubscription, SubscriptionSection } from "./index.ts";
import { exampleWords } from "./testing/wording.ts";

const appStore = "https://apps.apple.com/account/subscriptions";
const trialing: SubscriptionManagement = {
  store: "app_store",
  renews: true,
  url: appStore,
  plan: "yearly",
  trial: true,
};

const { render } = useScreenRoot();

function show(subscription: Subscription | undefined, management?: SubscriptionManagement) {
  const onSubscribe = vi.fn();
  render(
    <SubscriptionSection
      subscription={manageSubscription({
        subscription,
        management,
        translate: exampleWords,
        subscribe: "Subscribe",
        none: "You don't have a subscription.",
        writeDate: (instant) => instant.slice(0, 10),
      })}
      onSubscribe={onSubscribe}
    />,
  );
  return { onSubscribe };
}

test("SET-1: in the free week, shows the yearly plan, the day the week ends, and Manage subscription", async () => {
  const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  show({ active: true, expiresAt: "2027-01-04T15:00:00.000Z" }, trialing);
  await expect.element(page.getByText("Yearly plan")).toBeVisible();
  await expect.element(page.getByText("Your free week ends on 2027-01-04.")).toBeVisible();
  await page.getByRole("button", { name: "Manage subscription" }).click();
  expect(openURL).toHaveBeenCalledWith(appStore);
  openURL.mockRestore();
});

test("without a subscription, offers Subscribe", async () => {
  const { onSubscribe } = show({ active: false, expiresAt: null });
  const row = page.getByRole("button", { name: "Subscribe", exact: true });
  await expect.element(row.getByText("You don't have a subscription.")).toBeVisible();
  await row.click();
  expect(onSubscribe).toHaveBeenCalledOnce();
});

test("a purchase with no end date says so, with nothing to manage", async () => {
  show({ active: true, expiresAt: null });
  await expect.element(page.getByText("No end date.")).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Manage subscription" }))
    .not.toBeInTheDocument();
});

test("shows nothing until the subscription is known", async () => {
  show(undefined);
  await expect.element(page.getByText("Subscription")).not.toBeInTheDocument();
});
