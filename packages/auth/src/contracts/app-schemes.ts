/** The link schemes of a product's two apps. Each one belongs to its own server. */
export interface AppSchemes {
  readonly production: string;
  readonly development: string;
}

/** The scheme of the app that belongs to this server. */
export const schemeOn = ({ production, development }: AppSchemes, server: string) =>
  new URL(server).hostname.startsWith("dev.") ? development : production;

/** What a Mac or Linux app's window says it is, as in tastik://app. */
export const windowOrigins = ({ production, development }: AppSchemes) =>
  [production, development].map((scheme) => `${scheme}://app`);

export const phoneOrigins = ({ production, development }: AppSchemes) =>
  [production, development].map((scheme) => `${scheme}://`);
