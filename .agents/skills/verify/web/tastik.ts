import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { WebApp } from "../../../../tooling/verify/web.ts";

const web = new URL("../../../../apps/tastik/web/", import.meta.url);
const sandboxKeyPrefixes = ["test_", "rcb_sb_"];

function refuseLiveRevenueCatKey(key: string | undefined) {
  const trimmed = key?.trim() ?? "";
  if (trimmed === "" || sandboxKeyPrefixes.some((prefix) => trimmed.startsWith(prefix))) return;
  throw new Error(
    "Verify runs refuse this VITE_REVENUECAT_KEY. They take only the Test Store key (test_) or a Web Billing sandbox key (rcb_sb_), because a production key (rcb_, appl_, goog_) adds real customers to RevenueCat and its checkout charges real money. Unset VITE_REVENUECAT_KEY to use the Test Store.",
  );
}

export const tastik: WebApp = {
  directory: fileURLToPath(web),
  home: "/app/",
  features: new URL("features.ts", web),
  env: (run) => {
    refuseLiveRevenueCatKey(process.env["VITE_REVENUECAT_KEY"]);
    return {
      TASTIK_WEB_CACHE_DIR: join(run.directory, "vite-cache"),
      VITE_POSTHOG_KEY: "",
    };
  },
  sampleServer: true,
  commands: (browser, readRun) => {
    const command = browser.commandFor(readRun);
    return {
      integrations: command("integrations", 0, () => [
        "eval",
        `({ analytics: window.__tastik?.analytics() ?? null, errors: window.__tastik?.errors() ?? null })`,
      ]),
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
                .find((element) => element.querySelector("span")?.textContent === ${JSON.stringify(card)});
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
      "drag-row": {
        usage: "drag-row <item> <onto>",
        run: async (args: string[], id: string) => {
          const [item, onto] = args;
          if (args.length !== 2 || item === undefined || onto === undefined)
            throw new Error("Use drag-row <item> <onto>.");
          const dragged = await browser.drag(
            readRun,
            id,
            `(() => {
              const row = (name) => Array.from(document.querySelectorAll('[data-slot="reorder-list-item"]'))
                .find((element) => element.querySelector("button > span")?.textContent === name);
              const from = row(${JSON.stringify(item)})?.querySelector('[data-slot="reorder-list-handle"]');
              const to = row(${JSON.stringify(onto)});
              if (!from || !to) return JSON.stringify(null);
              from.scrollIntoView({ block: "center" });
              const start = from.getBoundingClientRect();
              const end = to.getBoundingClientRect();
              return JSON.stringify({ x: start.x + start.width / 2, y: start.y + start.height / 2,
                tx: end.x + end.width / 2, ty: end.y + end.height / 4 });
            })()`,
          );
          if (!dragged) throw new Error(`No reorderable row ${item} or ${onto} on the page.`);
          return `Dragged ${item} onto ${onto}.`;
        },
      },
      card: command("card <name>", 1, ([name]) => [
        "eval",
        `(() => {
          const card = Array.from(document.querySelectorAll('[data-slot="board-card"]'))
            .find((element) => element.querySelector("span")?.textContent === ${JSON.stringify(name)});
          card?.focus();
          return document.activeElement?.querySelector("span")?.textContent ?? null;
        })()`,
      ]),
      board: command("board", 0, () => [
        "eval",
        `Object.fromEntries(Array.from(document.querySelectorAll('[data-slot="board-column"]'),
          (column) => [column.dataset.column, Array.from(column.querySelectorAll('[data-slot="board-card"]'),
            (card) => card.querySelector("span")?.textContent)]))`,
      ]),
      speech: command("speech <transcript>", 1, ([transcript]) => [
        "eval",
        `window.__tastik?.nextSpeech ? (window.__tastik.nextSpeech({ transcript: ${JSON.stringify(transcript)} }), "Dictation hears the transcript next.") : "Only the local integrations script dictation."`,
      ]),
      "speech-error": command("speech-error <permission_denied|no_speech|failed>", 1, ([error]) => {
        if (error !== "permission_denied" && error !== "no_speech" && error !== "failed")
          throw new Error("Use speech-error <permission_denied|no_speech|failed>.");
        return [
          "eval",
          `window.__tastik?.nextSpeech ? (window.__tastik.nextSpeech({ error: "${error}" }), "Dictation fails next.") : "Only the local integrations script dictation."`,
        ];
      }),
    };
  },
};
