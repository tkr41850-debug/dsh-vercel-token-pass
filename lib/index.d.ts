import z from "@deepseek-ai/schemastery";
import { CredentialProvider } from "@deepseek-ai/dsh-credentials";
import { GenerateOptions, LlmAdapter, LlmModelInfo, LlmProviderInfo, LlmResolvedModelInfo, ReasoningEffortId, RequestMessage, StreamChunk, ToolSchema } from "@deepseek-ai/dsh-llm";
import { Context } from "@deepseek-ai/cordis";
import "@deepseek-ai/dsh-commands";
import { ImageAttachmentRef } from "@deepseek-ai/dsh-attachment";
declare const PROVIDER = "vercel";
declare const PLUGIN_NAME = "llm-vercel";
declare const DISPLAY_NAME = "Vercel AI Gateway";
declare const DEFAULT_API_KEY_ENV = "AI_GATEWAY_API_KEY";
declare const FALLBACK_API_KEY_ENV = "VERCEL_OIDC_TOKEN";
declare const DEFAULT_API_BASE = "https://ai-gateway.vercel.sh/v1";
interface AccountConfig {
  /** Human-readable label for this credential. */
  label?: string;
  /** Credential reference for this account; defaults to a positional id when omitted. */
  apiKeyEnv?: string;
  /** Literal secret for composition-only configuration. */
  apiKey?: string;
}
interface ModelAccountRuleConfig {
  /** Catalog model ids served from this account while it is usable. */
  models: string[];
  /** Account id (usually its apiKeyEnv reference), label, or "default". */
  account: string;
}
interface ResolvedAccount {
  id: string;
  label: string;
  apiKeyEnv?: string;
  apiKey?: string;
  /** Only the default account falls back to AI_GATEWAY_API_KEY/VERCEL_OIDC_TOKEN. */
  allowFallback: boolean;
}
interface ResolvedModelAccountRule {
  models: readonly string[];
  account: string;
}
interface Config {
  /** Credential reference resolved per request; defaults to AI_GATEWAY_API_KEY. */
  apiKeyEnv?: string;
  /** Literal API key override (composition config only), takes precedence over apiKeyEnv. */
  apiKey?: string;
  /** Additional credentials rotated after the default account when a key is rejected. */
  accounts?: AccountConfig[];
  /** Preferred account id; requests fall back to other accounts while it is cooling down. */
  activeAccount?: string;
  /** Per-model account assignments; first matching rule wins while its account is usable. */
  modelAccountRules?: ModelAccountRuleConfig[];
  /** Base URL for Vercel AI Gateway; defaults to https://ai-gateway.vercel.sh/v1. */
  apiBase?: string;
  /** Show only Token Pass featured models; defaults to true unless visibleModels is set. */
  featuredModelsOnly?: boolean;
  /** Optional explicit picker allowlist; unset means use featuredModelsOnly. */
  visibleModels?: string[];
  /** Optional display-name overrides keyed by catalog model id. */
  modelNames?: Record<string, string>;
  /** Global context-window override for every catalog model. */
  contextWindow?: number;
  /** Per-model context-window overrides keyed by catalog model id. */
  contextWindowOverrides?: Record<string, number>;
  /** Upper bound on output tokens; defaults to the model's published max_tokens. */
  maxOutputTokens?: number;
  /** Optional AI Gateway provider order (`providerOptions.gateway.order`). */
  providerOrder?: string[];
  /** Optional AI Gateway provider restriction (`providerOptions.gateway.only`). */
  providerOnly?: string[];
  /** Optional AI Gateway provider sort metric (`providerOptions.gateway.sort`). */
  providerSort?: 'cost' | 'ttft' | 'tps';
  /** Keep a conversation pinned to its cache provider; defaults to true. */
  sessionAffinity?: boolean;
  /** Optional AI Gateway automatic caching mode (`providerOptions.gateway.caching`). */
  caching?: 'auto';
  /** Reporting user attached to gateway requests. */
  reportingUser?: string;
  /** Reporting tags attached to gateway requests (up to 10). */
  reportingTags?: string[];
  /** Require zero-data-retention providers for chat requests; defaults to false. */
  zdr?: boolean;
  /** Restrict chat requests to providers that do not train on prompt data; defaults to false. */
  disallowPromptTraining?: boolean;
  /** Per-model ZDR exceptions; only `false` exempts a model while zdr is on. */
  zdrOverrides?: Record<string, boolean>;
  /** Milliseconds to wait for response headers; defaults to 300s. */
  requestTimeoutMs?: number;
  /** Milliseconds without a stream chunk before treating the connection as dead; defaults to 300s. */
  streamIdleTimeoutMs?: number;
  /** Optional path for a disk cache of the public model catalog. */
  modelsCachePath?: string;
}
declare const Config: z<Config>;
interface ResolvedConfig {
  apiKeyEnv: string;
  apiKey?: string;
  accounts: readonly ResolvedAccount[];
  activeAccount?: string;
  modelAccountRules: readonly ResolvedModelAccountRule[];
  apiBase: string;
  featuredModelsOnly: boolean;
  visibleModels: readonly string[];
  modelNames: Readonly<Record<string, string>>;
  contextWindow?: number;
  contextWindowOverrides: Readonly<Record<string, number>>;
  maxOutputTokens?: number;
  providerOrder: readonly string[];
  providerOnly: readonly string[];
  providerSort?: 'cost' | 'ttft' | 'tps';
  sessionAffinity: boolean;
  caching?: 'auto';
  reportingUser?: string;
  reportingTags: readonly string[];
  zdr: boolean;
  disallowPromptTraining: boolean;
  zdrOverrides: Readonly<Record<string, boolean>>;
  requestTimeoutMs: number;
  streamIdleTimeoutMs: number;
  modelsCachePath?: string;
}
/** Normalize an AI Gateway base URL to an absolute API root ending in /v1. */
declare function normalizeApiBase(raw: string | undefined): string;
declare function resolveConfig(input?: Config): ResolvedConfig;
/** Effective ZDR decision for one model: on, off, or exempted by a per-model override. */
declare function zdrModeFor(config: ResolvedConfig, modelId: string): 'on' | 'off' | 'exempt';
interface CredentialContext {
  get(name: 'credentials'): CredentialProvider | undefined;
}
/** Resolve the default credential; kept for callers that only need one key. */
declare function resolveApiKey(ctx: CredentialContext, config: ResolvedConfig): Promise<string>;
interface VercelCatalogModel {
  id: string;
  name: string;
  description?: string;
  contextWindow?: number;
  maxTokens?: number;
  inputModalities: readonly ('text' | 'image')[];
  reasoningEfforts: readonly string[];
  featured: boolean;
  temperature: boolean;
  pricing?: VercelModelPricing;
}
interface VercelPriceTier {
  cost: string;
  min?: number;
  max?: number;
}
interface VercelPriceRate {
  input?: string;
  output?: string;
  inputCacheRead?: string;
  inputCacheWrite?: string;
  inputTiers?: VercelPriceTier[];
  outputTiers?: VercelPriceTier[];
  inputCacheReadTiers?: VercelPriceTier[];
  inputCacheWriteTiers?: VercelPriceTier[];
}
interface VercelModelPricing extends VercelPriceRate {
  variesByProvider?: boolean;
  fast?: VercelPriceRate;
  regional?: Record<string, VercelPriceRate>;
}
/** Token Pass featured models, in the order shown by the provider. */
declare const FEATURED_MODEL_IDS: readonly ["moonshotai/kimi-k3", "moonshotai/kimi-k3.1-pro", "zai/glm-5.3", "zai/glm-5.3-flash", "zai/glm-5.4", "deepseek/deepseek-v4.1-flash", "deepseek/deepseek-v4.1-flash-1017", "deepseek/deepseek-v4.1-flash-1214", "amazon/ergo-1.0"];
/** Static fallback used only when the live catalog cannot be read. */
declare const FALLBACK_FEATURED_MODELS: readonly VercelCatalogModel[];
/** Normalize the `/v1/models` pricing block (USD per token, as decimal strings). */
declare function parseVercelPricing(raw: unknown): VercelModelPricing | undefined;
/** Normalize one `/v1/models` payload into provider-agnostic language models. */
declare function parseVercelCatalog(payload: unknown): VercelCatalogModel[];
type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
/** Fetch the public Vercel AI Gateway model catalog. */
declare function fetchVercelCatalog(config: ResolvedConfig, fetchImpl?: FetchLike, signal?: AbortSignal): Promise<VercelCatalogModel[]>;
/** Look up one normalized model entry (full catalog, including non-featured models). */
declare function lookupVercelModel(config: ResolvedConfig, modelId: string, fetchImpl?: FetchLike, signal?: AbortSignal, source?: readonly VercelCatalogModel[]): Promise<VercelCatalogModel | undefined>;
/** List selectable models for the provider route. */
declare function listVercelModels(provider: string, config: ResolvedConfig, fetchImpl?: FetchLike, signal?: AbortSignal, source?: readonly VercelCatalogModel[]): Promise<readonly LlmModelInfo[]>;
/** Resolve exact metadata for one model, including featured models outside a filtered picker. */
declare function resolveVercelModel(provider: string, modelId: string, config: ResolvedConfig, fetchImpl?: FetchLike, signal?: AbortSignal, source?: readonly VercelCatalogModel[]): Promise<LlmResolvedModelInfo>;
/** Read AI Gateway credits, Token Pass allowance and 5-hour window state. */
interface VercelCreditWindow {
  limit: string;
  used: string;
  startedAt: string | null;
  resetsAt: string | null;
}
interface VercelTokenPass {
  remaining: string | null;
  resetsAt: string | null;
  window: VercelCreditWindow | null;
}
interface VercelCredits {
  balance: string;
  totalUsed: string;
  tokenPass: VercelTokenPass | null;
}
interface AccountCreditsResult {
  id: string;
  label: string;
  configured: boolean;
  credits?: VercelCredits;
  error?: string;
}
interface VercelCreditsReport {
  accounts: AccountCreditsResult[];
  fetchedAt: number;
  error?: string;
}
type AccountFailureReason = 'auth' | 'rate-limit' | 'quota';
interface VercelAdapterDeps {
  ctx: Context;
  getConfig: () => ResolvedConfig;
  fetchImpl?: FetchLike;
}
declare class VercelAdapter extends LlmAdapter {
  private readonly ctx;
  private readonly getConfig;
  private readonly fetchImpl;
  private catalogCache;
  private readonly accountFailures;
  constructor(deps: VercelAdapterDeps);
  /** Current rotation state for the `/vercel` provider-details command. */
  accountStatus(): Array<{
    id: string;
    label: string;
    cooldownUntil?: number;
    reason?: AccountFailureReason;
  }>;
  /**
   * Team AI Gateway credits and Token Pass windows for each configured account.
   * Failures stay per-account so one bad key does not hide the others.
   */
  accountCredits(): Promise<VercelCreditsReport>;
  private resolveAccountKeys;
  private selectAccount;
  private coolingError;
  providerInfo(provider: string): LlmProviderInfo;
  private catalog;
  listModels(provider: string, signal?: AbortSignal): Promise<readonly LlmModelInfo[]>;
  /** Live catalog rows, including pricing from `/v1/models`, for Host surfaces. */
  modelCatalog(signal?: AbortSignal): Promise<readonly VercelCatalogModel[]>;
  resolveModel(provider: string, model: string, signal?: AbortSignal): Promise<LlmResolvedModelInfo>;
  stream(options: GenerateOptions): AsyncIterable<StreamChunk>;
}
declare const TOKEN_PASS_DASHBOARD_URL = "https://vercel.com/d?to=%2F%5Bteam%5D%2F%7E%2Fai-gateway%2Ftoken-pass";
interface VercelCommandDeps {
  ctx: Context;
  config: () => ResolvedConfig;
  adapter: VercelAdapter;
}
declare function applyCommands(ctx: Context, deps: VercelCommandDeps): void;
interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content?: string | unknown[] | null;
  tool_call_id?: string;
  tool_calls?: unknown[];
  reasoning_content?: string;
}
interface BuildOpenAIMessagesOptions {
  /** One-shot system prompt supplied beside messages. */
  system?: string;
  /** Read one image attachment into a data URL; required when images are present. */
  readImage?: (ref: ImageAttachmentRef) => Promise<string>;
}
interface OpenAITool {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}
/**
 * Convert the harness message history to OpenAI Chat Completions messages.
 * Tool calls without a paired tool result and tool results without a call are
 * dropped together so the wire never contains an orphaned half-pair. Images
 * nested in a tool result are carried in a following user message because the
 * OpenAI `tool` role accepts text only.
 */
