import type { Medicine } from "@capshug/contracts";
import { useNavigation, useRouter } from "expo-router";
import {
  createContext,
  use,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { localDate } from "../../ui/dates.ts";
import type { NewMedicineDraft } from "../medicine-form/draft.ts";
import type { Review } from "./drafts.ts";

export interface EditedDraft {
  readonly draft: NewMedicineDraft;
  readonly marked: boolean;
  readonly onDone: (draft: NewMedicineDraft) => void;
}

interface AddMedicineFlowState {
  readonly review: Review | null;
  readonly setReview: Dispatch<SetStateAction<Review | null>>;
  readonly editing: EditedDraft | null;
  readonly setEditing: (editing: EditedDraft) => void;
  readonly noteAdded: (medicines: readonly Medicine[]) => void;
  readonly close: () => void;
}

const AddMedicineFlowContext = createContext<AddMedicineFlowState | null>(null);

const medicinesPage = "/(tabs)/(medicines)/medicines";

export function AddMedicineFlow({ children }: { children: ReactNode }) {
  const sheet = useNavigation();
  const router = useRouter();
  const added = useRef<readonly Medicine[]>([]);
  const [review, setReview] = useState<Review | null>(null);
  const [editing, setEditing] = useState<EditedDraft | null>(null);
  function noteAdded(medicines: readonly Medicine[]) {
    added.current = [...added.current, ...medicines];
  }
  function close() {
    sheet.goBack();
    if (added.current.length > 0 && !added.current.some(dueToday)) router.navigate(medicinesPage);
  }
  return (
    <AddMedicineFlowContext value={{ review, setReview, editing, setEditing, noteAdded, close }}>
      {children}
    </AddMedicineFlowContext>
  );
}

function dueToday({ nextDoseAt }: Medicine) {
  return nextDoseAt !== null && localDate(Date.parse(nextDoseAt)) === localDate(Date.now());
}

export function useAddMedicineFlow(): AddMedicineFlowState {
  const flow = use(AddMedicineFlowContext);
  if (flow === null) throw new Error("Add medicine screens render inside AddMedicineFlow.");
  return flow;
}
