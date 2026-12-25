import { useClock, useLanguage, useToday } from "../../ui/index.ts";
import { factsOf } from "./chat-wording.ts";
import { reviewedInput, type UnsavedMedicine } from "./drafts.ts";

export function useFacts() {
  const { t, locale } = useLanguage();
  const clock = useClock();
  const today = useToday();
  return (medicine: UnsavedMedicine) => {
    const checked = reviewedInput(medicine, today);
    return checked.ok ? factsOf(t, locale, clock.writeTime, medicine.draft, checked.input) : [];
  };
}
