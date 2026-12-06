import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { UnexpectedErrorScreen } from "./screen.tsx";

const wording = {
  en: { heading: "Something went wrong.", retry: "Try again" },
  "pt-BR": { heading: "Algo deu errado.", retry: "Tentar de novo" },
} as const;

const crash = new TypeError("format.formatToParts is not a function");
const detail = "TypeError: format.formatToParts is not a function";

describe("a screen that crashes", () => {
  const { show } = useTestScreen();

  test.each(["en", "pt-BR"] as const)(
    "a development or preview build names the error under the heading in %s",
    async (locale) => {
      const words = wording[locale];
      await show(<UnexpectedErrorScreen error={crash} retry={async () => {}} />, {
        locale,
        showsErrorDetail: true,
      });
      await expect.element(page.getByRole("heading", { name: words.heading })).toBeVisible();
      await expect.element(page.getByText(detail)).toBeVisible();
      await expect.element(page.getByRole("button", { name: words.retry })).toBeVisible();
    },
  );

  test("a release build shows only the heading and Try again", async () => {
    await show(<UnexpectedErrorScreen error={crash} retry={async () => {}} />);
    await expect
      .element(page.getByRole("heading", { name: "Something went wrong." }))
      .toBeVisible();
    await expect.element(page.getByRole("button", { name: "Try again" })).toBeVisible();
    await expect.element(page.getByText(/formatToParts/)).not.toBeInTheDocument();
  });
});
