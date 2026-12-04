import { page, type Locator } from "vitest/browser";

export const pickerField = (name: string) => page.getByRole("button", { name, exact: true });

export async function pick(field: Locator, value: string) {
  await field.click();
  const dialog = page.getByRole("dialog", { name: /^Set (date|time)$/ });
  await dialog.getByLabelText(/^(Date|Time)$/).fill(value);
  await dialog.getByRole("button", { name: "OK", exact: true }).click();
}
