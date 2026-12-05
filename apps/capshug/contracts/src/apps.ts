export const phoneSchemes = ["capshug"] as const;

export const phoneOrigins = phoneSchemes.map((scheme) => `${scheme}://`);
