import { falseClaimId } from "@porcelain/client/sample";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import ProofRoute from "../../app/topics/[topicId]/proof.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const { show } = useTestScreen();

test("a citation opens its lines with the note, as a diff and as the file", async () => {
  show(<ProofRoute />, { claim: falseClaimId });
  await expect.element(page.getByText("if (order.refundedAt) return { sent: 0 };")).toBeVisible();
  await page.getByRole("button", { name: "refund.test.ts:6–7" }).click();
  await expect
    .element(
      page.getByText("The test waits for the first refund to end before it starts the second."),
    )
    .toBeVisible();
  const cited = page.getByText('await refund("tea-204");');
  const added = page.getByText("+", { exact: true });
  await expect.element(cited.first()).toBeVisible();
  await expect.element(added.first()).toBeVisible();
  await page.getByRole("button", { name: "File" }).click();
  await expect.element(added).not.toBeInTheDocument();
  await expect.element(cited.first()).toBeVisible();
});
