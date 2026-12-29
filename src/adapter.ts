/**
 * DeepSeek Harness LLM adapter for Vercel AI Gateway (Token Pass).
 */
import type { Context } from '@deepseek-ai/cordis'
import {
  LlmAdapter,
  LlmError,
  isContextWindowExceededError,
  isQuotaExceededError,
  attributionHeaders,
  type GenerateOptions,
  type LlmModelInfo,
  type LlmProviderInfo,
  type LlmResolvedModelInfo,
  type StreamChunk,
} from '@deepseek-ai/dsh-llm'
import type { AttachmentStore, ImageAttachmentRef, ImageRequestTarget } from '@deepseek-ai/dsh-attachment'
import { resolveAccountKey, zdrModeFor, type ResolvedAccount, type ResolvedConfig } from './config.ts'
import { loadVercelCatalog, lookupVercelModel, listVercelModels, resolveVercelModel, type FetchLike, type VercelCatalogModel } from './catalog.ts'
import { buildChatRequestBody } from './request.ts'
import { streamOpenAIChunks } from './stream.ts'
import { fetchVercelCredits, type VercelCreditsReport } from './credits.ts'

const MAX_REQUEST_IMAGE_LONG_EDGE = 1568
const MAX_REQUEST_IMAGE_BYTES = 1024 * 1024

function requestImageTarget(ref: ImageAttachmentRef): ImageRequestTarget {
  const width = Number.isFinite(ref.width) && ref.width > 0 ? ref.width : 1
  const height = Number.isFinite(ref.height) && ref.height > 0 ? ref.height : 1
  const scale = Math.min(1, MAX_REQUEST_IMAGE_LONG_EDGE / Math.max(width, height))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    maxImageBytes: MAX_REQUEST_IMAGE_BYTES,
    imageTargetBytes: MAX_REQUEST_IMAGE_BYTES,
  }
}

async function imageDataUrl(
  attachments: AttachmentStore,
  ref: ImageAttachmentRef,
  signal: AbortSignal | undefined,
): Promise<string> {
  const version = await attachments.readImageRequest(ref, requestImageTarget(ref), signal)
  return `data:${version.mediaType};base64,${Buffer.from(version.data).toString('base64')}`
}

function parseRetryAfter(headers: Headers): number | undefined {
  const raw = headers.get('retry-after')
  if (raw === null || raw.trim() === '') return undefined
  const seconds = Number(raw)
  if (Number.isFinite(seconds) && seconds > 0) return Math.round(seconds * 1000)
  const at = Date.parse(raw)
  if (Number.isFinite(at)) {
    const delta = at - Date.now()
    if (delta > 0) return delta
  }
  return undefined
}

function errorDetail(body: string): string {
  const trimmed = body.trim()
  if (trimmed === '') return ''
  try {
    const parsed: unknown = JSON.parse(trimmed)
    if (typeof parsed === 'object' && parsed !== null) {
      const record = parsed as Record<string, unknown>
      const error = record.error
      if (typeof error === 'string') return error
      if (typeof error === 'object' && error !== null && typeof (error as { message?: unknown }).message === 'string') {
        const message = (error as { message: string }).message
        const type = (error as { type?: unknown }).type
        return typeof type === 'string' && type !== '' ? `${type}: ${message}` : message
      }
      if (typeof record.message === 'string') return record.message
    }
  } catch {
    // Fall through to the raw body.
  }
  return trimmed.slice(0, 4000)
}

