import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import type { Subscription, SubscriptionManagement } from "../contracts/schemas.ts";
import { manageSubscription, SubscriptionSection } from "./index.ts";
import { exampleWords } from "./testing/wording.ts";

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

test("without a subscription, offers Subscribe", async () => {
  const { onSubscribe } = show({ active: false, expiresAt: null });
  const row = page.getByRole("button", { name: "Subscribe", exact: true });
  await expect.element(row.getByText("You don't have a subscription.")).toBeVisible();
  await row.click();
  expect(onSubscribe).toHaveBeenCalledOnce();
});
