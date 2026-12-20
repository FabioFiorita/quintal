import { useState, type ClipboardEvent, type DragEvent } from "react";

function carriesFiles(event: DragEvent) {
  return event.dataTransfer.types.includes("Files");
}

function carriesRichText(clipboard: DataTransfer) {
  return clipboard.types.includes("text/plain") && clipboard.types.includes("text/html");
}

export function useIncomingFiles(onFiles: ((files: File[]) => void) | undefined) {
  const [dropping, setDropping] = useState(false);
  if (onFiles === undefined) return { dropping: false };

  return {
    dropping,
    onDragOver(event: DragEvent) {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      setDropping(true);
    },
    onDragLeave(event: DragEvent) {
      if (
        !(event.relatedTarget instanceof Node) ||
        !event.currentTarget.contains(event.relatedTarget)
      ) {
        setDropping(false);
      }
    },
    onDrop(event: DragEvent) {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      setDropping(false);
      onFiles([...event.dataTransfer.files]);
    },
    onPaste(event: ClipboardEvent) {
      if (carriesRichText(event.clipboardData)) return;
      const files = [...event.clipboardData.files];
      if (files.length === 0) return;
      event.preventDefault();
      onFiles(files);
    },
  };
}
