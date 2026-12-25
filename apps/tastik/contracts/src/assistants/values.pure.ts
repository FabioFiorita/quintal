export const assistantScopes = ["read", "read write"] as const;
export type AssistantScope = (typeof assistantScopes)[number];

export const assistantErrorCodes = [
  "assistant_not_found",
  "oauth_request_invalid",
  "upload_link_expired",
] as const;

export type AssistantErrorCode = (typeof assistantErrorCodes)[number];

export const pkceText = /^[A-Za-z0-9._~-]{43,128}$/;
