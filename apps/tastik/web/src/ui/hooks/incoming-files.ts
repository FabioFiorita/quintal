import { useEffect, useState, type RefObject } from "react";

function carriesFiles(event: DragEvent) {
  return event.dataTransfer?.types.includes("Files") ?? false;
}

function carriesRichText(clipboard: DataTransfer) {
  return clipboard.types.includes("text/plain") && clipboard.types.includes("text/html");
}

export function useIncomingFiles(
  target: RefObject<HTMLElement | null>,
  onFiles: ((files: File[]) => void) | undefined,
) {
  const [dropping, setDropping] = useState(false);

  useEffect(() => {
    const element = target.current;
    if (element === null || onFiles === undefined) return;
    const zone: HTMLElement = element;
    const receive = onFiles;

    function over(event: DragEvent) {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      setDropping(true);
    }
    function leave(event: DragEvent) {
      if (!(event.relatedTarget instanceof Node) || !zone.contains(event.relatedTarget)) {
        setDropping(false);
      }
    }
    function drop(event: DragEvent) {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      setDropping(false);
      receive([...(event.dataTransfer?.files ?? [])]);
    }
    function paste(event: ClipboardEvent) {
      const clipboard = event.clipboardData;
      if (clipboard === null || carriesRichText(clipboard)) return;
      const files = [...clipboard.files];
      if (files.length === 0) return;
      event.preventDefault();
      receive(files);
    }

    zone.addEventListener("dragover", over);
    zone.addEventListener("dragleave", leave);
    zone.addEventListener("drop", drop);
    zone.addEventListener("paste", paste);
    return () => {
      zone.removeEventListener("dragover", over);
      zone.removeEventListener("dragleave", leave);
      zone.removeEventListener("drop", drop);
      zone.removeEventListener("paste", paste);
    };
  }, [target, onFiles]);

  return dropping && onFiles !== undefined;
}
