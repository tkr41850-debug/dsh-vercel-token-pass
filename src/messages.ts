/**
 * Convert DeepSeek Harness messages and tools to the OpenAI-compatible Chat
 * Completions shape used by Vercel AI Gateway.
 */
import { LlmError, offloadedImageText, type RequestMessage, type ToolSchema } from '@deepseek-ai/dsh-llm'
import type { ImageAttachmentRef } from '@deepseek-ai/dsh-attachment'
import { toolParametersSchema } from './tool-schema.ts'

export interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content?: string | unknown[] | null
  tool_call_id?: string
  tool_calls?: unknown[]
  reasoning_content?: string
}

export interface BuildOpenAIMessagesOptions {
  /** One-shot system prompt supplied beside messages. */
  system?: string
  /** Read one image attachment into a data URL; required when images are present. */
  readImage?: (ref: ImageAttachmentRef) => Promise<string>
}

export interface OpenAITool {
  type: 'function'
  function: {
    name: string
    description: string
    parameters: Record<string, unknown>
  }
}

function blockText(blocks: readonly { type: string; text?: string }[]): string {
  return blocks
    .filter((block) => block.type === 'text' || block.type === 'reasoning')
    .map((block) => block.text ?? '')
    .filter((text) => text !== '')
    .join('\n')
}

function filePlaceholder(name: string | undefined): string {
  return `[file: ${name ?? 'attachment'}]`
}

function toolCallIds(messages: readonly RequestMessage[]): { calls: Set<string>; results: Set<string> } {
  const calls = new Set<string>()
  const results = new Set<string>()
  for (const message of messages) {
    if (message.role === 'tool' && typeof message.toolCallId === 'string' && message.toolCallId !== '') {
      results.add(message.toolCallId)
    }
    if (message.role === 'assistant') {
      for (const block of message.content) {
        if (block.type === 'tool-call' && block.id !== '') calls.add(block.id)
      }
    }
  }
  return { calls, results }
}

async function userContent(
  parts: readonly { type: 'text' | 'image' | 'file'; text?: string; ref?: ImageAttachmentRef; offloaded?: boolean; name?: string }[],
  readImage: ((ref: ImageAttachmentRef) => Promise<string>) | undefined,
): Promise<string | unknown[]> {
  const content: unknown[] = []
  const pushText = (text: string) => {
    if (text === '') return
    const last = content[content.length - 1]
    if (typeof last === 'object' && last !== null && (last as { type?: string }).type === 'text') {
      ;(last as { text: string }).text += text
    } else {
      content.push({ type: 'text', text })
    }
  }
  for (const part of parts) {
    if (part.type === 'text') {
      pushText(part.text ?? '')
    } else if (part.type === 'file') {
      pushText(filePlaceholder(part.name))
    } else if (part.type === 'image') {
      if (part.ref === undefined) continue
      if (part.offloaded === true) {
        pushText(offloadedImageText(part.ref))
        continue
      }
      if (readImage === undefined) {
        throw new LlmError('Image input requires the durable attachment service', 'UNSUPPORTED_CONTENT')
      }
      const url = await readImage(part.ref)
      content.push({ type: 'image_url', image_url: { url } })
    }
  }
  if (content.length === 0) return ''
  if (content.length === 1 && typeof content[0] === 'object' && content[0] !== null && (content[0] as { type?: string }).type === 'text') {
    return (content[0] as { text: string }).text
  }
  return content
}

/**
 * Convert the harness message history to OpenAI Chat Completions messages.
 * Tool calls without a paired tool result and tool results without a call are
 * dropped together so the wire never contains an orphaned half-pair. Images
 * nested in a tool result are carried in a following user message because the
 * OpenAI `tool` role accepts text only.
 */
