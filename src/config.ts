/**
 * Configuration and credential resolution for the Vercel AI Gateway
 * (Token Pass) provider.
 */
import z from '@deepseek-ai/schemastery'
import { credentialRef, type CredentialProvider } from '@deepseek-ai/dsh-credentials'
import { LlmError } from '@deepseek-ai/dsh-llm'
import { markVolatileFields, unwrapVolatileConfig } from './config-volatile.ts'

export const PROVIDER = 'vercel'
export const PLUGIN_NAME = 'llm-vercel'
export const DISPLAY_NAME = 'Vercel AI Gateway'
export const DEFAULT_API_KEY_ENV = 'AI_GATEWAY_API_KEY'
export const FALLBACK_API_KEY_ENV = 'VERCEL_OIDC_TOKEN'
export const DEFAULT_API_BASE = 'https://ai-gateway.vercel.sh/v1'
export const DEFAULT_REQUEST_TIMEOUT_MS = 300_000
export const DEFAULT_STREAM_IDLE_TIMEOUT_MS = 300_000
export const MAX_TIMER_DELAY_MS = 2_147_483_647
export const MAX_CONTEXT_WINDOW = 10_000_000
export const MAX_OUTPUT_TOKENS = 1_000_000

export interface AccountConfig {
  /** Human-readable label for this credential. */
  label?: string
  /** Credential reference for this account; defaults to a positional id when omitted. */
  apiKeyEnv?: string
  /** Literal secret for composition-only configuration. */
  apiKey?: string
}

export interface ModelAccountRuleConfig {
  /** Catalog model ids served from this account while it is usable. */
  models: string[]
  /** Account id (usually its apiKeyEnv reference), label, or "default". */
  account: string
}

export interface ResolvedAccount {
  id: string
  label: string
  apiKeyEnv?: string
  apiKey?: string
  /** Only the default account falls back to AI_GATEWAY_API_KEY/VERCEL_OIDC_TOKEN. */
  allowFallback: boolean
}

export interface ResolvedModelAccountRule {
  models: readonly string[]
  account: string
}

export interface Config {
  /** Credential reference resolved per request; defaults to AI_GATEWAY_API_KEY. */
  apiKeyEnv?: string
  /** Literal API key override (composition config only), takes precedence over apiKeyEnv. */
  apiKey?: string
  /** Additional credentials rotated after the default account when a key is rejected. */
  accounts?: AccountConfig[]
  /** Preferred account id; requests fall back to other accounts while it is cooling down. */
  activeAccount?: string
  /** Per-model account assignments; first matching rule wins while its account is usable. */
  modelAccountRules?: ModelAccountRuleConfig[]
  /** Base URL for Vercel AI Gateway; defaults to https://ai-gateway.vercel.sh/v1. */
  apiBase?: string
  /** Show only Token Pass featured models; defaults to true unless visibleModels is set. */
  featuredModelsOnly?: boolean
  /** Optional explicit picker allowlist; unset means use featuredModelsOnly. */
  visibleModels?: string[]
  /** Optional display-name overrides keyed by catalog model id. */
  modelNames?: Record<string, string>
  /** Global context-window override for every catalog model. */
  contextWindow?: number
  /** Per-model context-window overrides keyed by catalog model id. */
  contextWindowOverrides?: Record<string, number>
  /** Upper bound on output tokens; defaults to the model's published max_tokens. */
  maxOutputTokens?: number
  /** Optional AI Gateway provider order (`providerOptions.gateway.order`). */
  providerOrder?: string[]
  /** Optional AI Gateway provider restriction (`providerOptions.gateway.only`). */
  providerOnly?: string[]
  /** Optional AI Gateway provider sort metric (`providerOptions.gateway.sort`). */
  providerSort?: 'cost' | 'ttft' | 'tps'
  /** Keep a conversation pinned to its cache provider; defaults to true. */
  sessionAffinity?: boolean
  /** Optional AI Gateway automatic caching mode (`providerOptions.gateway.caching`). */
  caching?: 'auto'
  /** Reporting user attached to gateway requests. */
  reportingUser?: string
  /** Reporting tags attached to gateway requests (up to 10). */
  reportingTags?: string[]
  /** Require zero-data-retention providers for chat requests; defaults to false. */
  zdr?: boolean
  /** Restrict chat requests to providers that do not train on prompt data; defaults to false. */
  disallowPromptTraining?: boolean
  /** Per-model ZDR exceptions; only `false` exempts a model while zdr is on. */
  zdrOverrides?: Record<string, boolean>
  /** Milliseconds to wait for response headers; defaults to 300s. */
  requestTimeoutMs?: number
  /** Milliseconds without a stream chunk before treating the connection as dead; defaults to 300s. */
  streamIdleTimeoutMs?: number
  /** Optional path for a disk cache of the public model catalog. */
  modelsCachePath?: string
}

