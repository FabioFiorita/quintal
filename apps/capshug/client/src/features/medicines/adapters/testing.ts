import { describe } from "vitest";
import { clientTest, type FreshClient } from "./client-testing.ts";
import { medicineTests } from "./medicines-testing.ts";
import { readingTests } from "./reading-testing.ts";
import { stockTests } from "./stock-testing.ts";

export { catalogForSuite, testCapshugCatalog } from "./catalog-testing.ts";
export {
  asNeeded,
  daily,
  saoPaulo,
  sequentialIds,
  start,
  type SuiteClock,
} from "./client-testing.ts";
export { rejectsWith } from "./rejects-with.ts";

export function testCapshugMedicines(name: string, freshClient: FreshClient) {
  describe(name, () => {
    const test = clientTest(freshClient);
    medicineTests(test);
    stockTests(test);
    readingTests(test);
  });
}
