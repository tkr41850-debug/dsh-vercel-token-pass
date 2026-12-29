import test from 'node:test'
import assert from 'node:assert/strict'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { VercelAdapter } from '../src/adapter.ts'
import { resolveConfig } from '../src/config.ts'

const originalKey = process.env.TEST_VERCEL_KEY

test.afterEach(() => {
  if (originalKey === undefined) delete process.env.TEST_VERCEL_KEY
  else process.env.TEST_VERCEL_KEY = originalKey
})

function fakeCtx() {
  return { get: () => undefined } as never
}

const catalogPayload = {
  object: 'list',
  data: [{
    id: 'deepseek/deepseek-v4.1-flash',
    type: 'language',
    name: 'DeepSeek V4.1 Flash',
    context_window: 1048576,
    max_tokens: 32768,
    modalities: { input: ['text'], output: ['text'] },
    reasoning_options: [{ type: 'effort', values: ['low', 'high'] }],
    temperature: true,
  }],
}

test('VercelAdapter sends auth, body and streams SSE chunks', async () => {
  process.env.TEST_VERCEL_KEY = 'test-key'
  const requests: Array<{ url: string; init: RequestInit | undefined }> = []
  const fetchImpl = async (url: string, init?: RequestInit) => {
    requests.push({ url, init })
    if (url.endsWith('/models')) return new Response(JSON.stringify(catalogPayload), { status: 200 })
    return new Response(
      'data: {"choices":[{"delta":{"content":"hi"},"finish_reason":"stop"}]}\n\ndata: {"choices":[],"usage":{"prompt_tokens":10,"completion_tokens":1}}\n\ndata: [DONE]\n\n',
      { status: 200, headers: { 'content-type': 'text/event-stream' } },
    )
  }
  const config = resolveConfig({ apiKeyEnv: 'TEST_VERCEL_KEY', zdr: true })
  const adapter = new VercelAdapter({ ctx: fakeCtx(), getConfig: () => config, fetchImpl })
  const chunks = []
  for await (const chunk of adapter.stream({
    provider: 'vercel',
    model: 'deepseek/deepseek-v4.1-flash',
    messages: [createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'hello' }] })],
    maxTokens: 128,
  })) chunks.push(chunk)

  const chat = requests.find((request) => request.url.endsWith('/chat/completions'))
  assert.ok(chat)
  assert.equal(chat.url, 'https://ai-gateway.vercel.sh/v1/chat/completions')
  const headers = chat.init?.headers as Record<string, string>
  assert.equal(headers.authorization, 'Bearer test-key')
  assert.ok(headers['user-agent'])
  const body = JSON.parse(String(chat.init?.body))
  assert.equal(body.model, 'deepseek/deepseek-v4.1-flash')
  assert.equal(body.max_tokens, 128)
  assert.equal(body.stream, true)
  assert.deepEqual(body.providerOptions, { gateway: { zeroDataRetention: true } })
  assert.deepEqual(body.messages, [{ role: 'user', content: 'hello' }])
  assert.deepEqual(chunks, [
    { type: 'block-start', index: 0, blockType: 'text' },
    { type: 'text-delta', index: 0, text: 'hi' },
    { type: 'block-end', index: 0, block: { type: 'text', text: 'hi' } },
    { type: 'usage', usage: { inputTokens: 10, outputTokens: 1, cacheReadTokens: 0 } },
    { type: 'finish', reason: { kind: 'stop' } },
  ])
})

test('VercelAdapter maps Token Pass 403 responses to QUOTA errors', async () => {
  process.env.TEST_VERCEL_KEY = 'test-key'
  const fetchImpl = async (url: string) => {
    if (url.endsWith('/models')) return new Response(JSON.stringify(catalogPayload), { status: 200 })
    return new Response(JSON.stringify({ error: { message: 'This API key is scoped to Token Pass and can only be used with Token Pass models.', type: 'no_providers_available' } }), {
      status: 403,
      headers: { 'content-type': 'application/json', 'retry-after': '30' },
    })
  }
  const config = resolveConfig({ apiKeyEnv: 'TEST_VERCEL_KEY' })
  const adapter = new VercelAdapter({ ctx: fakeCtx(), getConfig: () => config, fetchImpl })
  const stream = adapter.stream({
    provider: 'vercel',
    model: 'acme/not-featured',
    messages: [createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'hello' }] })],
  })
  await assert.rejects(async () => {
    for await (const _chunk of stream) { /* consume */ }
  }, (error: { code?: string; failure?: { status?: number; providerRetryAfterMs?: number } }) => {
    return error.code === 'QUOTA' && error.failure?.status === 403 && error.failure?.providerRetryAfterMs === 30000
  })
})

