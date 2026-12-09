import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { useState } from "react";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { ActionScreen, Button, IconButton, MainAction, Text } from "./index.ts";

function later() {
  const settle = { done: () => undefined as void, fail: () => undefined as void };
  const promise = new Promise<void>((resolve, reject) => {
    settle.done = resolve;
    settle.fail = () => reject(new Error("offline"));
  });
  return { promise, ...settle };
}

function EditDose({ save }: { save: () => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string>();
  async function press() {
    setSaving(true);
    setProblem(undefined);
    await save().catch(() => setProblem("Couldn't save. Try again."));
    setSaving(false);
  }
  return (
    <ActionScreen>
      <Text>Ibuprofen</Text>
      {problem ? <Text variant="error">{problem}</Text> : null}
      <Button kind="danger" label="Delete" disabled={saving} onPress={() => undefined} />
      <MainAction label="Save" loading={saving} onPress={() => void press()} />
    </ActionScreen>
  );
}

const save = () => page.getByRole("button", { name: "Save" });
const remove = () => page.getByRole("button", { name: "Delete" });

describe("a button whose press takes time", () => {
  const { render } = useScreenRoot();

  test("stays locked with a spinner in place of its label from the tap until the result, keeping its name", async () => {
    const request = later();
    render(<EditDose save={() => request.promise} />);
    await save().click();

    await expect.element(save()).toBeDisabled();
    await expect.element(save()).toHaveAttribute("aria-busy", "true");
    await expect.element(save().getByRole("progressbar")).toBeInTheDocument();
    await expect.element(remove()).toBeDisabled();
    expect(remove().getByRole("progressbar").elements()).toHaveLength(0);

    request.done();
    await expect.element(save()).toBeEnabled();
    expect(save().getByRole("progressbar").elements()).toHaveLength(0);
    await expect.element(save()).not.toHaveAttribute("aria-busy", "true");
    await expect.element(remove()).toBeEnabled();
  });

  test("unlocks after a failure and shows the problem as before", async () => {
    const request = later();
    render(<EditDose save={() => request.promise} />);
    await save().click();
    await expect.element(save()).toBeDisabled();

    request.fail();
    await expect.element(page.getByText("Couldn't save. Try again.")).toBeVisible();
    await expect.element(save()).toBeEnabled();
    expect(save().getByRole("progressbar").elements()).toHaveLength(0);
  });

  test("draws the spinner in the colour of each kind's label", async () => {
    render(
      <>
        <Button label="Continue" loading onPress={() => undefined} />
        <Button kind="secondary" label="Skip" loading onPress={() => undefined} />
        <Button kind="danger" label="Delete" loading onPress={() => undefined} />
        <IconButton icon="submit" label="Add" kind="primary" loading onPress={() => undefined} />
        <IconButton icon="mic" label="Speak" loading onPress={() => undefined} />
      </>,
    );
    await expect
      .element(page.getByRole("button", { name: "Speak" }).getByRole("progressbar"))
      .toBeInTheDocument();
    const spinner = (name: string) =>
      page.getByRole("button", { name }).getByRole("progressbar").element();
    expect(spinner("Continue").getAttribute("data-color")).toBe("accent-primary-foreground");
    expect(spinner("Skip").getAttribute("data-color")).toBe("accent-foreground");
    expect(spinner("Delete").getAttribute("data-color")).toBe("accent-destructive");
    expect(spinner("Add").getAttribute("data-color")).toBe("accent-primary-foreground");
    expect(spinner("Speak").getAttribute("data-color")).toBe("accent-foreground");
    await expect.element(page.getByRole("button", { name: "Add" })).toBeDisabled();
  });
});
