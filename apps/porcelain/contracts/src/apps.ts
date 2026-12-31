export const appScheme = "porcelain-v2";
export const desktopOrigin = `${appScheme}://app`;
export const desktopSignInReturn = `${appScheme}://sign-in`;

export const offersSocialSignIn: boolean = false;

export const phoneSchemes = ["porcelain", appScheme] as const;

export const phoneOrigins = phoneSchemes.map((scheme) => `${scheme}://`);
