import { fileURLToPath } from "node:url";
import type { SiteApp } from "../../../tooling/verify/site.ts";

const site = new URL("../../../apps/tastik/site/", import.meta.url);

export const tastik: SiteApp = {
  directory: fileURLToPath(site),
  features: new URL("features.ts", site),
  buildEnv: { PUBLIC_TASTIK_INTEGRATIONS: "local" },
  commands: (browser, readRun) => {
    const command = browser.command.bind(browser, readRun);
    return {
      drag: {
        usage: "drag <card> <column>",
        run: async (args: string[], id: string) => {
          const [card, column] = args;
          if (args.length !== 2 || card === undefined || column === undefined)
            throw new Error("Use drag <card> <column>.");
          const dragged = await browser.drag(
            readRun,
            id,
            `(() => {
              const card = Array.from(document.querySelectorAll('[data-slot="board-card"]'))
                .find((element) => element.textContent === ${JSON.stringify(card)});
              const column = document.querySelector('[data-slot="board-column"][data-column=${JSON.stringify(column)}]');
              if (!card || !column) return JSON.stringify(null);
              card.scrollIntoView({ block: "center" });
              const from = card.getBoundingClientRect();
              const to = column.getBoundingClientRect();
              return JSON.stringify({ x: from.x + from.width / 2, y: from.y + from.height / 2,
                tx: to.x + to.width / 2, ty: to.y + to.height - 12 });
            })()`,
          );
          if (!dragged) throw new Error(`No card ${card} or column ${column} on the page.`);
          return `Dragged ${card} to ${column}.`;
        },
      },
      card: command("card <name>", 1, ([name]) => [
        "eval",
        `(() => {
          const card = Array.from(document.querySelectorAll('[data-slot="board-card"]'))
            .find((element) => element.textContent === ${JSON.stringify(name)});
          card?.focus();
          return document.activeElement?.textContent ?? null;
        })()`,
      ]),
      integrations: command("integrations", 0, () => [
        "eval",
        `({ analytics: window.__tastik?.analytics() ?? null, errors: window.__tastik?.errors() ?? null })`,
      ]),
      board: command("board", 0, () => [
        "eval",
        `Object.fromEntries(Array.from(document.querySelectorAll('[data-slot="board-column"]'),
          (column) => [column.dataset.column, Array.from(column.querySelectorAll('[data-slot="board-card"]'),
            (card) => card.textContent)]))`,
      ]),
    };
  },
};
