import { Platform } from "@quintal/mobile-testing/react-native";
import { vi } from "vitest";
import { page, type Locator } from "vitest/browser";

export const pickerField = (name: string) => page.getByLabelText(name, { exact: true });

export const pickerSheet = () => page.getByRole("dialog");

export const systemDialog = () => page.getByRole("dialog", { name: /^Set (date|time)$/ });

async function pickInDialog(field: Locator, value: string) {
  await field.click();
  const dialog = systemDialog();
  await dialog.getByLabelText(/^(Date|Time)$/).fill(value);
  await dialog.getByRole("button", { name: "OK", exact: true }).click();
}

async function pickInSheet(field: Locator, value: string, done: string) {
  const name = (await vi.waitFor(() => field.element())).getAttribute("aria-label") ?? "";
  await field.click();
  await pickerSheet().getByLabelText(name, { exact: true }).fill(value);
  await pickerSheet().getByRole("button", { name: done, exact: true }).click();
}

export async function pick(field: Locator, value: string, { done = "Done" } = {}) {
  if (Platform.OS === "android") return pickInDialog(field, value);
  if ((await vi.waitFor(() => field.element())).tagName === "INPUT") return field.fill(value);
  return pickInSheet(field, value, done);
}
