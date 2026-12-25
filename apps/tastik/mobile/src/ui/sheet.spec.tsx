import { Keyboard } from "@quintal/mobile-testing/react-native";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { Sheet, TextField } from "./index.ts";

describe("a sheet with a text field", () => {
  const { render } = useScreenRoot();

  test("puts away a keyboard left open behind it when it opens, and leaves it alone while closed", async () => {
    const dismiss = vi.spyOn(Keyboard, "dismiss");
    const screen = (open: boolean) => (
      <>
        <TextField label="Tag" value="" onChange={() => {}} />
        <Sheet open={open} title="New tag" closeLabel="Close" onClose={() => {}}>
          <TextField label="Name" value="" onChange={() => {}} />
        </Sheet>
      </>
    );
    render(screen(false));
    await expect.element(page.getByLabelText("Tag")).toBeVisible();
    expect(dismiss).not.toHaveBeenCalled();
    render(screen(true));
    await expect.element(page.getByRole("heading", { name: "New tag" })).toBeVisible();
    await expect.poll(() => dismiss.mock.calls.length).toBe(1);
    dismiss.mockRestore();
  });
});
