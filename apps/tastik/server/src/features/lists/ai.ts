import type { AiRequest } from "@quintal/ai/server";
import {
  describedListAnswerSchema,
  limits,
  smartAddAnswerSchema,
  type ItemDraft,
  type ListIcon,
  type ListKind,
} from "@tastik/contracts";
import type { ListAccess } from "./domain.ts";

const kinds = `The list's kind decides which values each item holds:
- simple: only the name, for things to tick off.
- stepper: count is how many ("a dozen eggs" is 12, "2 coffee" is 2).
- calculator: amount is the price or amount written for the item ("coffee 8.90" is 8.9); money back is negative.
- kanban: stage is todo, doing or done; leave it null unless the words say where the item stands.
- multi: each item takes the kind that fits it, from the values it has.
Set every value the kind doesn't hold to null. When a number has no place in the kind, keep it in the name.`;

export function smartAddRequest(
  list: Pick<ListAccess, "name" | "kind">,
  note: string,
): AiRequest<{ items: ItemDraft[] }> {
  return {
    schema: smartAddAnswerSchema,
    instructions: `You turn a quick note into items for one list in Tastik, a calm list app without dates.
Split the note into one item per thing, in the note's order, and never add things the note doesn't mention.
Write each name the way the person would, in the note's language, starting with a capital letter.
${kinds}`,
    prompt: `List: ${JSON.stringify(list.name)}, kind: ${list.kind}
Note:
${note}`,
  };
}

export function describeListRequest(description: string): AiRequest<{
  name: string;
  kind: ListKind;
  icon: ListIcon;
  items: ItemDraft[];
}> {
  return {
    schema: describedListAnswerSchema,
    instructions: `You start a new list in Tastik, a calm list app without dates, from what the person describes.
Answer with a short name in the description's language, the kind that fits the list best, the icon that fits it best, and the ${limits.describedItems.min} to ${limits.describedItems.max} items the list should start with.
Write each item's name the way the person would, in the description's language, starting with a capital letter. Never add dates.
${kinds}`,
    prompt: description,
  };
}
