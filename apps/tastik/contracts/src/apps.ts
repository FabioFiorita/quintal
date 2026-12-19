export const phoneSchemes = ["tastik"] as const;

export const phoneOrigins = phoneSchemes.map((scheme) => `${scheme}://`);

export const appLink = `${phoneSchemes[0]}://`;

export const desktopSignInReturn = "tastik://sign-in";

export const appleAppIds = ["9QH8M89WF9.com.fabiofiorita.Tastik"] as const;

export const webCredentialHosts = [
  "tastik.fabiofiorita.com",
  "dev.tastik.fabiofiorita.com",
] as const;

export const invitedQuery = "invited=1";

export const phoneAppWebPaths = ["/app", "/app/", "/app/lists/?*"] as const;
