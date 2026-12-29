/** Build one OpenAI-compatible Chat Completions request for Vercel AI Gateway. */
import type { ImageAttachmentRef } from '@deepseek-ai/dsh-attachment'
import type { ReasoningEffortId, RequestMessage, ToolSchema } from '@deepseek-ai/dsh-llm'
import type { ResolvedConfig } from './config.ts'
import { messagesToOpenAI, toolsToOpenAI, type OpenAIMessage } from './messages.ts'

export interface BuildChatRequestInput {
  model: string
  messages: readonly RequestMessage[]
  system?: string
  tools?: readonly ToolSchema[]
  maxTokens?: number
  temperature?: number
  stop?: readonly string[]
  reasoningEffort?: ReasoningEffortId
  zeroDataRetention?: boolean
  readImage?: (ref: ImageAttachmentRef) => Promise<string>
  config: ResolvedConfig
}

export interface ChatRequestBody {
  model: string
  messages: OpenAIMessage[]
  stream: true
  stream_options: { include_usage: true }
  max_tokens?: number
  temperature?: number
  stop?: string[]
  reasoning_effort?: string
  tools?: unknown[]
  providerOptions?: { gateway: { order?: string[]; only?: string[]; zeroDataRetention?: boolean } }
}

export async function buildChatRequestBody(input: BuildChatRequestInput): Promise<ChatRequestBody> {
  const messages = await messagesToOpenAI(input.messages, {
    ...(input.system === undefined ? {} : { system: input.system }),
    ...(input.readImage === undefined ? {} : { readImage: input.readImage }),
  })
  const tools = toolsToOpenAI(input.tools)
  const body: ChatRequestBody = {
    model: input.model,
    messages,
    stream: true,
    stream_options: { include_usage: true },
  }
  if (input.maxTokens !== undefined && input.maxTokens > 0) body.max_tokens = input.maxTokens
  if (typeof input.temperature === 'number' && Number.isFinite(input.temperature)) body.temperature = input.temperature
  if (Array.isArray(input.stop) && input.stop.length > 0) body.stop = [...input.stop]
  if (input.reasoningEffort !== undefined && input.reasoningEffort !== '') {
    body.reasoning_effort = input.reasoningEffort === 'off' ? 'none' : String(input.reasoningEffort)
  }
  if (tools.length > 0) body.tools = tools
  const gateway: { order?: string[]; only?: string[]; zeroDataRetention?: boolean } = {}
  if (input.config.providerOrder.length > 0) gateway.order = [...input.config.providerOrder]
  if (input.config.providerOnly.length > 0) gateway.only = [...input.config.providerOnly]
  if (input.zeroDataRetention === true) gateway.zeroDataRetention = true
  if (gateway.order !== undefined || gateway.only !== undefined || gateway.zeroDataRetention !== undefined) {
    body.providerOptions = { gateway }
  }
  return body
}
