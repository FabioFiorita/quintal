import { ListsError } from "../lists/domain.ts";

export type AssistantScope = "read" | "read write";

export interface ConnectedAssistant {
  id: string;
  clientName: string | null;
  scope: AssistantScope;
  connectedAt: string;
  lastUsedAt: string | null;
}

export interface AuthorizeRequest {
  client_id: string;
  redirect_uri: string;
  code_challenge: string;
  state?: string | undefined;
  resource?: string | undefined;
}

export interface Secrets {
  newSecret(): string;
  hash(secret: string): Promise<string>;
  pkceChallenge(verifier: string): Promise<string>;
}

export type AssistantsErrorCode =
  | "assistant_not_found"
  | "oauth_request_invalid"
  | "upload_link_expired";

export const assistantsStatus: Record<AssistantsErrorCode, 400 | 404 | 410> = {
  assistant_not_found: 404,
  oauth_request_invalid: 400,
  upload_link_expired: 410,
};

export class AssistantsError extends Error {
  readonly code: AssistantsErrorCode;

  constructor(code: AssistantsErrorCode) {
    super(code);
    this.name = "AssistantsError";
    this.code = code;
  }
}

export type OAuthErrorCode =
  | "invalid_request"
  | "invalid_grant"
  | "invalid_target"
  | "invalid_redirect_uri"
  | "invalid_client_metadata";

export class OAuthError extends Error {
  readonly code: OAuthErrorCode;

  constructor(code: OAuthErrorCode, description?: string) {
    super(description ?? code);
    this.name = "OAuthError";
    this.code = code;
  }
}

export interface OAuthClient {
  id: string;
  name: string | null;
  redirectUris: string[];
  createdAt: string;
}

export interface AuthorizationCode {
  accountId: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  scope: AssistantScope;
  expiresAt: string;
}

export interface Assistant {
  id: string;
  accountId: string;
  clientId: string;
  scope: AssistantScope;
}

export interface StoredToken {
  tokenHash: string;
  assistantId: string;
  accountId: string;
  kind: "access" | "refresh";
  expiresAt: string;
}

export interface UploadLink {
  assistantId: string;
  accountId: string;
  listId: string;
  itemId: string;
  name: string;
  type: string;
  size: number;
  expiresAt: string;
}

export interface AssistantStore {
  insertClient(client: OAuthClient): Promise<void>;
  client(clientId: string): Promise<OAuthClient | undefined>;
  insertCode(codeHash: string, code: AuthorizationCode): Promise<void>;
  takeCode(codeHash: string): Promise<AuthorizationCode | undefined>;
  connect(assistant: Assistant, connectedAt: string, tokens: StoredToken[]): Promise<void>;
  takeRefreshToken(tokenHash: string): Promise<StoredToken | undefined>;
  insertTokens(tokens: StoredToken[]): Promise<void>;
  assistant(assistantId: string): Promise<Assistant | undefined>;
  accessToken(tokenHash: string): Promise<(Assistant & { expiresAt: string }) | undefined>;
  markUsed(assistantId: string, usedAt: string): Promise<void>;
  connected(accountId: string): Promise<ConnectedAssistant[]>;
  disconnect(accountId: string, assistantId: string): Promise<boolean>;
  insertUpload(tokenHash: string, link: UploadLink): Promise<void>;
  upload(tokenHash: string): Promise<UploadLink | undefined>;
  takeUpload(tokenHash: string): Promise<UploadLink | undefined>;
  removeExpired(now: string): Promise<void>;
}

export interface ConsentContext {
  store: Pick<AssistantStore, "client" | "insertCode" | "connected" | "disconnect">;
  secrets: Pick<Secrets, "newSecret" | "hash">;
  origin: string;
  now(): string;
}

export interface AssistantsContext extends ConsentContext {
  store: AssistantStore;
  secrets: Secrets;
  newId(): string;
}

export const lifetimes = {
  code: 5 * 60_000,
  accessToken: 60 * 60_000,
  refreshToken: 90 * 24 * 60 * 60_000,
  uploadLink: 10 * 60_000,
} as const;

export const mcpPath = "/api/mcp";
export const protectedResourceMetadataPath = "/.well-known/oauth-protected-resource";
export const authorizationServerMetadataPath = "/.well-known/oauth-authorization-server";

export function mcpResource(origin: string) {
  return `${origin}${mcpPath}`;
}

export function withoutAttribution<T extends { addedBy: string | null }>({
  addedBy: _addedBy,
  ...data
}: T) {
  return data;
}

