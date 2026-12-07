import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DevSettings } from "react-native";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { importOnDevice } from "../client/device.ts";
import { createDevelopmentOldAppData, noOldApp } from "../device/local.ts";
import { createImportDevTools } from "./dev-tools.tsx";

afterEach(() => {
  vi.restoreAllMocks();
  forgetRouterNavigations();
});

function memory() {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  };
}

describe("the Developer section's old-app rows", () => {
  const { render } = useScreenRoot();

  function show() {
    const storage = memory();
    const device = importOnDevice(storage, "notes");
    const oldAppData = createDevelopmentOldAppData({
      phone: { read: async () => ({}), settings: async () => null },
      fixtures: { packed: noOldApp },
      storage,
      key: "notes.development.old-app",
    });
    const failNextImport = vi.fn();
    const tools = createImportDevTools({
      oldAppData,
      labels: { packed: "Packed phone" },
      failNextImport,
      device,
      useAccountId: () => "ana",
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <tools.Section />
      </QueryClientProvider>,
    );
    return { storage, device, failNextImport };
  }

  test("picking a fixture keeps it, forgets this phone's answer and restarts the app", async () => {
    const reload = vi.spyOn(DevSettings, "reload");
    const { storage, device } = show();
    await device.remember("ana", "seen");
    await page.getByRole("button", { name: "Packed phone", exact: true }).click();
    await expect.poll(() => reload.mock.calls.length).toBe(1);
    expect(storage.values.get("notes.development.old-app")).toBe("packed");
    expect(await device.answer("ana")).toBeNull();
  });

  test("Forget this phone's answer opens the import again without a restart", async () => {
    const reload = vi.spyOn(DevSettings, "reload");
    const { device } = show();
    await device.remember("ana", "not-now");
    await page.getByRole("button", { name: "Forget this phone's answer" }).click();
    await expect.poll(() => device.answer("ana")).toBeNull();
    await expect.poll(routerNavigations).toEqual(["/import"]);
    expect(reload).not.toHaveBeenCalled();
  });

  test("Fail the next import arms the local client", async () => {
    const { failNextImport } = show();
    await page.getByRole("button", { name: "Fail the next import" }).click();
    expect(failNextImport).toHaveBeenCalledOnce();
  });
});
