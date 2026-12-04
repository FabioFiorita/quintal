import { useEffect, useState } from "react";

export function useObjectUrl(blob: Blob | undefined) {
  const [url, setUrl] = useState<{ blob: Blob; url: string }>();
  useEffect(() => {
    if (blob === undefined) return;
    const next = URL.createObjectURL(blob);
    setUrl({ blob, url: next });
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url !== undefined && url.blob === blob ? url.url : undefined;
}
