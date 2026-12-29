import test from 'node:test'
import assert from 'node:assert/strict'
import { streamOpenAIChunks } from '../src/stream.ts'

async function* lines(...parts: string[]): AsyncIterable<string> {
  for (const part of parts) yield part
}

async function collect(parts: AsyncIterable<string>) {
  const chunks = []
  for await (const chunk of streamOpenAIChunks(parts)) chunks.push(chunk)
  return chunks
}

test('streams text and usage with finish reason', async () => {
  const chunks = await collect(lines(
    'data: {"choices":[{"delta":{"role":"assistant","content":"Hel"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":"lo"},"finish_reason":"stop"}]}\n\n',
    'data: {"choices":[],"usage":{"prompt_tokens":100,"completion_tokens":5,"total_tokens":105,"prompt_tokens_details":{"cached_tokens":40},"completion_tokens_details":{"reasoning_tokens":2}}}\n\n',
    'data: [DONE]\n\n',
  ))
  assert.deepEqual(chunks, [
    { type: 'block-start', index: 0, blockType: 'text' },
    { type: 'text-delta', index: 0, text: 'Hel' },
    { type: 'text-delta', index: 0, text: 'lo' },
    { type: 'block-end', index: 0, block: { type: 'text', text: 'Hello' } },
    { type: 'usage', usage: { inputTokens: 60, outputTokens: 5, cacheReadTokens: 40, reasoningTokens: 2, totalTokens: 105 } },
    { type: 'finish', reason: { kind: 'stop' } },
  ])
})

test('streams reasoning and buffers tool calls into complete blocks', async () => {
  const chunks = await collect(lines(
    'data: {"choices":[{"delta":{"reasoning_content":"think "}}]}\n\n',
    'data: {"choices":[{"delta":{"content":"Answer"}}]}\n\n',
    'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call_a","function":{"name":"read","arguments":"{\\"path\\":"}}]}}]}\n\n',
    'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"\\"a.txt\\"}"}}]}}]}\n\n',
    'data: {"choices":[{"delta":{},"finish_reason":"tool_calls"}]}\n\n',
    'data: [DONE]\n\n',
  ))
  assert.deepEqual(chunks, [
    { type: 'block-start', index: 0, blockType: 'reasoning' },
    { type: 'reasoning-delta', index: 0, text: 'think ' },
    { type: 'block-start', index: 1, blockType: 'text' },
    { type: 'text-delta', index: 1, text: 'Answer' },
    { type: 'block-end', index: 0, block: { type: 'reasoning', text: 'think ' } },
    { type: 'block-end', index: 1, block: { type: 'text', text: 'Answer' } },
    { type: 'block-start', index: 2, blockType: 'tool-call' },
    { type: 'tool-call-delta', index: 2, id: 'call_a', name: 'read', argumentsDelta: '{"path":"a.txt"}' },
    { type: 'block-end', index: 2, block: { type: 'tool-call', id: 'call_a', name: 'read', arguments: '{"path":"a.txt"}' } },
    { type: 'finish', reason: { kind: 'tool-calls' } },
  ])
})

test('maps max-tokens finish and supports CRLF/multi-line data', async () => {
  const chunks = await collect(lines(
    'data: {"choices":[{"delta":{"content":"x"},\r\n',
    'data: "finish_reason":"length"}]}\r\n\r\n',
    'data: [DONE]\r\n\r\n',
  ))
  assert.equal(chunks.at(-1)?.type, 'finish')
  assert.deepEqual(chunks.at(-1), { type: 'finish', reason: { kind: 'max-tokens' } })
})

test('throws a typed error for invalid JSON and stream error events', async () => {
  await assert.rejects(() => collect(lines('data: {bad}\n\n')), (error: { code?: string }) => error.code === 'MALFORMED_RESPONSE')
  await assert.rejects(
    () => collect(lines('data: {"error":{"message":"Your Vercel Token Pass 5-hour limit is used up.","type":"rate_limit_exceeded"}}\n\n')),
    (error: { code?: string; message?: string }) => error.code === 'RATE_LIMIT' && /5-hour/.test(error.message ?? ''),
  )
})

test('empty data events and comments are ignored', async () => {
  const chunks = await collect(lines(': comment\n\n', 'event: ping\n\n', 'data:\n\n', 'data: [DONE]\n\n'))
  assert.deepEqual(chunks, [{ type: 'finish', reason: { kind: 'stop' } }])
})
