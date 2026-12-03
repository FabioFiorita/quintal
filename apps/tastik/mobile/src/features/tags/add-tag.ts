import { useCreateTag, useNewId } from "@tastik/client";
import type { Tag } from "@tastik/contracts";
import { useState } from "react";
import { useLanguage } from "../../ui/index.ts";
import { problemMessage, validName } from "../lists/problems.ts";

export function useAddTag(listId: string) {
  const { t } = useLanguage();
  const createTag = useCreateTag();
  const newId = useNewId();
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<string>();

  function add(onAdded?: (tag: Tag) => void) {
    const valid = validName(name);
    if (!valid) {
      setProblem(name.trim() ? t("lists.invalidName") : undefined);
      return;
    }
    setProblem(undefined);
    createTag.mutate(
      { listId, tag: { id: newId(), name: valid } },
      {
        onSuccess: (tag) => {
          setName("");
          onAdded?.(tag);
        },
        onError: (error) => setProblem(problemMessage(t, error, "lists.saveFailure")),
      },
    );
  }

  return {
    name,
    setName: (value: string) => {
      setProblem(undefined);
      setName(value);
    },
    problem,
    adding: createTag.isPending,
    add,
  };
}
