import { unzipSync } from "fflate";
import { limits } from "@capshug/contracts";
import { readRxTermsRows } from "./rxterms-file.pure.ts";
import type { rxTermsStore } from "./store.ts";

export function readRxTermsFile(bytes: Uint8Array, release: string) {
  const names = `RxTerms${release}.txt`;
  const ingredients = `RxTermsIngredients${release}.txt`;
  const files = unzipSync(bytes, {
    filter: (file) => {
      if (file.name !== names && file.name !== ingredients) return false;
      if (file.originalSize > 12_000_000) throw new Error("RxTerms file exceeds the import limit.");
      return true;
    },
  });
  return readRxTermsRows(files[names], files[ingredients], limits);
}

const source = "https://lhncbc.nlm.nih.gov/MOR/RxTerms/";

export async function syncRxTermsCatalog(
  store: ReturnType<typeof rxTermsStore>,
  request: typeof fetch,
  now: string,
) {
  const page = await request(source);
  if (!page.ok) throw new Error(`RxTerms release page answered ${page.status}.`);
  const release = (await page.text()).match(
    /id="\$CURRENT-RELEASE"\s+href="https:\/\/data\.lhncbc\.nlm\.nih\.gov\/public\/rxterms\/release\/RxTerms(\d{6})\.zip"/,
  )?.[1];
  if (!release) throw new Error("No current RxTerms release.");
  if ((await store.release()) === release) return { kind: "unchanged" };
  const response = await request(
    `https://data.lhncbc.nlm.nih.gov/public/rxterms/release/RxTerms${release}.zip`,
  );
  if (!response.ok) throw new Error(`RxTerms download answered ${response.status}.`);
  const rows = readRxTermsFile(new Uint8Array(await response.arrayBuffer()), release);
  await store.replace(rows, release, now);
  return { kind: "synced", rowCount: rows.length };
}
