import { FormProblem } from "@quintal/ui/web";
import { useLanguage } from "../language.tsx";
import { saveFailure } from "./saving.ts";

export function FailureNote({ failure, className }: { failure: unknown; className?: string }) {
  const { t } = useLanguage();
  return failure ? <FormProblem message={t(saveFailure(failure))} className={className} /> : null;
}
