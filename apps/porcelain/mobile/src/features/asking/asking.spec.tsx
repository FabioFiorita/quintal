import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import NotificationsRoute from "../../app/account/notifications.tsx";
import AskRoute from "../../app/projects/[projectId]/ask.tsx";
import ReviewRoute from "../../app/topics/[topicId]/index.tsx";
import { client, phone, useTestScreen } from "../../testing/screen.tsx";
import { Notifications } from "../notifications/notifications.tsx";

const { show, open, draw } = useTestScreen();

test("a change without a review is asked for, and the phone is told about its new review", async () => {
  const register = vi.spyOn(client, "registerPhone");
  const { topics } = await show(
    <>
      <Notifications />
      <AskRoute />
    </>,
    ({ asks }) => ({ projectId: asks.split("/")[2] ?? "" }),
  );
  await expect.element(page.getByText("Give every ticket desk its own route")).toBeVisible();
  await page.getByRole("button", { name: "Write the message" }).click();
  await expect
    .poll(routerNavigations, { timeout: 10_000 })
    .toMatchObject([{ pathname: "/topics/[topicId]" }]);
  await expect
    .poll(() => register.mock.settledResults)
    .toEqual([{ type: "fulfilled", value: undefined }]);
  expect(register).toHaveBeenCalledWith({
    pushToken: "ExponentPushToken[local-phone]",
    language: "en",
  });
  open(
    <>
      <Notifications />
      <ReviewRoute />
    </>,
  );
  await expect.element(page.getByText(/^Copy this message into the chat/)).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Copy", exact: true })).toBeVisible();

  await phone.tap({ kind: "answered", topicId: topics.seat });
  await expect
    .poll(() => routerNavigations().at(-1))
    .toEqual({ pathname: "/topics/[topicId]", params: { topicId: topics.seat } });

  draw(<NotificationsRoute />);
  await expect.element(page.getByText("On", { exact: true })).toBeVisible();
});

test("a project's account is chosen by its email", async () => {
  const change = vi.spyOn(client, "changeProject");
  await show(<AskRoute />, ({ asks }) => ({ projectId: asks.split("/")[2] ?? "" }));
  await expect.element(page.getByText(/^Claude Code answers with its usual account/)).toBeVisible();
  await page.getByRole("button", { name: "Codex: ana@harbor-tickets.example" }).click();
  await expect
    .element(page.getByText(/^Porcelain reads this project.s code only with this account/))
    .toBeVisible();
  await expect.poll(() => change.mock.settledResults).toMatchObject([{ type: "fulfilled" }]);
});
