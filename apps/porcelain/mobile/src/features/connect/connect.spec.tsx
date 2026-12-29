import { createSampleClient } from "@porcelain/client/sample";
import { translator } from "@porcelain/i18n";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import HomeRoute from "../../app/index.tsx";
import { connection } from "../../kept.ts";
import { useTestScreen } from "../../testing/screen.tsx";

const { show } = useTestScreen();
const address = "http://teahouse.local:4900";

function startMachine(token: string) {
  const sample = createSampleClient(translator("en"), address);
  vi.stubGlobal("fetch", async (url: string, { headers }: RequestInit) =>
    url === `${address}/api/machine` &&
    new Headers(headers).get("authorization") === `Bearer ${token}`
      ? Response.json({ ...(await sample.machine()), id: crypto.randomUUID() })
      : Response.json({ error: "not_connected" }, { status: 401 }),
  );
}

test("a refused link says so, and the right one opens the reviews", async () => {
  startMachine("newest");
  show(<HomeRoute />);
  await page.getByRole("button", { name: "Use a link or token" }).click();
  const link = page.getByRole("textbox", { name: "Link or token" });
  const connect = page.getByRole("button", { name: "Connect", exact: true });
  await link.fill(`${address}/#token=old`);
  await connect.click();
  await expect
    .element(
      page.getByText("The machine didn't accept this token. Copy the newest one and try again."),
    )
    .toBeVisible();
  expect(connection.current()).toBeNull();
  await link.fill(`${address}/#token=newest`);
  await connect.click();
  await expect.element(page.getByText("Corner Teahouse")).toBeVisible();
  expect(connection.current()).toEqual({ address, token: "newest" });
});
