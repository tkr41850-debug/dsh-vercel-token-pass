import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ToolCallId,
  createAssistantMessage,
  createSystemMessage,
  createToolResultMessage,
  createUserMessage,
} from '@deepseek-ai/dsh-llm'
import { buildChatRequestBody } from '../src/request.ts'
import { resolveConfig } from '../src/config.ts'
import { messagesToOpenAI, toolsToOpenAI } from '../src/messages.ts'

const imageRef = {
  attachmentId: 'att_1' as never,
  mediaType: 'image/png' as const,
  bytes: 10,
  width: 10,
  height: 10,
}

test('messagesToOpenAI converts system, user, assistant tool call and tool result', async () => {
  const callId = ToolCallId('call_1')
  const messages = [
    createSystemMessage('You are helpful.'),
    createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'Check the file' }] }),
    createAssistantMessage({
      content: [
        { type: 'reasoning', text: 'thinking' },
        { type: 'text', text: 'Reading.' },
        { type: 'tool-call', id: callId, name: 'read', arguments: '{"path":"a.txt"}' },
      ],
      source: { provider: 'vercel', model: 'deepseek/deepseek-v4.1-flash' },
    }),
    createToolResultMessage({ callId, content: [{ type: 'text', text: 'hello' }], isError: false }),
  ]
  const out = await messagesToOpenAI(messages)
  assert.deepEqual(out[0], { role: 'system', content: 'You are helpful.' })
  assert.deepEqual(out[1], { role: 'user', content: 'Check the file' })
  assert.deepEqual(out[2], {
    role: 'assistant',
    content: 'Reading.',
    reasoning_content: 'thinking',
    tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'read', arguments: '{"path":"a.txt"}' } }],
  })
  assert.deepEqual(out[3], { role: 'tool', tool_call_id: 'call_1', content: 'hello' })
})

test('messagesToOpenAI drops unpaired tool calls and tool results together', async () => {
  const missing = ToolCallId('call_missing')
  const orphan = ToolCallId('call_orphan')
  const messages = [
    createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'hi' }] }),
    createAssistantMessage({
      content: [{ type: 'tool-call', id: missing, name: 'read', arguments: '{}' }],
      source: { provider: 'vercel', model: 'm' },
    }),
    createToolResultMessage({ callId: orphan, content: [{ type: 'text', text: 'orphan result' }], isError: false }),
  ]
  const out = await messagesToOpenAI(messages)
  assert.deepEqual(out, [{ role: 'user', content: 'hi' }])
})

test('messagesToOpenAI encodes user images and carries tool-result images in a user message', async () => {
  const callId = ToolCallId('call_img')
  const messages = [
    createUserMessage({
      source: { kind: 'user' },
      content: [
        { type: 'text', text: 'look' },
        { type: 'image', attachment: imageRef },
      ],
    }),
    createAssistantMessage({
      content: [{ type: 'tool-call', id: callId, name: 'read_image', arguments: '{}' }],
      source: { provider: 'vercel', model: 'm' },
    }),
    createToolResultMessage({
      callId,
      content: [{ type: 'text', text: 'image follows' }, { type: 'image', attachment: imageRef }],
      isError: false,
    }),
  ]
  const readImage = async (ref: { width: number; height: number }) => `data:image/png;base64,${ref.width}`
  const out = await messagesToOpenAI(messages, { readImage })
  assert.deepEqual(out[0], {
    role: 'user',
    content: [
      { type: 'text', text: 'look' },
      { type: 'image_url', image_url: { url: 'data:image/png;base64,10' } },
    ],
  })
  assert.deepEqual(out[1], {
    role: 'assistant',
    content: null,
    tool_calls: [{ id: 'call_img', type: 'function', function: { name: 'read_image', arguments: '{}' } }],
  })
  assert.deepEqual(out[2], { role: 'tool', tool_call_id: 'call_img', content: 'image follows' })
  assert.equal((out[3] as { role: string }).role, 'user')
  assert.equal((out[3] as { content: unknown[] }).content.length, 2)
})