function httpError(status: number, body: string, headers: Headers): LlmError {
  const detail = errorDetail(body)
  const text = `${status} ${detail}`.toLowerCase()
  if (/no[_-]?zdr[_-]?providers[_-]?available|no zdr.*providers.*available|zero data retention.*(?:no|not).*provider/.test(text)) {
    return new LlmError(
      'Vercel AI Gateway could not satisfy zero data retention (ZDR) for this model: no ZDR-capable provider is available. '
      + 'Set zdr: false, add this model to zdrOverrides with false, or choose a ZDR-supported model.',
      'INVALID_REQUEST',
      { status },
    )
  }
  if ((status === 400 || status === 403 || status === 422) && /zero[ _-]?data[ _-]?retention|\bzdr\b/.test(text)) {
    return new LlmError(
      'Vercel AI Gateway rejected this request under Zero Data Retention (ZDR). '
      + 'Enable team-wide ZDR in AI Gateway Settings or use a ZDR-eligible credential/model; '
      + 'set zdr: false or exempt the model via zdrOverrides to disable the per-request flag.',
      'INVALID_REQUEST',
      { status },
    )
  }
  let code: 'AUTH' | 'RATE_LIMIT' | 'QUOTA' | 'SERVER' | 'TIMEOUT' | 'CONTEXT_WINDOW_EXCEEDED' | 'INVALID_REQUEST' | 'UNKNOWN_MODEL' | 'UNKNOWN' = 'UNKNOWN'
  if (status === 401) code = 'AUTH'
  else if (status === 403) code = isQuotaExceededError(text) || /token pass|credit|allowance|billing|budget/.test(text) ? 'QUOTA' : 'AUTH'
  else if (status === 429) code = isQuotaExceededError(text) ? 'QUOTA' : 'RATE_LIMIT'
  else if (status === 402) code = 'QUOTA'
  else if (status === 400) code = isContextWindowExceededError(text) ? 'CONTEXT_WINDOW_EXCEEDED' : 'INVALID_REQUEST'
  else if (status === 404) code = /model/.test(text) ? 'UNKNOWN_MODEL' : 'INVALID_REQUEST'
  else if (status === 408 || status === 504) code = 'TIMEOUT'
  else if (status >= 500) code = 'SERVER'
  const message = detail === ''
    ? `Vercel AI Gateway returned HTTP ${status}`
    : `Vercel AI Gateway returned HTTP ${status}: ${detail}`
  const retryAfter = parseRetryAfter(headers)
  return new LlmError(message, code, { status, ...(retryAfter === undefined ? {} : { providerRetryAfterMs: retryAfter }) })
}

function transportError(error: unknown, signal: AbortSignal | undefined, timedOut: boolean): LlmError {
  if (signal?.aborted) {
    return new LlmError('Vercel AI Gateway request aborted', 'ABORTED', { cause: error })
  }
  if (timedOut) {
    return new LlmError('Vercel AI Gateway request timed out', 'TIMEOUT', { cause: error })
  }
  const message = error instanceof Error ? error.message : String(error)
  return new LlmError(`Vercel AI Gateway transport failed: ${message}`, 'TRANSPORT', { cause: error })
}

type AccountFailureReason = 'auth' | 'rate-limit' | 'quota'

interface AccountFailure {
  mark: boolean
  cooldownMs: number
  reason: AccountFailureReason
}

interface AccountFailureState {
  key: string
  cooldownUntil: number
  reason: AccountFailureReason
}

interface ResolvedAccountKey {
  account: ResolvedAccount
  key: string
}

const DEFAULT_AUTH_COOLDOWN_MS = 5 * 60_000
const DEFAULT_RATE_LIMIT_COOLDOWN_MS = 15 * 60_000
const DEFAULT_QUOTA_COOLDOWN_MS = 60 * 60_000

/**
 * Decide whether one rejected credential should be taken out of rotation and
 * for how long. Token Pass key-scope and ZDR refusals are request-level: try
 * another account for this request, but keep the account available for models
 * it can serve. Credential, rate and quota failures cool the account down
 * using Retry-After when Vercel supplies it.
 */
