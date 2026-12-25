import { localPassword } from "@quintal/auth/client/local";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import SignInRoute from "../../app/sign-in.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const { show } = useTestScreen();

test("records the sign-in", async () => {
  const { analytics } = await show(<SignInRoute />, { before: (client) => client.signOut() });
  await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
  await page.getByLabelText("Password").fill(localPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect.poll(() => analytics.read().map(({ event }) => event)).toEqual(["signed_in"]);
});
