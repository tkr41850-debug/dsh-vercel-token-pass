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

export interface Config {
  /** Credential reference resolved per request; defaults to AI_GATEWAY_API_KEY. */
  apiKeyEnv?: string
  /** Literal API key override (composition config only), takes precedence over apiKeyEnv. */
  apiKey?: string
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
  /** Require zero-data-retention providers for chat requests; defaults to false. */
  zdr?: boolean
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
  apiBase: z.string(),
  featuredModelsOnly: z.boolean(),
  visibleModels: z.array(z.string()),
  modelNames: z.dict(z.string()),
  contextWindow: z.number().min(1).max(MAX_CONTEXT_WINDOW).step(1),
  contextWindowOverrides: z.dict(z.number().min(1).max(MAX_CONTEXT_WINDOW).step(1)),
  maxOutputTokens: z.number().min(1).max(MAX_OUTPUT_TOKENS).step(1),
  providerOrder: z.array(z.string()),
  providerOnly: z.array(z.string()),
  zdr: z.boolean(),
  zdrOverrides: z.dict(z.boolean()),
  requestTimeoutMs: z.number().min(1).max(MAX_TIMER_DELAY_MS),
  streamIdleTimeoutMs: z.number().min(1).max(MAX_TIMER_DELAY_MS),
  modelsCachePath: z.string(),
}, ['apiKey']))

export interface ResolvedConfig {
  apiKeyEnv: string
  apiKey?: string
  apiBase: string
  featuredModelsOnly: boolean
  visibleModels: readonly string[]
  modelNames: Readonly<Record<string, string>>
  contextWindow?: number
  contextWindowOverrides: Readonly<Record<string, number>>
  maxOutputTokens?: number
  providerOrder: readonly string[]
  providerOnly: readonly string[]
  zdr: boolean
  zdrOverrides: Readonly<Record<string, boolean>>
  requestTimeoutMs: number
  streamIdleTimeoutMs: number
  modelsCachePath?: string
}

function positiveInt(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : undefined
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
  const contextWindow = positiveInt(config.contextWindow)
  const maxOutputTokens = positiveInt(config.maxOutputTokens)
  return {
    apiKeyEnv,
    ...(apiKey === undefined ? {} : { apiKey }),
    apiBase: normalizeApiBase(config.apiBase),
    featuredModelsOnly: config.featuredModelsOnly !== false,
    visibleModels: readStringList(config.visibleModels),
    modelNames: readStringMap(config.modelNames),
    ...(contextWindow === undefined || contextWindow > MAX_CONTEXT_WINDOW ? {} : { contextWindow }),
    contextWindowOverrides: readNumberMap(config.contextWindowOverrides, MAX_CONTEXT_WINDOW),
    ...(maxOutputTokens === undefined || maxOutputTokens > MAX_OUTPUT_TOKENS ? {} : { maxOutputTokens }),
    providerOrder: readStringList(config.providerOrder),
    providerOnly: readStringList(config.providerOnly),
    zdr: config.zdr === true,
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
export async function resolveApiKey(
  ctx: CredentialContext,
  config: ResolvedConfig,
): Promise<string> {
  if (config.apiKey !== undefined) return config.apiKey
  const refs: string[] = []
  for (const name of [config.apiKeyEnv, DEFAULT_API_KEY_ENV, FALLBACK_API_KEY_ENV]) {
    if (name.trim() !== '' && !refs.includes(name)) refs.push(name)
  }
  for (const name of refs) {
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
    if (typeof ambient === 'string' && ambient.trim() !== '') return ambient.trim()
  }
  throw new LlmError(
    `Missing Vercel AI Gateway credential. Set ${config.apiKeyEnv} (or VERCEL_OIDC_TOKEN), or configure apiKey.`,
    'MISSING_CREDENTIAL',
  )
}
