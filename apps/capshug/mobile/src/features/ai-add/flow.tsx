import { useNavigation } from "expo-router";
import {
  createContext,
  use,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import type { Review } from "./drafts.ts";

interface AddMedicineFlowState {
  readonly review: Review | null;
  readonly setReview: Dispatch<SetStateAction<Review | null>>;
  readonly close: () => void;
}

const AddMedicineFlowContext = createContext<AddMedicineFlowState | null>(null);

export function AddMedicineFlow({ children }: { children: ReactNode }) {
  const sheet = useNavigation();
  const [review, setReview] = useState<Review | null>(null);
  return (
    <AddMedicineFlowContext value={{ review, setReview, close: () => sheet.goBack() }}>
      {children}
    </AddMedicineFlowContext>
  );
}

export function useAddMedicineFlow(): AddMedicineFlowState {
  const flow = use(AddMedicineFlowContext);
  if (flow === null) throw new Error("Add medicine screens render inside AddMedicineFlow.");
  return flow;
}
