import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { createLocalErrorReporting, errorDetail } from "../error-reporting/local.ts";
import { errorContextSchema } from "./error-reporting.ts";
import { UnexpectedErrorScreen } from "./unexpected-error.tsx";

const crash = new TypeError("format.formatToParts is not a function");
const detail = "TypeError: format.formatToParts is not a function";

describe("a screen that crashes", () => {
  const { render } = useScreenRoot();

  function show({ showsErrorDetail = false } = {}) {
    const errors = createLocalErrorReporting(errorContextSchema);
    const retries: string[] = [];
    render(
      <UnexpectedErrorScreen
        error={crash}
        retry={async () => void retries.push("retry")}
        reporting={errors.reporting}
        errorDetail={showsErrorDetail ? errorDetail : undefined}
        title="Something went wrong."
        retryLabel="Try again"
      />,
    );
    return { errors, retries };
  }

  test("a development or preview build names the error under the heading", async () => {
    show({ showsErrorDetail: true });
    await expect
      .element(page.getByRole("heading", { name: "Something went wrong." }))
      .toBeVisible();
    await expect.element(page.getByText(detail)).toBeVisible();
  });

  test("a release build shows only the heading and Try again, and reports the crash once", async () => {
    const { errors, retries } = show();
    await expect
      .element(page.getByRole("heading", { name: "Something went wrong." }))
      .toBeVisible();
    await expect.element(page.getByText(/formatToParts/)).not.toBeInTheDocument();
    await page.getByRole("button", { name: "Try again" }).click();
    expect(retries).toEqual(["retry"]);
    expect(errors.read()).toEqual([{ message: crash.message, where: "screen", fatal: false }]);
  });
});
