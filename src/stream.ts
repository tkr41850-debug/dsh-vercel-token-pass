/**
 * SSE reader and OpenAI Chat Completions stream mapper for Vercel AI Gateway.
 * Buffers tool-call fragments and emits complete tool-call blocks at stream
 * end, while text and reasoning stream incrementally.
 */
import { LlmError, ToolCallId, type FinishReason, type StreamChunk, type TokenUsage } from '@deepseek-ai/dsh-llm'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

function numberValue(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined
}

function extractText(value: unknown): string {
  if (typeof value === 'string') return value
  if (!Array.isArray(value)) return ''
  let text = ''
  for (const part of value) {
    if (typeof part === 'string') text += part
    else if (isRecord(part) && typeof part.text === 'string') text += part.text
  }
  return text
}

function extractReasoning(delta: Record<string, unknown>): string {
  for (const key of ['reasoning_content', 'reasoning_text', 'reasoning', 'thinking'] as const) {
    const value = delta[key]
    if (typeof value === 'string' && value !== '') return value
    if (isRecord(value)) {
      const text = stringValue(value.text) ?? stringValue(value.summary)
      if (text !== undefined && text !== '') return text
    }
  }
  const details = delta.reasoning_details
  if (Array.isArray(details)) {
    let text = ''
    for (const entry of details) {
      if (!isRecord(entry)) continue
      const part = stringValue(entry.text) ?? stringValue(entry.summary)
      if (part !== undefined && part !== '') text += part
    }
    if (text !== '') return text
  }
  return ''
}

function mapUsage(raw: unknown): TokenUsage | undefined {
  if (!isRecord(raw)) return undefined
  const prompt = numberValue(raw.prompt_tokens)
  const completion = numberValue(raw.completion_tokens)
  const total = numberValue(raw.total_tokens)
  if (prompt === undefined && completion === undefined) return undefined
  const promptDetails = isRecord(raw.prompt_tokens_details) ? raw.prompt_tokens_details : undefined
  const completionDetails = isRecord(raw.completion_tokens_details) ? raw.completion_tokens_details : undefined
  const cacheRead = numberValue(promptDetails?.cached_tokens) ?? 0
  const cacheWrite = numberValue(promptDetails?.cache_creation_input_tokens) ?? 0
  const reasoningTokens = numberValue(completionDetails?.reasoning_tokens)
  const usage: TokenUsage = {
    inputTokens: Math.max(0, (prompt ?? 0) - cacheRead - cacheWrite),
    outputTokens: completion ?? 0,
    cacheReadTokens: cacheRead,
  }
  if (cacheWrite > 0) usage.cacheWriteTokens = cacheWrite
  if (reasoningTokens !== undefined) usage.reasoningTokens = reasoningTokens
  if (total !== undefined) usage.totalTokens = total
  return usage
}

interface ToolCallState {
  id?: string
  name: string
  arguments: string
}

interface StreamState {
  nextIndex: number
  textIndex: number
  text: string
  reasoningIndex: number
  reasoning: string
  toolCalls: Map<number, ToolCallState>
  usage?: TokenUsage
  finishReason?: string
}

function createState(): StreamState {
  return { nextIndex: 0, textIndex: -1, text: '', reasoningIndex: -1, reasoning: '', toolCalls: new Map() }
}

function* mapEvent(state: StreamState, event: unknown): Generator<StreamChunk> {
  if (!isRecord(event)) return
  if (isRecord(event.error) || typeof event.error === 'string') {
    const error = isRecord(event.error) ? event.error : { message: event.error }
    const message = stringValue(error.message) ?? 'Vercel AI Gateway stream error'
    const type = stringValue(error.type) ?? stringValue(error.code) ?? ''
    let code: 'AUTH' | 'RATE_LIMIT' | 'QUOTA' | 'CONTEXT_WINDOW_EXCEEDED' | 'INVALID_REQUEST' | 'SERVER' | 'UNKNOWN' = 'UNKNOWN'
    if (/rate|limit/i.test(type) || /rate limit/i.test(message)) code = 'RATE_LIMIT'
    else if (/auth|key|credential|unauthorized/i.test(`${type} ${message}`)) code = 'AUTH'
    else if (/quota|credit|allowance|billing/i.test(`${type} ${message}`)) code = 'QUOTA'
    else if (/context|token.*limit|too long|maximum context/i.test(`${type} ${message}`)) code = 'CONTEXT_WINDOW_EXCEEDED'
    else if (/invalid|bad request/i.test(type)) code = 'INVALID_REQUEST'
    else if (/server|internal|unavailable/i.test(type)) code = 'SERVER'
    throw new LlmError(`Vercel AI Gateway error: ${message}`, code)
  }
  const rawUsage = mapUsage(event.usage)
  if (rawUsage !== undefined) state.usage = rawUsage

  const choices = Array.isArray(event.choices) ? event.choices : []
  for (const choice of choices) {
    if (!isRecord(choice)) continue
    const delta = isRecord(choice.delta) ? choice.delta : undefined
    if (delta !== undefined) {
      const content = extractText(delta.content)
      if (content !== '') {
        if (state.textIndex < 0) {
          state.textIndex = state.nextIndex++
          yield { type: 'block-start', index: state.textIndex, blockType: 'text' }
        }
        state.text += content
        yield { type: 'text-delta', index: state.textIndex, text: content }
      }
      const reasoning = extractReasoning(delta)
      if (reasoning !== '') {
        if (state.reasoningIndex < 0) {
          state.reasoningIndex = state.nextIndex++
          yield { type: 'block-start', index: state.reasoningIndex, blockType: 'reasoning' }
        }
        state.reasoning += reasoning
        yield { type: 'reasoning-delta', index: state.reasoningIndex, text: reasoning }
      }
      const toolCalls = Array.isArray(delta.tool_calls) ? delta.tool_calls : []
      for (const rawCall of toolCalls) {
        if (!isRecord(rawCall)) continue
        const index = typeof rawCall.index === 'number' && Number.isInteger(rawCall.index) ? rawCall.index : state.toolCalls.size
        let call = state.toolCalls.get(index)
        if (call === undefined) {
          call = { name: '', arguments: '' }
          state.toolCalls.set(index, call)
        }
        const id = stringValue(rawCall.id)
        if (id !== undefined && id !== '') call.id = id
        const fn = isRecord(rawCall.function) ? rawCall.function : undefined
        const name = stringValue(fn?.name)
        if (name !== undefined && name !== '') call.name += name
        const args = stringValue(fn?.arguments)
        if (args !== undefined) call.arguments += args
      }
    }
    const finishReason = stringValue(choice.finish_reason)
    if (finishReason !== undefined && finishReason !== '') state.finishReason = finishReason
  }
}

