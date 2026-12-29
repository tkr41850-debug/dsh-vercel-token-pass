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
    sessionId: 'sess-1' as never,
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
  assert.deepEqual(body.providerOptions, { gateway: { zeroDataRetention: true, sessionId: 'sess-1' } })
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

function streamFrom(adapter: VercelAdapter, overrides: Partial<Parameters<VercelAdapter['stream']>[0]> = {}) {
  return adapter.stream({
    provider: 'vercel',
    model: 'deepseek/deepseek-v4.1-flash',
    messages: [createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'hello' }] })],
    ...overrides,
  })
}

test('VercelAdapter rotates to the next account on 429 and reuses the healthy account', async () => {
  const chatAuths: string[] = []
  const fetchImpl = async (url: string, init?: RequestInit) => {
    if (url.endsWith('/models')) return new Response(JSON.stringify(catalogPayload), { status: 200 })
    const auth = String((init?.headers as Record<string, string>).authorization)
    chatAuths.push(auth)
    if (auth === 'Bearer key-a') {
      return new Response(JSON.stringify({ error: { message: 'Your Vercel Token Pass 5-hour limit is used up. Retry after 2026-12-29T05:00:00Z.', type: 'rate_limit_exceeded' } }), {
        status: 429,
        headers: { 'content-type': 'application/json', 'retry-after': '60' },
      })
    }
    return new Response('data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n', {
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
    })
  }
  const config = resolveConfig({
    apiKey: 'key-a',
    accounts: [{ label: 'Team B', apiKey: 'key-b' }],
  })
  const adapter = new VercelAdapter({ ctx: fakeCtx(), getConfig: () => config, fetchImpl })

  for (let call = 0; call < 2; call += 1) {
    for await (const _chunk of streamFrom(adapter)) { /* consume */ }
  }
  assert.deepEqual(chatAuths, ['Bearer key-a', 'Bearer key-b', 'Bearer key-b'])
  const statuses = adapter.accountStatus()
  assert.equal(statuses[0]?.id, 'default')
  assert.equal(typeof statuses[0]?.cooldownUntil, 'number')
  assert.equal(statuses[0]?.reason, 'rate-limit')
  assert.equal(statuses[1]?.cooldownUntil, undefined)
})

test('VercelAdapter honors activeAccount and modelAccountRules', async () => {
  const chatAuths: string[] = []
  const fetchImpl = async (url: string, init?: RequestInit) => {
    if (url.endsWith('/models')) return new Response(JSON.stringify(catalogPayload), { status: 200 })
    chatAuths.push(String((init?.headers as Record<string, string>).authorization))
    return new Response('data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n', {
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
    })
  }
  const ruleConfig = resolveConfig({
    apiKey: 'key-a',
    accounts: [{ label: 'Team B', apiKey: 'key-b' }],
    modelAccountRules: [{ models: ['deepseek/deepseek-v4.1-flash'], account: 'Team B' }],
  })
  const ruleAdapter = new VercelAdapter({ ctx: fakeCtx(), getConfig: () => ruleConfig, fetchImpl })
  for await (const _chunk of streamFrom(ruleAdapter)) { /* consume */ }
  for await (const _chunk of streamFrom(ruleAdapter, { model: 'zai/glm-5.3' })) { /* consume */ }

  const pinnedConfig = resolveConfig({
    apiKey: 'key-a',
    accounts: [{ label: 'Team B', apiKey: 'key-b' }],
    activeAccount: 'Team B',
  })
  const pinnedAdapter = new VercelAdapter({ ctx: fakeCtx(), getConfig: () => pinnedConfig, fetchImpl })
  for await (const _chunk of streamFrom(pinnedAdapter)) { /* consume */ }
  assert.deepEqual(chatAuths, ['Bearer key-b', 'Bearer key-a', 'Bearer key-b'])
})

test('VercelAdapter rotates on Token Pass scope 403 without cooling the scoped account down', async () => {
  const chatAuths: string[] = []
  const fetchImpl = async (url: string, init?: RequestInit) => {
    if (url.endsWith('/models')) return new Response(JSON.stringify(catalogPayload), { status: 200 })
    const auth = String((init?.headers as Record<string, string>).authorization)
    const body = JSON.parse(String(init?.body))
    chatAuths.push(`${auth}:${body.model}`)
    if (auth === 'Bearer key-a' && body.model !== 'deepseek/deepseek-v4.1-flash') {
      return new Response(JSON.stringify({ error: { message: 'This API key is scoped to Token Pass and can only be used with Token Pass models.', type: 'no_providers_available' } }), {
        status: 403,
        headers: { 'content-type': 'application/json' },
      })
    }
    return new Response('data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n', {
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
    })
  }
  const config = resolveConfig({ apiKey: 'key-a', accounts: [{ label: 'Team B', apiKey: 'key-b' }] })
  const adapter = new VercelAdapter({ ctx: fakeCtx(), getConfig: () => config, fetchImpl })
  for await (const _chunk of streamFrom(adapter, { model: 'acme/not-featured' })) { /* consume */ }
  assert.equal(adapter.accountStatus()[0]?.cooldownUntil, undefined)
  for await (const _chunk of streamFrom(adapter)) { /* consume */ }
  assert.deepEqual(chatAuths, [
    'Bearer key-a:acme/not-featured',
    'Bearer key-b:acme/not-featured',
    'Bearer key-a:deepseek/deepseek-v4.1-flash',
  ])
})