export function hasWriteScope(scope: AssistantScope) {
  return scope === "read write";
}

export function later(now: string, milliseconds: number) {
  return new Date(Date.parse(now) + milliseconds).toISOString();
}

const pkceVerifier = /^[A-Za-z0-9._~-]{43,128}$/;

async function pkceMatches(secrets: Secrets, verifier: string, challenge: string) {
  return pkceVerifier.test(verifier) && (await secrets.pkceChallenge(verifier)) === challenge;
}

const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);
const unsafeSchemes = new Set(["javascript:", "data:", "file:", "vbscript:", "about:", "blob:"]);

function parsed(text: string) {
  return URL.canParse(text) ? new URL(text) : undefined;
}

export function acceptableRedirect(text: string) {
  const url = parsed(text);
  if (!url || text.includes("#") || url.username || url.password) return false;
  if (url.protocol === "https:") return true;
  if (url.protocol === "http:") return loopbackHosts.has(url.hostname);
  return /^[a-z][a-z0-9+.-]*:$/.test(url.protocol) && !unsafeSchemes.has(url.protocol);
}

function redirectMatches(registered: string, requested: string) {
  if (registered === requested) return true;
  const known = parsed(registered);
  const asked = parsed(requested);
  if (!known || !asked || known.protocol !== "http:" || !loopbackHosts.has(known.hostname)) {
    return false;
  }
  return (
    asked.protocol === known.protocol &&
    asked.hostname === known.hostname &&
    asked.pathname === known.pathname &&
    asked.search === known.search
  );
}

function resourceMatches(origin: string, resource: string | undefined) {
  return resource === undefined || resource.replace(/\/$/, "") === mcpResource(origin);
}

export async function registerClient(
  context: AssistantsContext,
  metadata: { redirect_uris: string[]; client_name?: string | undefined },
) {
  const redirectUris = [...new Set(metadata.redirect_uris)];
  if (redirectUris.length === 0 || !redirectUris.every(acceptableRedirect)) {
    throw new OAuthError(
      "invalid_redirect_uri",
      "Redirect URIs must be https, loopback http, or an app scheme, without a fragment.",
    );
  }
  const client: OAuthClient = {
    id: context.newId(),
    name: metadata.client_name?.trim() || null,
    redirectUris,
    createdAt: context.now(),
  };
  await context.store.insertClient(client);
  return {
    client_id: client.id,
    client_id_issued_at: Math.floor(Date.parse(client.createdAt) / 1000),
    ...(client.name === null ? {} : { client_name: client.name }),
    redirect_uris: client.redirectUris,
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: "none" as const,
  };
}

async function checkedRequest(context: ConsentContext, request: AuthorizeRequest) {
  const client = await context.store.client(request.client_id);
  if (!client) throw new AssistantsError("oauth_request_invalid");
  if (!client.redirectUris.some((uri) => redirectMatches(uri, request.redirect_uri))) {
    throw new AssistantsError("oauth_request_invalid");
  }
  if (!resourceMatches(context.origin, request.resource)) {
    throw new AssistantsError("oauth_request_invalid");
  }
  return client;
}

function answer(
  context: ConsentContext,
  request: AuthorizeRequest,
  values: Record<string, string>,
) {
  const url = new URL(request.redirect_uri);
  for (const [key, value] of Object.entries(values)) url.searchParams.set(key, value);
  if (request.state !== undefined) url.searchParams.set("state", request.state);
  url.searchParams.set("iss", context.origin);
  return { redirectTo: url.toString() };
}

export function clientAsking(context: ConsentContext, request: AuthorizeRequest) {
  return checkedRequest(context, request);
}

export async function approveConsent(
  context: ConsentContext,
  accountId: string,
  request: AuthorizeRequest,
  scope: AssistantScope,
) {
  await checkedRequest(context, request);
  const code = context.secrets.newSecret();
  await context.store.insertCode(await context.secrets.hash(code), {
    accountId,
    clientId: request.client_id,
    redirectUri: request.redirect_uri,
    codeChallenge: request.code_challenge,
    scope,
    expiresAt: later(context.now(), lifetimes.code),
  });
  return answer(context, request, { code });
}

export async function denyConsent(context: ConsentContext, request: AuthorizeRequest) {
  await checkedRequest(context, request);
  return answer(context, request, { error: "access_denied" });
}

