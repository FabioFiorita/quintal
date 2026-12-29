import { choose } from "@quintal/mobile-testing/screen";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import HomeRoute from "../../app/index.tsx";
import SettingsRoute from "../../app/settings.tsx";
import { connection } from "../../kept.ts";
import { useTestScreen } from "../../testing/screen.tsx";

const { show } = useTestScreen();

test("speaks the language chosen, and forgets the machine after asking", async () => {
  await connection.save({ address: "http://teahouse.local:4900", token: "teahouse" });
  show(<SettingsRoute />);
  await expect.element(page.getByText("http://teahouse.local:4900")).toBeVisible();
  await choose("Language", "Português (Brasil)");
  await page.getByRole("button", { name: "Desconectar este aparelho" }).click();
  const asked = page.getByRole("alertdialog", { name: "Desconectar este aparelho?" });
  await asked.getByRole("button", { name: "Desconectar" }).click();
  await expect.poll(connection.current).toBeNull();
  show(<HomeRoute />);
  await expect.element(page.getByText("Conecte à sua máquina")).toBeVisible();
});
