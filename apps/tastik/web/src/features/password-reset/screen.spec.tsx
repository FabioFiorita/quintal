import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

describe("resetting the password", () => {
  const { state, open } = useTestApp(320);
  const heading = () => page.getByRole("heading", { level: 1 });
  const newPassword = () => page.getByLabelText("New password");
  const save = () => page.getByRole("button", { name: "Save", exact: true });

  test("the emailed link's token reaches the page, which saves a new password that signs in", async () => {
    const client = await open("/sign-in", {
      signedOut: true,
      before: (client) => client.requestPasswordReset({ email: "you@example.com" }),
    });
    await expect.element(heading()).toHaveTextContent("Sign in");
    const link = (await client.lastEmail("you@example.com", "reset_password"))?.link ?? "";
    const token = new URL(link).pathname.split("/").at(-1);

    await state.router.router.navigate({ to: "/reset-password", search: { token } });
    await expect.element(heading()).toHaveTextContent("Set a new password");
    await newPassword().fill("a brand new password");
    await save().click();
    await page.getByRole("link", { name: "Sign in" }).click();
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByLabelText("Password").fill("a brand new password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect.element(heading()).toHaveTextContent("Your lists");
  });
});
