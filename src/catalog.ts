/**
 * Vercel AI Gateway model catalog and Token Pass featured-model metadata.
 *
 * The public `GET /v1/models` endpoint requires no authentication and carries
 * context windows, output limits, modalities, reasoning controls and pricing.
 * A static fallback keeps the Token Pass featured models selectable when the
 * catalog cannot be fetched.
 */
import { attributionHeaders, ReasoningEffortId, type LlmModelInfo, type LlmResolvedModelInfo } from '@deepseek-ai/dsh-llm'
import type { ResolvedConfig } from './config.ts'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

export interface VercelCatalogModel {
  id: string
  name: string
  description?: string
  contextWindow?: number
  maxTokens?: number
  inputModalities: readonly ('text' | 'image')[]
  reasoningEfforts: readonly string[]
  featured: boolean
  temperature: boolean
  pricing?: VercelModelPricing
}

export interface VercelPriceTier {
  cost: string
  min?: number
  max?: number
}

export interface VercelPriceRate {
  input?: string
  output?: string
  inputCacheRead?: string
  inputCacheWrite?: string
  inputTiers?: VercelPriceTier[]
  outputTiers?: VercelPriceTier[]
  inputCacheReadTiers?: VercelPriceTier[]
  inputCacheWriteTiers?: VercelPriceTier[]
}

export interface VercelModelPricing extends VercelPriceRate {
  variesByProvider?: boolean
  fast?: VercelPriceRate
  regional?: Record<string, VercelPriceRate>
}

/** Token Pass featured models, in the order shown by the provider. */
export const FEATURED_MODEL_IDS = [
  'moonshotai/kimi-k3',
  'moonshotai/kimi-k3.1-pro',
  'zai/glm-5.3',
  'zai/glm-5.3-flash',
  'zai/glm-5.4',
  'deepseek/deepseek-v4.1-flash',
  'deepseek/deepseek-v4.1-flash-1017',
  'deepseek/deepseek-v4.1-flash-1214',
  'amazon/ergo-1.0',
] as const

const FEATURED_ORDER = new Map(FEATURED_MODEL_IDS.map((id, index) => [id, index]))

/** Static fallback used only when the live catalog cannot be read. */
export const FALLBACK_FEATURED_MODELS: readonly VercelCatalogModel[] = [
  { id: 'moonshotai/kimi-k3', name: 'Kimi K3', contextWindow: 1000000, maxTokens: 131072, inputModalities: ['text', 'image'], reasoningEfforts: ['low', 'high', 'max'], featured: true, temperature: false },
  { id: 'moonshotai/kimi-k3.1-pro', name: 'Kimi K3.1 Pro', contextWindow: 1000000, maxTokens: 131072, inputModalities: ['text', 'image'], reasoningEfforts: ['low', 'high', 'max'], featured: true, temperature: true },
  { id: 'zai/glm-5.3', name: 'GLM 5.3', contextWindow: 1000000, maxTokens: 131072, inputModalities: ['text'], reasoningEfforts: ['low', 'high', 'max'], featured: true, temperature: true },
  { id: 'zai/glm-5.3-flash', name: 'GLM 5.3 Flash', contextWindow: 1000000, maxTokens: 131072, inputModalities: ['text'], reasoningEfforts: ['low', 'high', 'max'], featured: true, temperature: true },
  { id: 'zai/glm-5.4', name: 'GLM 5.4', contextWindow: 1000000, maxTokens: 131072, inputModalities: ['text'], reasoningEfforts: ['low', 'high', 'max'], featured: true, temperature: true },
  { id: 'deepseek/deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash', contextWindow: 1048576, maxTokens: 32768, inputModalities: ['text', 'image'], reasoningEfforts: ['none', 'low', 'high', 'max'], featured: true, temperature: true },
  { id: 'deepseek/deepseek-v4.1-flash-1017', name: 'DeepSeek V4.1 Flash 1017', contextWindow: 1048576, maxTokens: 262144, inputModalities: ['text', 'image'], reasoningEfforts: ['none', 'low', 'high', 'max'], featured: true, temperature: true },
  { id: 'deepseek/deepseek-v4.1-flash-1214', name: 'DeepSeek V4.1 Flash 1214', contextWindow: 1048576, maxTokens: 262144, inputModalities: ['text', 'image'], reasoningEfforts: ['none', 'low', 'high', 'max'], featured: true, temperature: true },
  { id: 'amazon/ergo-1.0', name: 'Amazon Ergo 1.0', contextWindow: 1048576, maxTokens: 131072, inputModalities: ['text'], reasoningEfforts: ['low', 'medium', 'high', 'xhigh', 'max'], featured: true, temperature: true },
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function positiveNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined
}