export const Config: z<Config> = z.object(markVolatileFields({
  apiKeyEnv: z.string().role('credential-ref').default(DEFAULT_API_KEY_ENV),
  apiKey: z.string().role('secret'),
  accounts: z.array(z.object({ label: z.string(), apiKeyEnv: z.string().role('credential-ref'), apiKey: z.string().role('secret') })),
  activeAccount: z.string(),
  modelAccountRules: z.array(z.object({ models: z.array(z.string()), account: z.string() })),
  apiBase: z.string(),
  featuredModelsOnly: z.boolean(),
  visibleModels: z.array(z.string()),
  modelNames: z.dict(z.string()),
  contextWindow: z.number().min(1).max(MAX_CONTEXT_WINDOW).step(1),
  contextWindowOverrides: z.dict(z.number().min(1).max(MAX_CONTEXT_WINDOW).step(1)),
  maxOutputTokens: z.number().min(1).max(MAX_OUTPUT_TOKENS).step(1),
  providerOrder: z.array(z.string()),
  providerOnly: z.array(z.string()),
  providerSort: z.union(['cost', 'ttft', 'tps'] as const),
  sessionAffinity: z.boolean(),
  caching: z.union(['auto'] as const),
  reportingUser: z.string(),
  reportingTags: z.array(z.string()),
  zdr: z.boolean(),
  disallowPromptTraining: z.boolean(),
  zdrOverrides: z.dict(z.boolean()),
  requestTimeoutMs: z.number().min(1).max(MAX_TIMER_DELAY_MS),
  streamIdleTimeoutMs: z.number().min(1).max(MAX_TIMER_DELAY_MS),
  modelsCachePath: z.string(),
}, ['apiKey']))

export interface ResolvedConfig {
  apiKeyEnv: string
  apiKey?: string
  accounts: readonly ResolvedAccount[]
  activeAccount?: string
  modelAccountRules: readonly ResolvedModelAccountRule[]
  apiBase: string
  featuredModelsOnly: boolean
  visibleModels: readonly string[]
  modelNames: Readonly<Record<string, string>>
  contextWindow?: number
  contextWindowOverrides: Readonly<Record<string, number>>
  maxOutputTokens?: number
  providerOrder: readonly string[]
  providerOnly: readonly string[]
  providerSort?: 'cost' | 'ttft' | 'tps'
  sessionAffinity: boolean
  caching?: 'auto'
  reportingUser?: string
  reportingTags: readonly string[]
  zdr: boolean
  disallowPromptTraining: boolean
  zdrOverrides: Readonly<Record<string, boolean>>
  requestTimeoutMs: number
  streamIdleTimeoutMs: number
  modelsCachePath?: string
}

function positiveInt(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : undefined
}

function cleanString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
}

function resolveAccounts(config: Config, apiKeyEnv: string, apiKey: string | undefined): ResolvedAccount[] {
  const accounts: ResolvedAccount[] = [{
    id: 'default',
    label: 'Default',
    apiKeyEnv,
    ...(apiKey === undefined ? {} : { apiKey }),
    allowFallback: true,
  }]
  const seen = new Set<string>(['default'])
  const raw = Array.isArray(config.accounts) ? config.accounts : []
  for (const [index, entry] of raw.entries()) {
    if (typeof entry !== 'object' || entry === null) continue
    const label = cleanString(entry.label) ?? `Account ${index + 2}`
    const ref = cleanString(entry.apiKeyEnv)
    const literal = cleanString(entry.apiKey)
    if (ref === undefined && literal === undefined) continue
    const id = ref ?? `account-${index + 2}`
    if (seen.has(id)) continue
    seen.add(id)
    accounts.push({
      id,
      label,
      ...(ref === undefined ? {} : { apiKeyEnv: ref }),
      ...(literal === undefined ? {} : { apiKey: literal }),
      allowFallback: false,
    })
  }
  return accounts
}

