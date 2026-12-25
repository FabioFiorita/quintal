export const aiLimitReachedCode = "ai_limit_reached" as const;
export const aiFailedCode = "ai_failed" as const;

export type AiErrorCode = typeof aiLimitReachedCode | typeof aiFailedCode;

export const aiImageMimeTypes = ["image/jpeg", "image/png", "image/webp"] as const;

export type AiImageMimeType = (typeof aiImageMimeTypes)[number];
