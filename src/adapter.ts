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
import { resolveApiKey, zdrModeFor, type ResolvedConfig } from './config.ts'
import { loadVercelCatalog, lookupVercelModel, listVercelModels, resolveVercelModel, type FetchLike, type VercelCatalogModel } from './catalog.ts'
import { buildChatRequestBody } from './request.ts'
import { streamOpenAIChunks } from './stream.ts'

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

  constructor(deps: VercelAdapterDeps) {
    super()
    this.ctx = deps.ctx
    this.getConfig = deps.getConfig
    this.fetchImpl = deps.fetchImpl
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

  override async resolveModel(provider: string, model: string, signal?: AbortSignal): Promise<LlmResolvedModelInfo> {
    return resolveVercelModel(provider, model, this.getConfig(), this.fetchImpl, signal, await this.catalog(signal))
  }

  override async *stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
    const config = this.getConfig()
    const apiKey = await resolveApiKey(this.ctx, config)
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
      ...(readImage === undefined ? {} : { readImage }),
      config,
    })

    const controller = new AbortController()
    let timedOut = false
    let idleTimer: ReturnType<typeof setTimeout> | undefined
    const resetIdle = () => {
      if (idleTimer !== undefined) clearTimeout(idleTimer)
      idleTimer = setTimeout(() => {
        timedOut = true
        controller.abort()
      }, config.streamIdleTimeoutMs)
    }
    const headerTimer = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, config.requestTimeoutMs)
    const requestSignal = options.signal === undefined
      ? controller.signal
      : AbortSignal.any([options.signal, controller.signal])

    let response: Response
    const fetchImpl = this.fetchImpl ?? fetch
    try {
      response = await fetchImpl(`${config.apiBase}/chat/completions`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiKey}`,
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
      throw httpError(response.status, text, response.headers)
    }
    if (response.body === null) {
      throw new LlmError('Vercel AI Gateway returned an empty response body', 'INVALID_RESPONSE')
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
  }
}

export function isVercelCatalogModel(value: unknown): value is VercelCatalogModel {
  return typeof value === 'object' && value !== null && typeof (value as { id?: unknown }).id === 'string'
}
