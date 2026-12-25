import { testDatabase } from "@quintal/api/testing";
import { zipSync, strToU8 } from "fflate";
import { afterAll, beforeEach, expect, test } from "vitest";
import { medicineCatalog } from "./medicine-catalog.ts";
import { readRxTermsFile, syncRxTermsCatalog } from "./rxterms-sync.ts";
import { anvisaCatalogStore, rxTermsStore } from "./store.ts";
import { testUsCatalog } from "./testing.ts";

const database = await testDatabase<D1Database>(
  new URL("../../../testing.ts", import.meta.url).href,
);
const store = rxTermsStore(database.db);
const catalog = medicineCatalog(anvisaCatalogStore(database.db), store);
afterAll(() => database.dispose());
beforeEach(() => database.clear());

const rows = [
  "1738139|TYLENOL (Oral Pill)|Oral Pill|||1187315",
  "209459|TYLENOL (Oral Pill)|Oral Pill|||1187315",
  "828555|TYLENOL (Oral Liquid)|Oral Liquid|||1187310",
  "828557|Children's Tylenol (Chewable)|Chewable|||1296526",
  "123|TYLENOL OLD|Oral Pill||TRUE|11",
  "456|TYLENOL HIDDEN|Oral Pill|C||12",
];
function archive(release: string, medicines = rows, ingredients: string[] = []) {
  return zipSync({
    [`RxTerms${release}.txt`]: strToU8(
      ["RXCUI|DISPLAY_NAME|ROUTE|SUPPRESS_FOR|IS_RETIRED|SXDG_RXCUI", ...medicines].join("\r\n"),
    ),
    [`RxTermsIngredients${release}.txt`]: strToU8(
      [
        "RXCUI|INGREDIENT|ING_RXCUI",
        ...rows.map((row) => row.split("|")[0] + "|acetaminophen|161"),
        ...ingredients,
      ].join("\n"),
    ),
  });
}

const now = "2026-12-05T07:00:00.000Z";
function sync(release = "202612", medicines = rows) {
  const url = `https://data.lhncbc.nlm.nih.gov/public/rxterms/release/RxTerms${release}.zip`;
  return syncRxTermsCatalog(
    store,
    async (input) => {
      if (input === "https://lhncbc.nlm.nih.gov/MOR/RxTerms/")
        return new Response(`<a id="$CURRENT-RELEASE" href="${url}">`);
      expect(input).toBe(url);
      return new Response(new Uint8Array(archive(release, medicines)));
    },
    now,
  );
}

testUsCatalog("US names in D1 after importing the release", async () => {
  expect(await sync()).toEqual({ kind: "synced", rowCount: 3 });
  return catalog;
});

test("skips an unchanged release and keeps the last good catalog until a replacement succeeds", async () => {
  await sync();
  expect(await sync("202612", [])).toEqual({ kind: "unchanged" });
  await expect(sync("202701", ["truncated"])).rejects.toThrow("Incomplete");
  await expect(sync("202701", [])).rejects.toThrow("No active");
  expect(await store.release()).toBe("202612");
  expect(await catalog.suggest("tyl", "US")).toHaveLength(3);
  await sync("202701", rows.slice(2, 3));
  expect(await catalog.suggest("tyl", "US")).toHaveLength(1);
  expect(await catalog.suggest("chew", "US")).toEqual([]);
});

test("uses the name group across strengths, normalizes the name and excludes suppressed and retired drugs", () => {
  const combined = archive("202612", rows, ["828557|caffeine|1886"]);
  expect(readRxTermsFile(combined, "202612")).toMatchObject([
    {
      rxcui: "1187315",
      name: "Tylenol (Oral Pill)",
      normalizedName: "tylenol (oral pill)",
      activeIngredient: "acetaminophen",
    },
    { rxcui: "1187310" },
    { rxcui: "1296526", activeIngredient: "acetaminophen, caffeine" },
  ]);
  const aliases = readRxTermsFile(
    archive("202612", ["1738139|TYLENOL XR (Oral Pill)|Oral Pill|||1187315", ...rows]),
    "202612",
  );
  expect(aliases.filter((row) => row.rxcui === "1187315").map((row) => row.name)).toEqual([
    "Tylenol XR (Oral Pill)",
    "Tylenol (Oral Pill)",
  ]);
  expect(() => readRxTermsFile(archive("202612"), "202701")).toThrow("Missing");
});