test('VercelAdapter reports cooling-down when every account is exhausted', async () => {
  let chatCalls = 0
  const fetchImpl = async (url: string) => {
    if (url.endsWith('/models')) return new Response(JSON.stringify(catalogPayload), { status: 200 })
    chatCalls += 1
    return new Response(JSON.stringify({ error: { message: 'Your Vercel Token Pass 5-hour limit is used up.', type: 'rate_limit_exceeded' } }), {
      status: 429,
      headers: { 'content-type': 'application/json', 'retry-after': '120' },
    })
  }
  const config = resolveConfig({ apiKey: 'key-a', accounts: [{ label: 'Team B', apiKey: 'key-b' }] })
  const adapter = new VercelAdapter({ ctx: fakeCtx(), getConfig: () => config, fetchImpl })
  await assert.rejects(async () => {
    for await (const _chunk of streamFrom(adapter)) { /* consume */ }
  }, (error: { code?: string; failure?: { status?: number } }) => error.code === 'RATE_LIMIT' && error.failure?.status === 429)
  assert.equal(chatCalls, 2)
  await assert.rejects(async () => {
    for await (const _chunk of streamFrom(adapter)) { /* consume */ }
  }, (error: { code?: string; message?: string }) => error.code === 'RATE_LIMIT' && /cooling down/.test(error.message ?? ''))
  assert.equal(chatCalls, 2)
})

test('VercelAdapter rotates from a 402 budget rejection to the next account', async () => {
  const seen: string[] = []
  const fetchImpl = async (url: string, init?: RequestInit) => {
    if (url.endsWith('/models')) return new Response(JSON.stringify(catalogPayload), { status: 200 })
    const authorization = String((init?.headers as Record<string, string>).authorization)
    seen.push(authorization)
    if (authorization === 'Bearer budget-key') {
      return new Response(JSON.stringify({ error: { message: 'API key budget exceeded. Current spend: $10.00, limit: $10.00.', type: 'quota_for_entity_exceeded' } }), {
        status: 402,
        headers: { 'content-type': 'application/json' },
      })
    }
    return new Response('data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n', {
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
    })
  }
  const config = resolveConfig({
    accounts: [
      { label: 'Budgeted', apiKey: 'budget-key' },
      { label: 'Backup', apiKey: 'backup-key' },
    ],
  })
  const adapter = new VercelAdapter({ ctx: fakeCtx(), getConfig: () => config, fetchImpl })
  const chunks = []
  for await (const chunk of adapter.stream({
    provider: 'vercel',
    model: 'deepseek/deepseek-v4.1-flash',
    messages: [createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'hello' }] })],
  })) chunks.push(chunk)
  assert.deepEqual(seen, ['Bearer budget-key', 'Bearer backup-key'])
  assert.equal(chunks.find((chunk) => chunk.type === 'text-delta')?.text, 'ok')
  const budgeted = adapter.accountStatus().find((account) => account.id === 'account-2')
  assert.equal(budgeted?.reason, 'quota')
  assert.ok((budgeted?.cooldownUntil ?? 0) > Date.now())
})

test('VercelAdapter reports credits per configured account without exposing keys', async () => {
  const requests: string[] = []
  const fetchImpl = async (url: string, init?: RequestInit) => {
    requests.push(`${url} ${String((init?.headers as Record<string, string>).authorization)}`)
    return new Response(JSON.stringify({
      balance: '5.00',
      token_pass: { remaining: '9.00', resets_at: '2027-01-01T00:00:00.000Z', window: { limit: '4.00', used: '1.00', started_at: null, resets_at: null } },
      total_used: '3.00',
    }), { status: 200 })
  }
  const config = resolveConfig({ accounts: [{ label: 'Team B', apiKey: 'team-b-key' }] })
  const adapter = new VercelAdapter({ ctx: fakeCtx(), getConfig: () => config, fetchImpl })
  const report = await adapter.accountCredits()
  assert.equal(report.accounts.length, 1)
  assert.equal(report.accounts[0]?.id, 'account-2')
  assert.equal(report.accounts[0]?.credits?.tokenPass?.remaining, '9.00')
  assert.ok(requests[0]?.startsWith('https://ai-gateway.vercel.sh/v1/credits Bearer team-b-key'))
})
