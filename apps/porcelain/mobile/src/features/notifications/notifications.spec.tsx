import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import NotificationsRoute from "../../app/account/notifications.tsx";
import AskRoute from "../../app/projects/[projectId]/ask.tsx";
import { client, phone, useTestScreen } from "../../testing/screen.tsx";
import { Notifications } from "./notifications.tsx";

const { show, draw } = useTestScreen();

test("asking for a review turns notifications on, and pressing one opens its review", async () => {
  const register = vi.spyOn(client, "registerPhone");
  const { topics } = await show(
    <>
      <Notifications />
      <AskRoute />
    </>,
    ({ asks }) => ({ projectId: asks.split("/")[2] ?? "" }),
  );
  await page.getByRole("button", { name: "Write the message" }).click();
  await expect
    .poll(() => register.mock.settledResults)
    .toEqual([{ type: "fulfilled", value: undefined }]);
  expect(register).toHaveBeenCalledWith({
    pushToken: "ExponentPushToken[local-phone]",
    language: "en",
  });

  await phone.tap({ kind: "answered", topicId: topics.seat });
  await expect
    .poll(() => routerNavigations().at(-1))
    .toEqual({ pathname: "/topics/[topicId]", params: { topicId: topics.seat } });

  draw(<NotificationsRoute />);
  await expect.element(page.getByText("On", { exact: true })).toBeVisible();
});
