import {
  draftsFromReading,
  medicineReadingRequest,
  type MedicineDraft,
  type MedicineDrafts,
  type MedicineSource,
} from "@capshug/contracts";
import type { AppleModel } from "@quintal/ai/apple";
import type { CapshugClient } from "../../client.ts";

/**
 * Apple's answer is kept only when it found a medicine and gave each one a name and a schedule
 * (clock times, or every N hours); otherwise the server's model reads it again.
 */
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

/**
 * Apple's model on Private Cloud Compute reads first, at no cost to the account's monthly AI
 * allowance; the server only matches its drafts against the medicine catalog. When Apple's
 * model is unavailable, fails or leaves a name or a schedule empty, the server's model reads
 * the sentence or photo, and only that counts against the allowance.
 */
export async function readMedicines(
  client: CapshugClient,
  apple: AppleModel | undefined,
  source: MedicineSource,
): Promise<MedicineDrafts> {
  const drafts = apple === undefined ? null : await readWithApple(apple, source);
  if (drafts === null) return client.draftMedicines(source);
  return client.draftMedicines({
    drafts: drafts.map(({ activeIngredient: _ingredient, catalogCode: _code, ...draft }) => draft),
  });
}