function classifyAccountFailure(status: number, error: LlmError, headers: Headers): AccountFailure {
  const retryAfter = parseRetryAfter(headers)
  const text = error.message.toLowerCase()
  if (status === 401) {
    return { mark: true, cooldownMs: retryAfter ?? DEFAULT_AUTH_COOLDOWN_MS, reason: 'auth' }
  }
  if (status === 403) {
    if (/scoped to token pass|token pass models only|only be used with token pass models|zero[ _-]?data[ _-]?retention|\bzdr\b|no[_-]?zdr[_-]?providers/.test(text)) {
      return { mark: false, cooldownMs: 0, reason: 'quota' }
    }
    if (error.code === 'QUOTA' || /credit|allowance|billing|budget|quota|used up|monthly/.test(text)) {
      return { mark: true, cooldownMs: retryAfter ?? DEFAULT_QUOTA_COOLDOWN_MS, reason: 'quota' }
    }
    return { mark: false, cooldownMs: 0, reason: 'quota' }
  }
  if (status === 429) {
    return {
      mark: true,
      cooldownMs: retryAfter ?? (error.code === 'QUOTA' ? DEFAULT_QUOTA_COOLDOWN_MS : DEFAULT_RATE_LIMIT_COOLDOWN_MS),
      reason: error.code === 'QUOTA' ? 'quota' : 'rate-limit',
    }
  }
  if (status === 402) {
    return { mark: true, cooldownMs: retryAfter ?? DEFAULT_QUOTA_COOLDOWN_MS, reason: 'quota' }
  }
  return { mark: false, cooldownMs: 0, reason: 'quota' }
}

export interface VercelAdapterDeps {
  ctx: Context
  getConfig: () => ResolvedConfig
  fetchImpl?: FetchLike
}

export class VercelAdapter extends LlmAdapter {
  private readonly ctx: Context
  private readonly getConfig: () => ResolvedConfig
  private readonly fetchImpl: FetchLike | undefined
  private catalogCache: { apiBase: string; at: number; models: readonly VercelCatalogModel[] } | undefined

  private readonly accountFailures = new Map<string, AccountFailureState>()

  constructor(deps: VercelAdapterDeps) {
    super()
    this.ctx = deps.ctx
    this.getConfig = deps.getConfig
    this.fetchImpl = deps.fetchImpl
  }

  /** Current rotation state for the `/vercel` provider-details command. */
  accountStatus(): Array<{ id: string; label: string; cooldownUntil?: number; reason?: AccountFailureReason }> {
    const now = Date.now()
    return this.getConfig().accounts.map((account) => {
      const failure = this.accountFailures.get(account.id)
      if (failure === undefined || failure.cooldownUntil <= now) return { id: account.id, label: account.label }
      return { id: account.id, label: account.label, cooldownUntil: failure.cooldownUntil, reason: failure.reason }
    })
  }

  /**
   * Team AI Gateway credits and Token Pass windows for each configured account.
   * Failures stay per-account so one bad key does not hide the others.
   */
  async accountCredits(): Promise<VercelCreditsReport> {
    const config = this.getConfig()
    let keys: ResolvedAccountKey[]
    try {
      keys = await this.resolveAccountKeys()
    } catch (error) {
      return {
        accounts: [],
        fetchedAt: Date.now(),
        error: error instanceof Error ? error.message : String(error),
      }
    }
    const accounts = await Promise.all(keys.map(async ({ account, key }) => {
      try {
        const credits = await fetchVercelCredits({
          apiBase: config.apiBase,
          apiKey: key,
          ...(this.fetchImpl === undefined ? {} : { fetchImpl: this.fetchImpl }),
        })
        return { id: account.id, label: account.label, configured: true, credits }
      } catch (error) {
        return {
          id: account.id,
          label: account.label,
          configured: true,
          error: error instanceof Error ? error.message : String(error),
        }
      }
    }))
    return { accounts, fetchedAt: Date.now() }
  }

  private async resolveAccountKeys(): Promise<ResolvedAccountKey[]> {
    const config = this.getConfig()
    const resolved: ResolvedAccountKey[] = []
    for (const account of config.accounts) {
      const key = await resolveAccountKey(this.ctx, config, account)
      if (key === undefined) continue
      const previous = this.accountFailures.get(account.id)
      if (previous !== undefined && previous.key !== key) this.accountFailures.delete(account.id)
      resolved.push({ account, key })
    }
    return resolved
  }

