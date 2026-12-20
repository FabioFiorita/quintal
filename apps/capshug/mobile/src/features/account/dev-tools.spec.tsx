import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import AccountRoute from "../../app/account/index.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

describe("the Developer section in a development build", () => {
  const { show } = useTestScreen();

  test("without devTools, as in preview and release builds, Account has no Developer section", async () => {
    await show(<AccountRoute />);
    await expect.element(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "Developer" })).not.toBeInTheDocument();
    await expect
      .element(page.getByRole("button", { name: "Reset onboarding" }))
      .not.toBeInTheDocument();
  });
});
