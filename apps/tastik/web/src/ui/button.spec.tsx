import "../theme.css";
import { Button } from "@quintal/ui/web";
import { Confirm } from "./confirm.tsx";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

function later() {
  const settle = { done: () => undefined as void, fail: () => undefined as void };
  const promise = new Promise<void>((resolve, reject) => {
    settle.done = resolve;
    settle.fail = () => reject(new Error("offline"));
  });
  return { promise, ...settle };
}

function RenameTag({ save }: { save: () => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string>();
  async function press() {
    setSaving(true);
    setProblem(undefined);
    await save().catch(() => setProblem("Couldn't save. Try again."));
    setSaving(false);
  }
  return (
    <div className="flex gap-2">
      {problem ? <p role="alert">{problem}</p> : null}
      <Button variant="destructive" disabled={saving}>
        Delete
      </Button>
      <Button loading={saving} onClick={() => void press()}>
        Save
      </Button>
    </div>
  );
}

const save = () => page.getByRole("button", { name: "Save" });
const remove = () => page.getByRole("button", { name: "Delete" });
const spinner = (button: Element) => {
  const turning = button.querySelector("[data-slot=button-spinner]");
  return turning && getComputedStyle(turning).display !== "none" ? turning : null;
};
const size = (button: Element) => {
  const { width, height } = button.getBoundingClientRect();
  return { width, height };
};

describe("a web button whose press takes time", () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  test("stays locked with a spinner in place of its label from the click until the result, at the same size", async () => {
    const request = later();
    await act(async () => root.render(<RenameTag save={() => request.promise} />));
    await document.fonts.ready;
    const before = size(save().element());
    await save().click();

    await expect.element(save()).toHaveAttribute("aria-disabled", "true");
    await expect.element(save()).toHaveAttribute("aria-busy", "true");
    await expect.element(save()).toHaveFocus();
    expect(spinner(save().element())).not.toBeNull();
    expect(size(save().element())).toEqual(before);
    await expect.element(remove()).toBeDisabled();
    expect(spinner(remove().element())).toBeNull();

    await act(async () => request.done());
    await expect.element(save()).not.toHaveAttribute("aria-disabled");
    expect(spinner(save().element())).toBeNull();
    await expect.element(save()).not.toHaveAttribute("aria-busy");
    await expect.element(remove()).toBeEnabled();
  });

  test("pressing Enter in a field doesn't send the form again while its button is loading", async () => {
    let sent = 0;
    await act(async () =>
      root.render(
        <form
          onSubmit={(event) => {
            event.preventDefault();
            sent += 1;
          }}
        >
          <input aria-label="Name" />
          <Button type="submit" loading>
            Save
          </Button>
        </form>,
      ),
    );
    await page.getByRole("textbox", { name: "Name" }).click();
    await userEvent.keyboard("{Enter}");
    await save().click({ force: true });
    expect(sent).toBe(0);
  });

  test("a confirm dialog's action spins until it finishes, then the dialog closes", async () => {
    const request = later();
    await act(async () =>
      root.render(
        <Confirm
          trigger="Remove Ana"
          title="Remove Ana?"
          description="She won't see this list anymore."
          confirm="Remove"
          cancel="Cancel"
          onConfirm={() => request.promise}
        />,
      ),
    );
    await page.getByRole("button", { name: "Remove Ana" }).click();
    const remove = page.getByRole("alertdialog").getByRole("button", { name: "Remove" });
    await remove.click();
    await expect.element(remove).toHaveAttribute("aria-busy", "true");
    expect(spinner(remove.element())).not.toBeNull();
    const cancel = page.getByRole("button", { name: "Cancel" });
    await expect.element(cancel).toHaveAttribute("aria-disabled", "true");
    await expect.poll(() => getComputedStyle(cancel.element()).opacity).toBe("0.5");
    expect(getComputedStyle(remove.element()).opacity).toBe("1");

    await act(async () => request.done());
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
  });
});