function mapFinishReason(reason: string | undefined): FinishReason {
  if (reason === 'tool_calls' || reason === 'tool-calls' || reason === 'function_call') return { kind: 'tool-calls' }
  if (reason === 'length' || reason === 'max_tokens' || reason === 'max_output_tokens') return { kind: 'max-tokens' }
  return { kind: 'stop' }
}

function* finalize(state: StreamState): Generator<StreamChunk> {
  const opened: Array<{ index: number; block: { type: 'text'; text: string } | { type: 'reasoning'; text: string } }> = []
  if (state.textIndex >= 0) opened.push({ index: state.textIndex, block: { type: 'text', text: state.text } })
  if (state.reasoningIndex >= 0) opened.push({ index: state.reasoningIndex, block: { type: 'reasoning', text: state.reasoning } })
  opened.sort((a, b) => a.index - b.index)
  for (const entry of opened) {
    yield { type: 'block-end', index: entry.index, block: entry.block }
  }
  for (const index of [...state.toolCalls.keys()].sort((a, b) => a - b)) {
    const call = state.toolCalls.get(index)
    if (call === undefined) continue
    const blockIndex = state.nextIndex++
    const id = ToolCallId(call.id ?? `call_${index}`)
    yield { type: 'block-start', index: blockIndex, blockType: 'tool-call' }
    yield { type: 'tool-call-delta', index: blockIndex, id, name: call.name, argumentsDelta: call.arguments }
    yield {
      type: 'block-end',
      index: blockIndex,
      block: { type: 'tool-call', id, name: call.name, arguments: call.arguments !== '' ? call.arguments : '{}' },
    }
  }
  if (state.usage !== undefined) yield { type: 'usage', usage: state.usage }
  yield { type: 'finish', reason: mapFinishReason(state.finishReason) }
}

/**
 * Parse an SSE byte/string stream into JSON events and map them to DSH chunks.
 * Non-data SSE fields (event/id/retry/comments) are ignored; data lines are
 * joined across multi-line events and `[DONE]` terminates the stream.
 */
export async function* streamOpenAIChunks(chunks: AsyncIterable<Uint8Array | string>): AsyncGenerator<StreamChunk> {
  const decoder = new TextDecoder()
  const state = createState()
  let buffer = ''
  let dataLines: string[] = []
  let done = false
  let sawFinish = false

  const flushEvent = function* (): Generator<StreamChunk> {
    if (dataLines.length === 0) return
    const payload = dataLines.join('\n').trim()
    dataLines = []
    if (payload === '' || payload === '[DONE]') {
      done = true
      return
    }
    let event: unknown
    try {
      event = JSON.parse(payload)
    } catch (error) {
      throw new LlmError('Vercel AI Gateway stream returned invalid JSON data', 'MALFORMED_RESPONSE', { cause: error })
    }
    yield* mapEvent(state, event)
    if (isRecord(event) && Array.isArray(event.choices) && event.choices.some((c) => isRecord(c) && typeof c.finish_reason === 'string' && c.finish_reason !== '')) {
      sawFinish = true
    }
  }

  const handleLine = function* (line: string): Generator<StreamChunk> {
    const clean = line.endsWith('\r') ? line.slice(0, -1) : line
    if (clean === '') {
      yield* flushEvent()
      return
    }
    if (clean.startsWith(':')) return
    if (/^(event|id|retry):/.test(clean)) return
    if (clean.startsWith('data:')) {
      const value = clean.slice(5)
      dataLines.push(value.startsWith(' ') ? value.slice(1) : value)
    }
  }

  for await (const chunk of chunks) {
    buffer += typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true })
    let newline = buffer.indexOf('\n')
    while (newline >= 0) {
      const line = buffer.slice(0, newline)
      buffer = buffer.slice(newline + 1)
      yield* handleLine(line)
      if (done) break
      newline = buffer.indexOf('\n')
    }
    if (done) break
  }
  if (!done && buffer !== '') yield* handleLine(buffer)
  if (!done) yield* flushEvent()
  if (!sawFinish && state.finishReason === undefined) {
    // A stream may terminate on [DONE] without a finish_reason chunk; emit a
    // normal stop finish so the host can close the assistant turn.
  }
  yield* finalize(state)
}
