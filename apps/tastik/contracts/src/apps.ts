export const appSchemes = { production: "tastik", preview: "tastik-preview" } as const;

export const appleAppIds = {
  production: "9QH8M89WF9.com.fabiofiorita.Tastik",
  preview: "9QH8M89WF9.com.fabiofiorita.tastik.preview",
} as const;

export const webCredentialHosts = [
  "tastik.fabiofiorita.com",
  "preview.tastik.fabiofiorita.com",
] as const;

export const invitedQuery = "invited=1";

export const appWebPaths = ["/app", "/app/", "/app/lists/?*"] as const;