export async function messagesToOpenAI(
  messages: readonly RequestMessage[],
  options: BuildOpenAIMessagesOptions = {},
): Promise<OpenAIMessage[]> {
  const { calls, results } = toolCallIds(messages)
  const paired = new Set([...calls].filter((id) => results.has(id)))
  const systemParts: string[] = []
  if (typeof options.system === 'string' && options.system.trim() !== '') systemParts.push(options.system)
  for (const message of messages) {
    if (message.role !== 'system' && message.role !== 'developer') continue
    const text = blockText(message.content)
    if (text.trim() !== '') systemParts.push(text)
  }

  const out: OpenAIMessage[] = []
  if (systemParts.length > 0) out.push({ role: 'system', content: systemParts.join('\n\n') })
  const pendingImages: OpenAIMessage[] = []
  const flushImages = () => {
    for (const pending of pendingImages) out.push(pending)
    pendingImages.length = 0
  }

  for (const message of messages) {
    if (message.role === 'system' || message.role === 'developer') continue

    if (message.role === 'user') {
      flushImages()
      const parts: Parameters<typeof userContent>[0][number][] = []
      for (const block of message.content) {
        if (block.type === 'text') parts.push({ type: 'text', text: block.text })
        else if (block.type === 'image') parts.push({ type: 'image', ref: block.attachment, offloaded: block.offloaded === true })
        else if (block.type === 'file') parts.push({ type: 'file', name: block.attachment.name })
      }
      out.push({ role: 'user', content: await userContent(parts, options.readImage) })
      continue
    }

    if (message.role === 'assistant') {
      flushImages()
      const text = message.content
        .filter((block): block is Extract<typeof block, { type: 'text' }> => block.type === 'text')
        .map((block) => block.text)
        .join('')
      const reasoning = message.content
        .filter((block): block is Extract<typeof block, { type: 'reasoning' }> => block.type === 'reasoning')
        .map((block) => block.text)
        .join('\n')
      const toolCalls = message.content
        .filter((block): block is Extract<typeof block, { type: 'tool-call' }> => block.type === 'tool-call' && paired.has(block.id))
        .map((block) => ({
          id: block.id,
          type: 'function',
          function: { name: block.name, arguments: block.arguments },
        }))
      if (text === '' && reasoning === '' && toolCalls.length === 0) continue
      const assistant: OpenAIMessage = {
        role: 'assistant',
        content: text !== '' ? text : (toolCalls.length > 0 ? null : ''),
      }
      if (reasoning !== '') assistant.reasoning_content = reasoning
      if (toolCalls.length > 0) assistant.tool_calls = toolCalls
      out.push(assistant)
      continue
    }

    if (!paired.has(message.toolCallId)) continue
    const resultParts = message.content
    const textParts: string[] = []
    const images: ImageAttachmentRef[] = []
    for (const block of message.content) {
      if (block.type === 'text' || block.type === 'reasoning') {
        if (block.text !== '') textParts.push(block.text)
      } else if (block.type === 'image') {
        images.push(block.attachment)
      } else if (block.type === 'file') {
        textParts.push(filePlaceholder(block.attachment.name))
      }
    }
    const text = textParts.join('\n')
    out.push({
      role: 'tool',
      tool_call_id: message.toolCallId,
      content: text !== '' ? text : (images.length > 0 ? '(image returned; see the attached image)' : ''),
    })
    if (images.length > 0) {
      const parts: Parameters<typeof userContent>[0][number][] = [{ type: 'text', text: `Attached image(s) from tool result (${message.toolCallId}):` }]
      for (const ref of images) parts.push({ type: 'image', ref })
      pendingImages.push({ role: 'user', content: await userContent(parts, options.readImage) })
    }
    void resultParts
  }
  flushImages()
  return out
}

/** Convert DSH tool schemas to OpenAI function tools. */
export function toolsToOpenAI(tools: readonly ToolSchema[] | undefined): OpenAITool[] {
  if (!Array.isArray(tools) || tools.length === 0) return []
  return tools.map((tool) => ({
    type: 'function' as const,
    function: {
      name: tool.name,
      description: tool.description,
      parameters: toolParametersSchema(tool.parameters),
    },
  }))
}
