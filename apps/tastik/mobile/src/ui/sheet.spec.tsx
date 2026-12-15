import { setLiquidGlassAvailable } from "@quintal/mobile-testing/expo-glass-effect";
import { Keyboard, setPlatform } from "@quintal/mobile-testing/react-native";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { HeaderHeightContext } from "expo-router/react-navigation";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { Sheet, TextField } from "./index.ts";

describe("a sheet with a text field", () => {
  const { render } = useScreenRoot();

  const showSheet = (onClose = () => {}) =>
    render(
      <HeaderHeightContext value={98}>
        <Sheet open title="New tag" closeLabel="Close" onClose={onClose}>
          <TextField label="Name" value="" onChange={() => {}} />
        </Sheet>
      </HeaderHeightContext>,
    );

  const avoiding = () => page.getByRole("dialog").getByTestId("keyboard-avoiding");
  const closeButtons = () => page.getByRole("dialog").getByRole("button", { name: "Close" });

  test("on the iPhone the sheet rises above the keyboard from the screen's bottom edge, whatever header sits behind it", async () => {
    setPlatform("ios", "18.6");
    showSheet();
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-avoiding", "true");
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-behavior", "padding");
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-offset", "0");
  });

  test("on Android the sheet also rises above the keyboard, measured from the bottom of a window that fills the screen", async () => {
    setPlatform("android");
    showSheet();
    await expect.element(page.getByRole("dialog")).toHaveAttribute("data-full-window", "true");
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-avoiding", "true");
    await expect.element(avoiding()).toHaveAttribute("data-keyboard-offset", "0");
  });

  test("the dimmed backdrop fills the space above the risen sheet and closes it", async () => {
    const onClose = vi.fn();
    showSheet(onClose);
    await avoiding().getByRole("button", { name: "Close" }).first().click();
    expect(onClose).toHaveBeenCalledOnce();
  });

  test("the × sits before the title, on the left like the app's other sheets, and closes the sheet", async () => {
    const onClose = vi.fn();
    showSheet(onClose);
    const title = page.getByRole("heading", { name: "New tag" });
    await expect.element(title).toBeVisible();
    expect(page.getByTestId("glass-view").elements()).toHaveLength(0);
    const close = closeButtons().last().element();
    expect(
      close.compareDocumentPosition(title.element()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await closeButtons().last().click();
    expect(onClose).toHaveBeenCalledOnce();
  });

  test("wraps the left × button in an interactive Liquid Glass circle when iOS Liquid Glass is available", async () => {
    const onClose = vi.fn();
    setLiquidGlassAvailable(true);
    try {
      showSheet(onClose);
      const glass = page.getByRole("dialog").getByTestId("glass-view");
      await expect.element(glass).toBeVisible();
      expect(glass.element().classList).toContain("rounded-full");
      await expect.element(glass).toHaveAttribute("data-glass-style", "regular");
      await expect.element(glass).toHaveAttribute("data-glass-interactive", "true");
      await glass.getByRole("button", { name: "Close" }).click();
      expect(onClose).toHaveBeenCalledOnce();
    } finally {
      setLiquidGlassAvailable(false);
    }
  });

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