async function issueTokens(context: AssistantsContext, assistant: Assistant) {
  const now = context.now();
  const { secrets } = context;
  const accessToken = secrets.newSecret();
  const refreshToken = secrets.newSecret();
  const stored: StoredToken[] = [
    {
      tokenHash: await secrets.hash(accessToken),
      assistantId: assistant.id,
      accountId: assistant.accountId,
      kind: "access",
      expiresAt: later(now, lifetimes.accessToken),
    },
    {
      tokenHash: await secrets.hash(refreshToken),
      assistantId: assistant.id,
      accountId: assistant.accountId,
      kind: "refresh",
      expiresAt: later(now, lifetimes.refreshToken),
    },
  ];
  return {
    stored,
    response: {
      access_token: accessToken,
      token_type: "Bearer" as const,
      expires_in: lifetimes.accessToken / 1000,
      refresh_token: refreshToken,
      scope: assistant.scope,
    },
  };
}

export async function exchangeCode(
  context: AssistantsContext,
  input: {
    code: string;
    code_verifier: string;
    redirect_uri: string;
    client_id: string;
    resource?: string | undefined;
  },
) {
  const code = await context.store.takeCode(await context.secrets.hash(input.code));
  if (!code || code.expiresAt <= context.now()) throw new OAuthError("invalid_grant");
  if (code.clientId !== input.client_id || code.redirectUri !== input.redirect_uri) {
    throw new OAuthError("invalid_grant");
  }
  if (!(await pkceMatches(context.secrets, input.code_verifier, code.codeChallenge))) {
    throw new OAuthError("invalid_grant", "The code verifier doesn't match the code challenge.");
  }
  if (!resourceMatches(context.origin, input.resource)) throw new OAuthError("invalid_target");
  const assistant: Assistant = {
    id: context.newId(),
    accountId: code.accountId,
    clientId: code.clientId,
    scope: code.scope,
  };
  const { stored, response } = await issueTokens(context, assistant);
  await context.store.connect(assistant, context.now(), stored);
  return response;
}

export async function refreshTokens(
  context: AssistantsContext,
  input: { refresh_token: string; client_id: string; resource?: string | undefined },
) {
  if (!resourceMatches(context.origin, input.resource)) throw new OAuthError("invalid_target");
  const token = await context.store.takeRefreshToken(
    await context.secrets.hash(input.refresh_token),
  );
  if (!token || token.expiresAt <= context.now()) throw new OAuthError("invalid_grant");
  const assistant = await context.store.assistant(token.assistantId);
  if (!assistant || assistant.clientId !== input.client_id) throw new OAuthError("invalid_grant");
  const { stored, response } = await issueTokens(context, assistant);
  await context.store.insertTokens(stored);
  return response;
}

export async function assistantWithToken(context: AssistantsContext, token: string) {
  const found = await context.store.accessToken(await context.secrets.hash(token));
  const now = context.now();
  if (!found || found.expiresAt <= now) return undefined;
  const { expiresAt: _expiresAt, ...assistant } = found;
  await context.store.markUsed(assistant.id, now);
  return assistant;
}

export function connectedAssistants(context: ConsentContext, accountId: string) {
  return context.store.connected(accountId);
}

export async function disconnectAssistant(
  context: ConsentContext,
  accountId: string,
  assistantId: string,
) {
  if (!(await context.store.disconnect(accountId, assistantId))) {
    throw new AssistantsError("assistant_not_found");
  }
}

export async function createUploadLink(
  context: AssistantsContext,
  assistant: Assistant,
  file: Pick<UploadLink, "listId" | "itemId" | "name" | "type" | "size">,
) {
  const token = context.secrets.newSecret();
  const expiresAt = later(context.now(), lifetimes.uploadLink);
  await context.store.insertUpload(await context.secrets.hash(token), {
    ...file,
    assistantId: assistant.id,
    accountId: assistant.accountId,
    expiresAt,
  });
  return {
    uploadUrl: `${context.origin}/api/mcp/uploads/${token}`,
    method: "PUT",
    headers: { "Content-Type": file.type, "Content-Length": String(file.size) },
    expiresAt,
  };
}

export async function takeUploadLink(
  context: AssistantsContext,
  token: string,
  sent: { type: string; size: number },
) {
  const tokenHash = await context.secrets.hash(token);
  const link = await context.store.upload(tokenHash);
  if (!link || link.expiresAt <= context.now()) throw new AssistantsError("upload_link_expired");
  if (link.type !== sent.type || link.size !== sent.size) {
    throw new ListsError("invalid_input");
  }
  const taken = await context.store.takeUpload(tokenHash);
  if (!taken) throw new AssistantsError("upload_link_expired");
  return taken;
}