function resolveAccountReference(accounts: readonly ResolvedAccount[], raw: unknown): string | undefined {
  const value = cleanString(raw)
  if (value === undefined) return undefined
  const match = accounts.find((account) => account.id === value || account.apiKeyEnv === value || account.label === value)
  return match?.id
}

function resolveModelAccountRules(accounts: readonly ResolvedAccount[], raw: unknown): ResolvedModelAccountRule[] {
  if (!Array.isArray(raw)) return []
  const rules: ResolvedModelAccountRule[] = []
  for (const rule of raw) {
    if (typeof rule !== 'object' || rule === null) continue
    const models = readStringList((rule as { models?: unknown }).models)
    const account = resolveAccountReference(accounts, (rule as { account?: unknown }).account)
    if (models.length > 0 && account !== undefined) rules.push({ models, account })
  }
  return rules
}

function readBooleanMap(value: unknown): Record<string, boolean> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {}
  const out: Record<string, boolean> = {}
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'boolean') out[key] = item
  }
  return out
}

function readStringMap(value: unknown): Record<string, string> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {}
  const out: Record<string, string> = {}
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'string' && item.length > 0) out[key] = item
  }
  return out
}

function readNumberMap(value: unknown, max: number): Record<string, number> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {}
  const out: Record<string, number> = {}
  for (const [key, item] of Object.entries(value)) {
    const n = positiveInt(item)
    if (n !== undefined && n <= max) out[key] = n
  }
  return out
}

function readStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item.trim() !== '').map((item) => item.trim())
}

/** Normalize an AI Gateway base URL to an absolute API root ending in /v1. */
export function normalizeApiBase(raw: string | undefined): string {
  const input = (raw ?? DEFAULT_API_BASE).trim()
  let url: URL
  try {
    url = new URL(input)
  } catch {
    throw new LlmError(`Invalid Vercel AI Gateway apiBase: ${input}`, 'INVALID_CONFIG')
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new LlmError(`Vercel AI Gateway apiBase must use http or https: ${input}`, 'INVALID_CONFIG')
  }
  if (url.username !== '' || url.password !== '') {
    throw new LlmError('Vercel AI Gateway apiBase must not include credentials; use apiKey/apiKeyEnv', 'INVALID_CONFIG')
  }
  url.search = ''
  url.hash = ''
  let path = url.pathname.replace(/\/+$/, '')
  path = path.replace(/\/(?:chat\/completions|models|messages)$/, '')
  if (!/\/v1$/.test(path)) path = `${path}/v1`
  url.pathname = path || '/v1'
  return url.toString().replace(/\/+$/, '')
}

export function resolveConfig(input: Config = {}): ResolvedConfig {
  const config = unwrapVolatileConfig(input)
  const apiKeyEnv = typeof config.apiKeyEnv === 'string' && config.apiKeyEnv.trim() !== ''
    ? config.apiKeyEnv.trim()
    : DEFAULT_API_KEY_ENV
  const apiKey = typeof config.apiKey === 'string' && config.apiKey.trim() !== '' ? config.apiKey.trim() : undefined
  const accounts = resolveAccounts(config, apiKeyEnv, apiKey)
  const activeAccount = resolveAccountReference(accounts, config.activeAccount)
  const contextWindow = positiveInt(config.contextWindow)
  const maxOutputTokens = positiveInt(config.maxOutputTokens)
  return {
    apiKeyEnv,
    ...(apiKey === undefined ? {} : { apiKey }),
    accounts,
    ...(activeAccount === undefined ? {} : { activeAccount }),
    modelAccountRules: resolveModelAccountRules(accounts, config.modelAccountRules),
    apiBase: normalizeApiBase(config.apiBase),
    featuredModelsOnly: config.featuredModelsOnly !== false,
    visibleModels: readStringList(config.visibleModels),
    modelNames: readStringMap(config.modelNames),
    ...(contextWindow === undefined || contextWindow > MAX_CONTEXT_WINDOW ? {} : { contextWindow }),
    contextWindowOverrides: readNumberMap(config.contextWindowOverrides, MAX_CONTEXT_WINDOW),
    ...(maxOutputTokens === undefined || maxOutputTokens > MAX_OUTPUT_TOKENS ? {} : { maxOutputTokens }),
    providerOrder: readStringList(config.providerOrder),
    providerOnly: readStringList(config.providerOnly),
    ...(config.providerSort === 'cost' || config.providerSort === 'ttft' || config.providerSort === 'tps'
      ? { providerSort: config.providerSort }
      : {}),
    sessionAffinity: config.sessionAffinity !== false,
    ...(config.caching === 'auto' ? { caching: 'auto' as const } : {}),
    ...(typeof config.reportingUser === 'string' && config.reportingUser.trim() !== ''
      ? { reportingUser: config.reportingUser.trim() }
      : {}),
    reportingTags: readStringList(config.reportingTags).slice(0, 10),
    zdr: config.zdr === true,
    disallowPromptTraining: config.disallowPromptTraining === true,
    zdrOverrides: readBooleanMap(config.zdrOverrides),
    requestTimeoutMs: positiveInt(config.requestTimeoutMs) ?? DEFAULT_REQUEST_TIMEOUT_MS,
    streamIdleTimeoutMs: positiveInt(config.streamIdleTimeoutMs) ?? DEFAULT_STREAM_IDLE_TIMEOUT_MS,
    ...(typeof config.modelsCachePath === 'string' && config.modelsCachePath.trim() !== ''
      ? { modelsCachePath: config.modelsCachePath.trim() }
      : {}),
  }
}

