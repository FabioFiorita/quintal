import { catalogKey, readableName } from "./catalog.pure.ts";

function* records(bytes: Uint8Array | undefined, columns: string[]) {
  if (!bytes) throw new Error("Missing RxTerms file.");
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false });
  const firstLine = bytes.indexOf(10);
  if (firstLine < 0) throw new Error("No active RxTerms records.");
  const header = decoder.decode(bytes.subarray(0, firstLine)).trim().split("|");
  const indexes = columns.map((column) => header.indexOf(column));
  if (indexes.includes(-1)) throw new Error("Missing RxTerms column.");
  for (let start = firstLine + 1; start < bytes.length;) {
    const end = bytes.indexOf(10, start);
    const fields = decoder
      .decode(bytes.subarray(start, end < 0 ? bytes.length : end))
      .trimEnd()
      .split("|");
    if (fields.length !== header.length) throw new Error("Incomplete RxTerms record.");
    yield indexes.map((index) => fields[index]?.trim() ?? "");
    if (end < 0) break;
    start = end + 1;
  }
}

export interface RxTermsMedicine {
  rxcui: string;
  name: string;
  normalizedName: string;
  activeIngredient: string;
}

export function readRxTermsRows(
  names: Uint8Array | undefined,
  ingredients: Uint8Array | undefined,
  limits: { nameLength: number; ingredientLength: number },
) {
  const byDrug = new Map<string, string[]>();
  for (const [id, ingredient] of records(ingredients, ["RXCUI", "INGREDIENT"])) {
    if (!id || !ingredient) continue;
    const list = byDrug.get(id) ?? [];
    list.push(ingredient);
    byDrug.set(id, list);
  }
  const medicines = new Map<string, RxTermsMedicine>();
  const columns = ["RXCUI", "DISPLAY_NAME", "ROUTE", "SUPPRESS_FOR", "IS_RETIRED", "SXDG_RXCUI"];
  for (const [id, display, route, suppressed, retired, rxcui] of records(names, columns)) {
    if (!id || !display || suppressed || retired || !rxcui || !/^\d+$/.test(rxcui)) continue;
    const activeIngredient = byDrug.get(id)?.sort().join(", ");
    const suffix = ` (${route})`;
    const name = display.endsWith(suffix)
      ? readableName(display.slice(0, -suffix.length)).replace(
          /\b(Xr|Er|Sr|Xl|Dr|Pm|Dm|Hcl)\b/g,
          (word) => word.toUpperCase(),
        ) + suffix
      : display;
    if (
      !activeIngredient ||
      name.length > limits.nameLength ||
      activeIngredient.length > limits.ingredientLength
    )
      continue;
    const normalizedName = catalogKey(name);
    medicines.set(normalizedName, { rxcui, name, normalizedName, activeIngredient });
  }
  if (!medicines.size) throw new Error("No active RxTerms medicines.");
  return [...medicines.values()];
}
