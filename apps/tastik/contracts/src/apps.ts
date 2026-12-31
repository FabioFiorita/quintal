export const appSchemes = { production: "tastik", development: "tastik-dev" } as const;

export const appleAppIds = {
  production: "9QH8M89WF9.com.fabiofiorita.Tastik",
  development: "9QH8M89WF9.com.fabiofiorita.tastik.dev",
} as const;

export const webCredentialHosts = [
  "tastik.fabiofiorita.com",
  "dev.tastik.fabiofiorita.com",
] as const;

export const invitedQuery = "invited=1";

export const phoneAppWebPaths = ["/app", "/app/", "/app/lists/?*"] as const;
