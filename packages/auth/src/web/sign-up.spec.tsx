import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useAccountPagesTest } from "./testing/screen.tsx";

describe("creating an account in the first run on the web", () => {
  const { show } = useAccountPagesTest();
  const form = () => page.getByRole("form");
  const email = () => page.getByRole("textbox", { name: "Email" });
  const password = () => page.getByLabelText("Password");
  const create = () => page.getByRole("button", { name: "Create account" });

  test("creates the account, reports it once, and emails a link to confirm the address", async () => {
    const { account, client, places } = await show("accountStep");
    await expect.element(form()).toHaveAccessibleName("Create your account");
    await expect.element(page.getByText("At least 8 characters.")).toBeVisible();
    await email().fill("  ana@example.com ");
    await password().fill("correct horse battery");
    await create().click();
    await expect.poll(() => places).toEqual(["signedIn"]);
    expect((await client.session())?.account).toMatchObject({
      email: "ana@example.com",
      emailVerified: false,
    });
    expect(await account.lastEmail("ana@example.com", "verify_email")).not.toBeNull();
  });

  test("marks the email when it already has an account", async () => {
    const { places } = await show("accountStep");
    await email().fill("you@example.com");
    await password().fill("correct horse battery");
    await create().click();
    const problem = page.getByRole("alert");
    await expect
      .element(problem)
      .toHaveTextContent("There's already an account with that email. Sign in instead.");
    await expect.element(email()).toHaveAttribute("aria-invalid", "true");
    expect(
      problem.element().compareDocumentPosition(password().element()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await email().fill("ana@example.com");
    await expect.element(problem).not.toBeInTheDocument();
    expect(places).toEqual([]);
  });
});
