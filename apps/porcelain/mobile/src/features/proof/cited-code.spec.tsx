import { expect, test } from "vitest";
import { page } from "vitest/browser";
import ProofRoute from "../../app/topics/[topicId]/proof.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const { show } = useTestScreen();

test("a citation opens its lines with the note, as a diff and as the file", async () => {
  await show(<ProofRoute />, ({ topics }) => ({ topicId: topics.seat, claim: "seat-2" }));
  await expect.element(page.getByText("The key is the order, not the attempt.")).toBeVisible();
  await page.getByRole("button", { name: /^checkout\.test\.ts/ }).click();
  await expect.element(page.getByText("The test ends with a single charge.")).toBeVisible();
  const cited = page.getByText(/a second attempt never charges twice/);
  const added = page.getByText("+", { exact: true });
  await expect.element(cited.first()).toBeVisible();
  await expect.element(added.first()).toBeVisible();
  await page.getByRole("button", { name: "File" }).click();
  await expect.element(added).not.toBeInTheDocument();
  await expect.element(cited.first()).toBeVisible();
});