/** Effective ZDR decision for one model: on, off, or exempted by a per-model override. */
export function zdrModeFor(config: ResolvedConfig, modelId: string): 'on' | 'off' | 'exempt' {
  if (!config.zdr) return 'off'
  return config.zdrOverrides[modelId] === false ? 'exempt' : 'on'
}

export interface CredentialContext {
  get(name: 'credentials'): CredentialProvider | undefined
}

/**
 * Resolve the AI Gateway credential for one request. Supports a literal config
 * key, the configured credential reference (default AI_GATEWAY_API_KEY), and
 * VERCEL_OIDC_TOKEN as a fallback. Re-resolved per request so credential-store
 * and environment changes reach the next call without a restart.
 */
async function resolveCredentialRef(ctx: CredentialContext, name: string): Promise<string | undefined> {
  let credentials: CredentialProvider | undefined
  try {
    credentials = ctx.get('credentials')
  } catch {
    credentials = undefined
  }
  if (credentials !== undefined) {
    try {
      const resolved = await credentials.resolve(credentialRef(name))
      if (resolved !== undefined && resolved.value.trim() !== '') return resolved.value.trim()
    } catch {
      // Fall through to the process environment for this reference.
    }
  }
  const ambient = process.env[name]
  return typeof ambient === 'string' && ambient.trim() !== '' ? ambient.trim() : undefined
}

/** Resolve one configured account's key. Explicit accounts never inherit the default env fallbacks. */
export async function resolveAccountKey(
  ctx: CredentialContext,
  config: ResolvedConfig,
  account: ResolvedAccount,
): Promise<string | undefined> {
  if (account.apiKey !== undefined) return account.apiKey
  const names: string[] = []
  const candidates = account.allowFallback
    ? [account.apiKeyEnv ?? config.apiKeyEnv, DEFAULT_API_KEY_ENV, FALLBACK_API_KEY_ENV]
    : [account.apiKeyEnv]
  for (const name of candidates) {
    if (name === undefined) continue
    const trimmed = name.trim()
    if (trimmed !== '' && !names.includes(trimmed)) names.push(trimmed)
  }
  for (const name of names) {
    const value = await resolveCredentialRef(ctx, name)
    if (value !== undefined) return value
  }
  return undefined
}

/** Resolve the default credential; kept for callers that only need one key. */
export async function resolveApiKey(
  ctx: CredentialContext,
  config: ResolvedConfig,
): Promise<string> {
  const account = config.accounts.find((entry) => entry.id === 'default') ?? {
    id: 'default',
    label: 'Default',
    apiKeyEnv: config.apiKeyEnv,
    ...(config.apiKey === undefined ? {} : { apiKey: config.apiKey }),
    allowFallback: true,
  }
  const key = await resolveAccountKey(ctx, config, account)
  if (key !== undefined) return key
  throw new LlmError(
    `Missing Vercel AI Gateway credential. Set ${config.apiKeyEnv} (or VERCEL_OIDC_TOKEN), or configure apiKey.`,
    'MISSING_CREDENTIAL',
  )
}