test('VercelAdapter reports a missing credential', async () => {
  delete process.env.TEST_VERCEL_KEY
  const previousGateway = process.env.AI_GATEWAY_API_KEY
  const previousOidc = process.env.VERCEL_OIDC_TOKEN
  delete process.env.AI_GATEWAY_API_KEY
  delete process.env.VERCEL_OIDC_TOKEN
  try {
    const config = resolveConfig({ apiKeyEnv: 'TEST_VERCEL_KEY' })
    const adapter = new VercelAdapter({ ctx: fakeCtx(), getConfig: () => config })
    await assert.rejects(async () => {
      for await (const _chunk of adapter.stream({
        provider: 'vercel',
        model: 'deepseek/deepseek-v4.1-flash',
        messages: [createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'hello' }] })],
      })) { /* consume */ }
    }, (error: { code?: string }) => error.code === 'MISSING_CREDENTIAL')
  } finally {
    if (previousGateway !== undefined) process.env.AI_GATEWAY_API_KEY = previousGateway
    if (previousOidc !== undefined) process.env.VERCEL_OIDC_TOKEN = previousOidc
  }
})

test('VercelAdapter omits ZDR for a per-model zdrOverrides exception', async () => {
  process.env.TEST_VERCEL_KEY = 'test-key'
  let body: Record<string, unknown> | undefined
  const fetchImpl = async (url: string, init?: RequestInit) => {
    if (url.endsWith('/models')) return new Response(JSON.stringify(catalogPayload), { status: 200 })
    body = JSON.parse(String(init?.body))
    return new Response('data: {"choices":[{"delta":{"content":"hi"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n', {
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
    })
  }
  const config = resolveConfig({
    apiKeyEnv: 'TEST_VERCEL_KEY',
    zdr: true,
    zdrOverrides: { 'deepseek/deepseek-v4.1-flash': false },
  })
  const adapter = new VercelAdapter({ ctx: fakeCtx(), getConfig: () => config, fetchImpl })
  for await (const _chunk of adapter.stream({
    provider: 'vercel',
    model: 'deepseek/deepseek-v4.1-flash',
    messages: [createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'hello' }] })],
  })) { /* consume */ }
  assert.equal(body?.providerOptions, undefined)
})

test('VercelAdapter explains ZDR refusal errors', async () => {
  process.env.TEST_VERCEL_KEY = 'test-key'
  const fetchImpl = async (url: string) => {
    if (url.endsWith('/models')) return new Response(JSON.stringify(catalogPayload), { status: 200 })
    return new Response(JSON.stringify({
      error: {
        message: 'No ZDR (Zero Data Retention) providers or ZDR-attested BYOK credentials available for model: deepseek/deepseek-v4.1-flash.',
        type: 'no_zdr_providers_available',
      },
    }), { status: 400, headers: { 'content-type': 'application/json' } })
  }
  const config = resolveConfig({ apiKeyEnv: 'TEST_VERCEL_KEY', zdr: true })
  const adapter = new VercelAdapter({ ctx: fakeCtx(), getConfig: () => config, fetchImpl })
  await assert.rejects(async () => {
    for await (const _chunk of adapter.stream({
      provider: 'vercel',
      model: 'deepseek/deepseek-v4.1-flash',
      messages: [createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'hello' }] })],
    })) { /* consume */ }
  }, (error: { code?: string; message?: string }) => {
    return error.code === 'INVALID_REQUEST' && /ZDR/.test(error.message ?? '') && /zdrOverrides/.test(error.message ?? '')
  })
})
