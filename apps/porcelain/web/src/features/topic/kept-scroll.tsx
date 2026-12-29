import { keepFileTop, keptPlace } from "./kept-place.ts";

const scrollTo = (element: HTMLElement | null, top: number | undefined) =>
  top !== undefined && element?.closest("[data-keeps-place]")?.scrollTo({ top });

export function ReturnToList({ topicId }: { topicId: string }) {
  return (
    <span
      hidden
      ref={(element) => {
        scrollTo(element, keptPlace(topicId).list);
      }}
    />
  );
}

export function ReturnToFile({ topicId, path }: { topicId: string; path: string }) {
  return (
    <span
      hidden
      ref={(element) => {
        const { file } = keptPlace(topicId);
        if (file?.path === path) scrollTo(element, file.top);
        else if (element) keepFileTop(topicId, path, 0);
      }}
    />
  );
}
