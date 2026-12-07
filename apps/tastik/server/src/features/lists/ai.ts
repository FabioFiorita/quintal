import type { AiRequest } from "@quintal/ai/server";
import {
  describedListAnswerSchema,
  limits,
  smartAddAnswerSchema,
  type ItemDraft,
  type SmartAddDraft,
  type ListIcon,
  type ListKind,
} from "@tastik/contracts";
import type { ListAccess, Tag } from "./domain.ts";

const kinds = `The list's kind decides which values each item holds:
- simple: only the name, for things to tick off.
- stepper: count is how many ("a dozen eggs" is 12, "2 coffee" is 2).
- calculator: amount is the price or amount written for the item ("coffee 8.90" is 8.9); money back is negative.
- kanban: stage is todo, doing or done; leave it null unless the words say where the item stands.
- multi: each item takes the kind that fits it, from the values it has.
Set every value the kind doesn't hold to null. When a number has no place in the kind, keep it in the name.`;

export function smartAddRequest(
  list: Pick<ListAccess, "name" | "kind">,
  tags: readonly Pick<Tag, "name">[],
  note: string,
): AiRequest<{ items: SmartAddDraft[] }> {
  return {
    schema: smartAddAnswerSchema,
    instructions: `You turn a note the person entered in Smart Add into items for one list in Tastik, a calm list app without dates. The note may be a quick brain-dump, a pasted paragraph or a message someone sent.
Split the note into one item per thing, in the note's order, and never add things the note doesn't mention. A long note about one thing is one item, not one item per sentence. Make at most ${limits.smartAddItems} items. When the note holds more things than that, put closely related small things into one item and list the others in its notes, so nothing the note mentions is left out.
Each name is a short title someone can scan on a list, a few words and rarely more than 60 characters, written the way the person would, in the note's language, starting with a capital letter.
When the note says more about a thing than its name holds, such as a description, instructions, a reason, an address or contact details, put those details in notes in the note's own words and language, and keep the name short. Leave notes null when the name says it all, and never repeat the name in notes.
Put a web link the note gives for an item in url, not in the name or notes. Leave url null when there is none.
Set tag to the name of the list's tag that fits the item, written exactly as listed, or null. Never make up a tag.
${kinds}
Examples:
- Brain-dump on simple list "Errands" with tags ["Home", "Calls"]: "pick up dry cleaning, call Maria about the vet appointment, also grab AAA batteries" → three items: "Pick up dry cleaning" (notes null, tag null), "Call Maria" (notes "About the vet appointment", tag "Calls"), "AAA batteries" (notes null, tag "Home").
- One long idea on simple list "Ideas" with tags ["App"]: "Build a quick offline reader for saved articles with dark mode and big text, inspired by https://example.com/reader" → one item: "Offline article reader" (notes "Quick reader for saved articles with dark mode and big text", url "https://example.com/reader", tag "App").`,
    prompt: `List: ${JSON.stringify(list.name)}, kind: ${list.kind}
Tags: ${tags.length === 0 ? "none" : JSON.stringify(tags.map((tag) => tag.name))}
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