declare function messagesToOpenAI(messages: readonly RequestMessage[], options?: BuildOpenAIMessagesOptions): Promise<OpenAIMessage[]>;
/** Convert DSH tool schemas to OpenAI function tools. */
declare function toolsToOpenAI(tools: readonly ToolSchema[] | undefined): OpenAITool[];
interface BuildChatRequestInput {
  model: string;
  messages: readonly RequestMessage[];
  system?: string;
  tools?: readonly ToolSchema[];
  maxTokens?: number;
  temperature?: number;
  stop?: readonly string[];
  reasoningEffort?: ReasoningEffortId;
  zeroDataRetention?: boolean;
  sessionId?: string;
  readImage?: (ref: ImageAttachmentRef) => Promise<string>;
  config: ResolvedConfig;
}
interface ChatRequestBody {
  model: string;
  messages: OpenAIMessage[];
  stream: true;
  stream_options: {
    include_usage: true;
  };
  max_tokens?: number;
  temperature?: number;
  stop?: string[];
  reasoning_effort?: string;
  tools?: unknown[];
  providerOptions?: {
    gateway: {
      order?: string[];
      only?: string[];
      sort?: 'cost' | 'ttft' | 'tps';
      caching?: 'auto';
      sessionId?: string;
      sessionAffinity?: boolean;
      zeroDataRetention?: boolean;
      disallowPromptTraining?: boolean;
      user?: string;
      tags?: string[];
    };
  };
}
declare function buildChatRequestBody(input: BuildChatRequestInput): Promise<ChatRequestBody>;
/**
 * Parse an SSE byte/string stream into JSON events and map them to DSH chunks.
 * Non-data SSE fields (event/id/retry/comments) are ignored; data lines are
 * joined across multi-line events and `[DONE]` terminates the stream.
 */
