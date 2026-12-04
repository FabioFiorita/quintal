let lastSaved: string | undefined;

export function saveFile(file: Blob, name: string) {
  if (lastSaved !== undefined) URL.revokeObjectURL(lastSaved);
  lastSaved = URL.createObjectURL(new Blob([file], { type: "application/octet-stream" }));
  const link = document.createElement("a");
  link.href = lastSaved;
  link.download = name;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
}
