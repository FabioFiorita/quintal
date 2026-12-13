import {
  draftsFromReading,
  medicineReadingRequest,
  type MedicineDraft,
  type MedicineDrafts,
  type MedicineSource,
} from "@capshug/contracts";
import type { AppleModel } from "@quintal/ai/apple";
import type { CapshugClient } from "../../client.ts";

export function appleReadEnough(drafts: readonly MedicineDraft[]) {
  return (
    drafts.length > 0 &&
    drafts.every(
      (draft) => draft.name !== null && (draft.times.length > 0 || draft.everyHours !== null),
    )
  );
}

async function readWithApple(apple: AppleModel, source: MedicineSource) {
  try {
    if (!(await apple.isAvailable())) return null;
    const { drafts } = draftsFromReading(await apple.generate(medicineReadingRequest(source)));
    return appleReadEnough(drafts) ? drafts : null;
  } catch {
    return null;
  }
}

export async function readMedicines(
  client: CapshugClient,
  apple: AppleModel | undefined,
  source: MedicineSource,
  region?: string,
): Promise<MedicineDrafts> {
  const drafts = apple === undefined ? null : await readWithApple(apple, source);
  if (drafts === null) return client.draftMedicines({ ...source, region });
  return client.draftMedicines({
    region,
    drafts: drafts.map(({ activeIngredient: _ingredient, catalogCode: _code, ...draft }) => draft),
  });
}