declare function streamOpenAIChunks(chunks: AsyncIterable<Uint8Array | string>): AsyncGenerator<StreamChunk>;
interface VercelPriceRow {
  id: string;
  name: string;
  featured: boolean;
  input?: string;
  output?: string;
  inputCacheRead?: string;
  inputCacheWrite?: string;
  inputTiers?: VercelPriceTier[];
  outputTiers?: VercelPriceTier[];
  fastInput?: string;
  fastOutput?: string;
  variesByProvider?: boolean;
}
declare function toVercelPriceRow(model: VercelCatalogModel): VercelPriceRow;
declare const name = "llm-vercel";
declare const inject: string[];
declare function apply(ctx: Context, config?: Config): void;
export { Config, DEFAULT_API_BASE, DEFAULT_API_KEY_ENV, DISPLAY_NAME, FALLBACK_API_KEY_ENV, FALLBACK_FEATURED_MODELS, FEATURED_MODEL_IDS, PLUGIN_NAME, PROVIDER, TOKEN_PASS_DASHBOARD_URL, VercelAdapter, apply, applyCommands, buildChatRequestBody, fetchVercelCatalog, inject, listVercelModels, lookupVercelModel, messagesToOpenAI, name, normalizeApiBase, parseVercelCatalog, parseVercelPricing, resolveApiKey, resolveConfig, resolveVercelModel, streamOpenAIChunks, toVercelPriceRow, toolsToOpenAI, zdrModeFor };