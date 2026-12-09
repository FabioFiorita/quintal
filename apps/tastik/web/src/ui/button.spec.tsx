import "../theme.css";
import { Button } from "@quintal/ui/web";
import { Confirm } from "./confirm.tsx";
import { PlusIcon } from "lucide-react";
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

  test("unlocks after a failure and shows the problem as before", async () => {
    const request = later();
    await act(async () => root.render(<RenameTag save={() => request.promise} />));
    await save().click();
    await expect.element(save()).toHaveAttribute("aria-disabled", "true");

    await act(async () => request.fail());
    await expect.element(page.getByRole("alert")).toHaveTextContent("Couldn't save. Try again.");
    await expect.element(save()).not.toHaveAttribute("aria-disabled");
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

  test("draws the same spinner while a press that returns a promise runs", async () => {
    const request = later();
    let presses = 0;
    await act(async () =>
      root.render(
        <Button
          onClick={() => {
            presses += 1;
            return request.promise;
          }}
        >
          Archive
        </Button>,
      ),
    );
    const archive = page.getByRole("button", { name: "Archive" });
    await archive.click();
    await expect.element(archive).toHaveAttribute("aria-busy", "true");
    expect(spinner(archive.element())).not.toBeNull();
    await archive.click({ force: true });
    expect(presses).toBe(1);

    await act(async () => request.done());
    await expect.element(archive).not.toHaveAttribute("aria-busy");
    expect(spinner(archive.element())).toBeNull();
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

  test.each(["default", "sm", "lg"] as const)(
    "hides an icon and label behind a spinner in the label's colour without moving, at size %s",
    async (buttonSize) => {
      const draw = (loading: boolean) =>
        root.render(
          <div className="flex">
            <Button size={buttonSize} variant="outline" loading={loading}>
              <PlusIcon aria-hidden />
              New list
            </Button>
          </div>,
        );
      await act(async () => draw(false));
      await document.fonts.ready;
      const button = page.getByRole("button", { name: "New list" }).element();
      const idle = size(button);
      const icon = button.querySelector("svg")?.getBoundingClientRect();

      await act(async () => draw(true));
      expect(size(button)).toEqual(idle);
      expect(button.querySelector("svg:not([data-slot])")?.getBoundingClientRect()).toEqual(icon);
      const turning = spinner(button);
      if (turning === null) throw new Error("No spinner");
      expect(getComputedStyle(turning).color).toBe(getComputedStyle(button).color);
      const turningBox = turning.getBoundingClientRect();
      const box = button.getBoundingClientRect();
      expect(turningBox.left + turningBox.width / 2).toBeCloseTo(box.left + box.width / 2, 0);
      expect(turningBox.top + turningBox.height / 2).toBeCloseTo(box.top + box.height / 2, 0);
      const label = button.querySelector("[data-slot=button-label]");
      if (label === null) throw new Error("No label");
      expect(getComputedStyle(label).color).toBe("rgba(0, 0, 0, 0)");
      const hiddenIcon = button.querySelector("svg:not([data-slot])");
      if (hiddenIcon === null) throw new Error("No icon");
      expect(getComputedStyle(hiddenIcon).opacity).toBe("0");
      await expect
        .element(page.getByRole("button", { name: "New list" }))
        .toHaveAttribute("aria-disabled", "true");
    },
  );
});