  private selectAccount(
    accounts: readonly ResolvedAccountKey[],
    config: ResolvedConfig,
    model: string,
    attempted: ReadonlySet<string>,
    now: number,
  ): ResolvedAccountKey | undefined {
    const usable = (entry: ResolvedAccountKey): boolean => {
      if (attempted.has(entry.account.id)) return false
      const failure = this.accountFailures.get(entry.account.id)
      return failure === undefined || failure.cooldownUntil <= now
    }
    const rule = config.modelAccountRules.find((candidate) => candidate.models.includes(model))
    if (rule !== undefined) {
      const target = accounts.find((entry) => entry.account.id === rule.account)
      if (target !== undefined && usable(target)) return target
    }
    if (config.activeAccount !== undefined) {
      const target = accounts.find((entry) => entry.account.id === config.activeAccount)
      if (target !== undefined && usable(target)) return target
    }
    return accounts.find(usable)
  }

  private coolingError(accounts: readonly ResolvedAccountKey[]): LlmError | undefined {
    const now = Date.now()
    const blocked = accounts
      .map((entry) => ({ entry, state: this.accountFailures.get(entry.account.id) }))
      .filter((item): item is { entry: ResolvedAccountKey; state: AccountFailureState } => item.state !== undefined && item.state.cooldownUntil > now)
      .sort((a, b) => a.state.cooldownUntil - b.state.cooldownUntil)
    if (blocked.length === 0) return undefined
    const next = blocked[0]!
    const retryAfter = Math.max(1, next.state.cooldownUntil - now)
    const code = next.state.reason === 'auth' ? 'AUTH' : next.state.reason === 'quota' ? 'QUOTA' : 'RATE_LIMIT'
    return new LlmError(
      `All configured Vercel AI Gateway credentials are cooling down; next available account "${next.entry.account.label}" (${next.entry.account.id}) at ${new Date(next.state.cooldownUntil).toISOString()} (${next.state.reason}). Add or replace a credential, or retry after the reset.`,
      code,
      code === 'AUTH' ? {} : { providerRetryAfterMs: retryAfter },
    )
  }

  override providerInfo(provider: string): LlmProviderInfo {
    return { id: provider, name: 'Vercel AI Gateway' }
  }

  private async catalog(signal?: AbortSignal): Promise<readonly VercelCatalogModel[]> {
    const config = this.getConfig()
    const now = Date.now()
    if (this.catalogCache !== undefined && this.catalogCache.apiBase === config.apiBase && now - this.catalogCache.at < 5 * 60_000) {
      return this.catalogCache.models
    }
    const models = await loadVercelCatalog(config, this.fetchImpl, signal)
    this.catalogCache = { apiBase: config.apiBase, at: now, models }
    return models
  }

  override async listModels(provider: string, signal?: AbortSignal): Promise<readonly LlmModelInfo[]> {
    return listVercelModels(provider, this.getConfig(), this.fetchImpl, signal, await this.catalog(signal))
  }

  /** Live catalog rows, including pricing from `/v1/models`, for Host surfaces. */
  async modelCatalog(signal?: AbortSignal): Promise<readonly VercelCatalogModel[]> {
    return this.catalog(signal)
  }

  override async resolveModel(provider: string, model: string, signal?: AbortSignal): Promise<LlmResolvedModelInfo> {
    return resolveVercelModel(provider, model, this.getConfig(), this.fetchImpl, signal, await this.catalog(signal))
  }

  override async *stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
    const config = this.getConfig()
    const catalogModel = await lookupVercelModel(config, options.model, this.fetchImpl, options.signal, await this.catalog(options.signal))
    const attachments = this.ctx.get('attachments')
    const readImage = attachments === undefined
      ? undefined
      : (ref: ImageAttachmentRef) => imageDataUrl(attachments, ref, options.signal)
    const limits = [options.maxTokens, catalogModel?.maxTokens, config.maxOutputTokens]
      .filter((value): value is number => typeof value === 'number' && value > 0)
    const maxTokens = limits.length === 0 ? undefined : Math.min(...limits)
    const temperature = catalogModel?.temperature === false ? undefined : options.temperature
    const body = await buildChatRequestBody({
      model: options.model,
      messages: options.messages,
      ...(options.system === undefined ? {} : { system: options.system }),
      ...(options.tools === undefined ? {} : { tools: options.tools }),
      ...(maxTokens === undefined ? {} : { maxTokens }),
      ...(temperature === undefined ? {} : { temperature }),
      ...(options.stop === undefined ? {} : { stop: options.stop }),
      ...(options.reasoningEffort === undefined ? {} : { reasoningEffort: options.reasoningEffort }),
      ...(zdrModeFor(config, options.model) === 'on' ? { zeroDataRetention: true } : {}),
      ...(options.sessionId === undefined ? {} : { sessionId: String(options.sessionId) }),
      ...(readImage === undefined ? {} : { readImage }),
      config,
    })