function priceString(value: unknown): string | undefined {
  if (typeof value === 'string' && value !== '') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return undefined
}

function priceTiers(raw: unknown): VercelPriceTier[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const tiers: VercelPriceTier[] = []
  for (const item of raw) {
    if (!isRecord(item)) continue
    const cost = priceString(item.cost)
    if (cost === undefined) continue
    const tier: VercelPriceTier = { cost }
    if (typeof item.min === 'number' && Number.isFinite(item.min)) tier.min = item.min
    if (typeof item.max === 'number' && Number.isFinite(item.max)) tier.max = item.max
    tiers.push(tier)
  }
  return tiers.length > 0 ? tiers : undefined
}

function parsePriceRate(raw: unknown): VercelPriceRate | undefined {
  if (!isRecord(raw)) return undefined
  const rate: VercelPriceRate = {}
  const input = priceString(raw.input)
  const output = priceString(raw.output)
  const cacheRead = priceString(raw.input_cache_read)
  const cacheWrite = priceString(raw.input_cache_write)
  if (input !== undefined) rate.input = input
  if (output !== undefined) rate.output = output
  if (cacheRead !== undefined) rate.inputCacheRead = cacheRead
  if (cacheWrite !== undefined) rate.inputCacheWrite = cacheWrite
  const inputTiers = priceTiers(raw.input_tiers)
  const outputTiers = priceTiers(raw.output_tiers)
  const cacheReadTiers = priceTiers(raw.input_cache_read_tiers)
  const cacheWriteTiers = priceTiers(raw.input_cache_write_tiers)
  if (inputTiers !== undefined) rate.inputTiers = inputTiers
  if (outputTiers !== undefined) rate.outputTiers = outputTiers
  if (cacheReadTiers !== undefined) rate.inputCacheReadTiers = cacheReadTiers
  if (cacheWriteTiers !== undefined) rate.inputCacheWriteTiers = cacheWriteTiers
  return Object.keys(rate).length > 0 ? rate : undefined
}

/** Normalize the `/v1/models` pricing block (USD per token, as decimal strings). */
export function parseVercelPricing(raw: unknown): VercelModelPricing | undefined {
  if (!isRecord(raw)) return undefined
  const pricing: VercelModelPricing = { ...(parsePriceRate(raw) ?? {}) }
  if (raw.varies_by_provider === true) pricing.variesByProvider = true
  const fast = parsePriceRate(raw.fast)
  if (fast !== undefined) pricing.fast = fast
  if (isRecord(raw.regional)) {
    const regional: Record<string, VercelPriceRate> = {}
    for (const [region, value] of Object.entries(raw.regional)) {
      const rate = parsePriceRate(value)
      if (rate !== undefined) regional[region] = rate
    }
    if (Object.keys(regional).length > 0) pricing.regional = regional
  }
  return Object.keys(pricing).length > 0 ? pricing : undefined
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item !== '') : []
}

function reasoningEfforts(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const efforts: string[] = []
  const seen = new Set<string>()
  for (const option of raw) {
    if (!isRecord(option) || option.type !== 'effort' || !Array.isArray(option.values)) continue
    for (const value of option.values) {
      if (typeof value === 'string' && value !== '' && !seen.has(value)) {
        seen.add(value)
        efforts.push(value)
      }
    }
  }
  return efforts
}