test('messagesToOpenAI rejects images without an attachment reader', async () => {
  const messages = [createUserMessage({ source: { kind: 'user' }, content: [{ type: 'image', attachment: imageRef }] })]
  await assert.rejects(() => messagesToOpenAI(messages), (error: { code?: string }) => error.code === 'UNSUPPORTED_CONTENT')
})

test('toolsToOpenAI maps DSH tool schemas', () => {
  const tools = toolsToOpenAI([
    { name: 'read', description: 'Read a file', parameters: { type: 'object', properties: { path: { type: 'string' } } } },
  ])
  assert.deepEqual(tools, [{
    type: 'function',
    function: { name: 'read', description: 'Read a file', parameters: { type: 'object', properties: { path: { type: 'string' } } } },
  }])
})

test('buildChatRequestBody adds stream, tools, reasoning effort and provider routing', async () => {
  const body = await buildChatRequestBody({
    model: 'deepseek/deepseek-v4.1-flash',
    messages: [createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'hello' }] })],
    tools: [{ name: 'read', description: 'Read', parameters: { type: 'object' } }],
    maxTokens: 256,
    temperature: 0.2,
    stop: ['END'],
    reasoningEffort: 'off' as never,
    zeroDataRetention: true,
    config: resolveConfig({ providerOrder: ['token-pass'], providerOnly: ['token-pass'] }),
  })
  assert.equal(body.stream, true)
  assert.deepEqual(body.stream_options, { include_usage: true })
  assert.equal(body.max_tokens, 256)
  assert.equal(body.temperature, 0.2)
  assert.deepEqual(body.stop, ['END'])
  assert.equal(body.reasoning_effort, 'none')
  assert.equal((body.tools as unknown[]).length, 1)
  assert.deepEqual(body.providerOptions, { gateway: { order: ['token-pass'], only: ['token-pass'], zeroDataRetention: true } })
  assert.deepEqual(body.messages, [{ role: 'user', content: 'hello' }])
})

test('toolsToOpenAI normalizes non-object root schemas', () => {
  const tools = toolsToOpenAI([
    { name: 'typeless', description: 'Typeless object', parameters: { properties: { x: { type: 'string' } } } },
    { name: 'ref', description: 'Root ref', parameters: { $ref: '#/$defs/input', $defs: { input: { type: 'object', properties: { path: { type: 'string' } } } } } },
    { name: 'scalar', description: 'Scalar root', parameters: { type: 'string' } },
  ])
  assert.equal((tools[0]!.function.parameters as { type?: string }).type, 'object')
  assert.deepEqual((tools[1]!.function.parameters as { type?: string; properties?: unknown }).properties, { path: { type: 'string' } })
  assert.equal((tools[2]!.function.parameters as { type?: string }).type, 'object')
  assert.equal((tools[2]!.function.parameters as { additionalProperties?: boolean }).additionalProperties, true)
})

test('buildChatRequestBody maps provider sort, caching, session affinity and reporting metadata', async () => {
  const body = await buildChatRequestBody({
    model: 'deepseek/deepseek-v4.1-flash',
    messages: [createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'hello' }] })],
    sessionId: 'session-123',
    config: resolveConfig({
      providerSort: 'ttft',
      caching: 'auto',
      sessionAffinity: false,
      disallowPromptTraining: true,
      reportingUser: 'user-7',
      reportingTags: ['team:core', 'env:prod'],
    }),
  })
  assert.deepEqual(body.providerOptions, {
    gateway: {
      sort: 'ttft',
      caching: 'auto',
      sessionId: 'session-123',
      sessionAffinity: false,
      disallowPromptTraining: true,
      user: 'user-7',
      tags: ['team:core', 'env:prod'],
    },
  })
})
