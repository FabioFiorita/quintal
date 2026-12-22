import { setPlatform } from "@quintal/mobile-testing/react-native";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { HeaderActions, LanguageProvider } from "./index.ts";

describe("a menu in the header", () => {
  const { render } = useScreenRoot();
  afterEach(() => setPlatform("ios"));

  test.each(["ios", "android"] as const)(
    "on %s, it lists its options, runs the one chosen and closes",
    async (platform) => {
      setPlatform(platform);
      const remove = vi.fn();
      render(
        <LanguageProvider locale="en">
          <HeaderActions
            actions={[
              {
                icon: "more",
                label: "More actions",
                menu: [
                  { key: "none", title: "Nothing here", options: [] },
                  { key: "delete", options: [{ label: "Delete", danger: true, onPress: remove }] },
                ],
              },
            ]}
          />
        </LanguageProvider>,
      );
      const option = page.getByRole("button", { name: "Delete" });
      expect(option.query()).toBeNull();
      await page.getByRole("button", { name: "More actions" }).click();
      expect(page.getByText("Nothing here").query()).toBeNull();
      await option.click();
      expect(remove).toHaveBeenCalledOnce();
      await expect.element(option).not.toBeInTheDocument();
    },
  );
});