/** Normalize one `/v1/models` payload into provider-agnostic language models. */
export function parseVercelCatalog(payload: unknown): VercelCatalogModel[] {
  if (!isRecord(payload) || !Array.isArray(payload.data)) return []
  const out: VercelCatalogModel[] = []
  for (const raw of payload.data) {
    if (!isRecord(raw) || typeof raw.id !== 'string' || raw.id === '') continue
    if (raw.type !== undefined && raw.type !== 'language') continue
    const modalities = isRecord(raw.modalities) ? raw.modalities : undefined
    const inputs = stringList(modalities?.input)
    const outputs = stringList(modalities?.output)
    if (outputs.length > 0 && !outputs.includes('text')) continue
    const id = raw.id
    const name = typeof raw.name === 'string' && raw.name.trim() !== '' ? raw.name.trim() : id
    const contextWindow = positiveNumber(raw.context_window)
    const maxTokens = positiveNumber(raw.max_tokens)
    const pricing = parseVercelPricing(raw.pricing)
    const featured = FEATURED_ORDER.has(id as (typeof FEATURED_MODEL_IDS)[number])
    out.push({
      id,
      name,
      ...(featured ? { description: 'Token Pass featured model' } : {}),
      ...(contextWindow === undefined ? {} : { contextWindow }),
      ...(maxTokens === undefined ? {} : { maxTokens }),
      inputModalities: inputs.includes('image') ? ['text', 'image'] : ['text'],
      reasoningEfforts: reasoningEfforts(raw.reasoning_options),
      featured,
      temperature: raw.temperature !== false,
      ...(pricing === undefined ? {} : { pricing }),
    })
  }
  return out
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

async function fetchVercelCatalogPayload(
  config: ResolvedConfig,
  fetchImpl: FetchLike = fetch,
  signal?: AbortSignal,
): Promise<unknown> {
  const controller = new AbortController()
  const timeoutMs = Math.min(config.requestTimeoutMs, 30_000)
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const combined = signal === undefined ? controller.signal : AbortSignal.any([signal, controller.signal])
  try {
    const response = await fetchImpl(`${config.apiBase}/models`, {
      method: 'GET',
      headers: {
        accept: 'application/json',
        ...attributionHeaders(),
      },
      signal: combined,
    })
    if (!response.ok) throw new Error(`Vercel AI Gateway catalog returned HTTP ${response.status}`)
    return await response.json()
  } finally {
    clearTimeout(timer)
  }
}

/** Fetch the public Vercel AI Gateway model catalog. */
export async function fetchVercelCatalog(
  config: ResolvedConfig,
  fetchImpl: FetchLike = fetch,
  signal?: AbortSignal,
): Promise<VercelCatalogModel[]> {
  return parseVercelCatalog(await fetchVercelCatalogPayload(config, fetchImpl, signal))
}

function cachePathFor(path: string): string {
  if (path === '~') return homedir()
  return path.startsWith('~/') ? join(homedir(), path.slice(2)) : path
}

async function writeCatalogCache(config: ResolvedConfig, payload: unknown): Promise<void> {
  if (config.modelsCachePath === undefined) return
  const target = cachePathFor(config.modelsCachePath)
  const temporary = `${target}.${process.pid}.${Date.now()}.tmp`
  try {
    await mkdir(dirname(target), { recursive: true })
    await writeFile(temporary, `${JSON.stringify({ version: 1, apiBase: config.apiBase, savedAt: new Date().toISOString(), payload })}\n`, 'utf8')
    await rename(temporary, target)
  } catch {
    // The catalog cache is an optional offline fallback; a write failure must not fail the live read.
  }
}

async function readCatalogCache(config: ResolvedConfig): Promise<VercelCatalogModel[]> {
  if (config.modelsCachePath === undefined) return []
  try {
    const parsed: unknown = JSON.parse(await readFile(cachePathFor(config.modelsCachePath), 'utf8'))
    if (!isRecord(parsed) || parsed.version !== 1 || parsed.apiBase !== config.apiBase) return []
    return parseVercelCatalog(parsed.payload)
  } catch {
    return []
  }
}

export async function loadVercelCatalog(config: ResolvedConfig, fetchImpl?: FetchLike, signal?: AbortSignal): Promise<VercelCatalogModel[]> {
  try {
    const payload = await fetchVercelCatalogPayload(config, fetchImpl, signal)
    const live = parseVercelCatalog(payload)
    if (live.length > 0) {
      await writeCatalogCache(config, payload)
      return live
    }
  } catch {
    // Fall through to the disk cache and then the static featured-model snapshot.
  }
  const cached = await readCatalogCache(config)
  if (cached.length > 0) return cached
  return [...FALLBACK_FEATURED_MODELS]
}

function applyOverrides(model: VercelCatalogModel, config: ResolvedConfig): VercelCatalogModel {
  const contextWindow = config.contextWindowOverrides[model.id] ?? config.contextWindow ?? model.contextWindow
  const name = config.modelNames[model.id] ?? model.name
  return {
    ...model,
    name,
    ...(contextWindow === undefined ? {} : { contextWindow }),
  }
}

function formatContext(contextWindow: number): string {
  if (contextWindow >= 1_000_000) return `${Number((contextWindow / 1_000_000).toFixed(2))}M`
  if (contextWindow >= 1_000) return `${Number((contextWindow / 1_000).toFixed(1))}K`
  return String(contextWindow)
}

function toInfo(provider: string, model: VercelCatalogModel): LlmModelInfo {
  const description = model.featured
    ? model.contextWindow === undefined
      ? 'Token Pass featured model'
      : `Token Pass featured model · ${formatContext(model.contextWindow)} context`
    : model.description
  return {
    provider,
    id: model.id,
    name: model.name,
    ...(description === undefined ? {} : { description }),
    inputModalities: model.inputModalities,
    ...(model.featured ? { badge: { text: { en: 'Token Pass' }, tone: 'info' as const } } : {}),
  }
}

/** Look up one normalized model entry (full catalog, including non-featured models). */
export async function lookupVercelModel(
  config: ResolvedConfig,
  modelId: string,
  fetchImpl?: FetchLike,
  signal?: AbortSignal,
  source?: readonly VercelCatalogModel[],
): Promise<VercelCatalogModel | undefined> {
  const catalog = (source ?? await loadVercelCatalog(config, fetchImpl, signal)).map((model) => applyOverrides(model, config))
  return catalog.find((model) => model.id === modelId)
}

/** List selectable models for the provider route. */
export async function listVercelModels(
  provider: string,
  config: ResolvedConfig,
  fetchImpl?: FetchLike,
  signal?: AbortSignal,
  source?: readonly VercelCatalogModel[],
): Promise<readonly LlmModelInfo[]> {
  const catalog = (source ?? await loadVercelCatalog(config, fetchImpl, signal)).map((model) => applyOverrides(model, config))
  const selected = config.visibleModels.length > 0
    ? catalog.filter((model) => config.visibleModels.includes(model.id))
    : config.featuredModelsOnly
      ? catalog.filter((model) => model.featured)
      : catalog
  const sorted = [...selected]
  if (config.visibleModels.length === 0 && config.featuredModelsOnly) {
    sorted.sort((a, b) => {
      const ai = FEATURED_ORDER.get(a.id as (typeof FEATURED_MODEL_IDS)[number]) ?? Number.MAX_SAFE_INTEGER
      const bi = FEATURED_ORDER.get(b.id as (typeof FEATURED_MODEL_IDS)[number]) ?? Number.MAX_SAFE_INTEGER
      return ai - bi
    })
  }
  return sorted.map((model) => toInfo(provider, model))
}

/** Resolve exact metadata for one model, including featured models outside a filtered picker. */
export async function resolveVercelModel(
  provider: string,
  modelId: string,
  config: ResolvedConfig,
  fetchImpl?: FetchLike,
  signal?: AbortSignal,
  source?: readonly VercelCatalogModel[],
): Promise<LlmResolvedModelInfo> {
  const catalog = (source ?? await loadVercelCatalog(config, fetchImpl, signal)).map((model) => applyOverrides(model, config))
  const entry = catalog.find((model) => model.id === modelId)
  if (entry === undefined) {
    return { provider, id: modelId, name: config.modelNames[modelId] ?? modelId, inputModalities: ['text'] }
  }
  const maxTokens = config.maxOutputTokens === undefined
    ? entry.maxTokens
    : entry.maxTokens === undefined
      ? config.maxOutputTokens
      : Math.min(entry.maxTokens, config.maxOutputTokens)
  const efforts = entry.reasoningEfforts
  return {
    ...toInfo(provider, entry),
    toolUpdate: 'addition-only' as const,
    ...(entry.contextWindow === undefined ? {} : { context: { contextWindow: entry.contextWindow } }),
    ...(maxTokens === undefined ? {} : { defaultMaxTokens: maxTokens }),
    ...(efforts.length === 0
      ? {}
      : { reasoning: { efforts: efforts.map((effort) => ({ id: ReasoningEffortId(effort), name: effort })) } }),
  }
}