    const accounts = await this.resolveAccountKeys()
    if (accounts.length === 0) {
      throw new LlmError(
        'Missing Vercel AI Gateway credential. Set AI_GATEWAY_API_KEY (or VERCEL_OIDC_TOKEN), configure apiKey, or add accounts.',
        'MISSING_CREDENTIAL',
      )
    }

    const fetchImpl = this.fetchImpl ?? fetch
    const attempted = new Set<string>()
    let lastError: LlmError | undefined

    for (let attempt = 0; attempt < accounts.length; attempt += 1) {
      const selection = this.selectAccount(accounts, config, options.model, attempted, Date.now())
      if (selection === undefined) break
      attempted.add(selection.account.id)

      const controller = new AbortController()
      let timedOut = false
      const headerTimer = setTimeout(() => {
        timedOut = true
        controller.abort()
      }, config.requestTimeoutMs)
      const requestSignal = options.signal === undefined
        ? controller.signal
        : AbortSignal.any([options.signal, controller.signal])

      let response: Response
      try {
        response = await fetchImpl(`${config.apiBase}/chat/completions`, {
          method: 'POST',
          headers: {
            authorization: `Bearer ${selection.key}`,
            'content-type': 'application/json',
            accept: 'text/event-stream',
            ...attributionHeaders(),
          },
          body: JSON.stringify(body),
          signal: requestSignal,
        })
      } catch (error) {
        clearTimeout(headerTimer)
        throw transportError(error, options.signal, timedOut)
      }
      clearTimeout(headerTimer)

      if (!response.ok) {
        const text = await response.text().catch(() => '')
        const error = httpError(response.status, text, response.headers)
        lastError = error
        if (response.status === 401 || response.status === 402 || response.status === 403 || response.status === 429) {
          const failure = classifyAccountFailure(response.status, error, response.headers)
          if (failure.mark) {
            this.accountFailures.set(selection.account.id, {
              key: selection.key,
              cooldownUntil: Date.now() + failure.cooldownMs,
              reason: failure.reason,
            })
          }
          continue
        }
        throw error
      }

      this.accountFailures.delete(selection.account.id)
      if (response.body === null) {
        throw new LlmError('Vercel AI Gateway returned an empty response body', 'INVALID_RESPONSE')
      }

      let idleTimer: ReturnType<typeof setTimeout> | undefined
      const resetIdle = () => {
        if (idleTimer !== undefined) clearTimeout(idleTimer)
        idleTimer = setTimeout(() => {
          timedOut = true
          controller.abort()
        }, config.streamIdleTimeoutMs)
      }
      resetIdle()
      try {
        const stream = streamOpenAIChunks(response.body as unknown as AsyncIterable<Uint8Array>)
        for await (const chunk of stream) {
          resetIdle()
          yield chunk
        }
      } catch (error) {
        if (error instanceof LlmError) throw error
        throw transportError(error, options.signal, timedOut)
      } finally {
        if (idleTimer !== undefined) clearTimeout(idleTimer)
      }
      return
    }

    if (lastError !== undefined) throw lastError
    const cooling = this.coolingError(accounts)
    if (cooling !== undefined) throw cooling
    throw new LlmError(
      'No usable Vercel AI Gateway credential is configured. Set AI_GATEWAY_API_KEY (or VERCEL_OIDC_TOKEN), configure apiKey, or add accounts.',
      'MISSING_CREDENTIAL',
    )
  }
}

export function isVercelCatalogModel(value: unknown): value is VercelCatalogModel {
  return typeof value === 'object' && value !== null && typeof (value as { id?: unknown }).id === 'string'
}
