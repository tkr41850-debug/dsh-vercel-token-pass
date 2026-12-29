import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchVercelCredits, parseVercelCredits } from '../src/credits.ts'

const payload = {
  balance: '95.50',
  token_pass: {
    remaining: '12.34',
    resets_at: '2027-01-01T00:00:00.000Z',
    window: {
      limit: '4.00',
      used: '1.25',
      started_at: '2026-12-29T12:00:00.000Z',
      resets_at: '2026-12-29T17:00:00.000Z',
    },
  },
  total_used: '4.50',
}

test('parseVercelCredits normalizes credit and Token Pass window fields', () => {
  assert.deepEqual(parseVercelCredits(payload), {
    balance: '95.50',
    totalUsed: '4.50',
    tokenPass: {
      remaining: '12.34',
      resetsAt: '2027-01-01T00:00:00.000Z',
      window: {
        limit: '4.00',
        used: '1.25',
        startedAt: '2026-12-29T12:00:00.000Z',
        resetsAt: '2026-12-29T17:00:00.000Z',
      },
    },
  })
})

test('parseVercelCredits accepts teams without Token Pass or a 5-hour window', () => {
  assert.deepEqual(parseVercelCredits({ balance: '0', token_pass: null, total_used: '0' }), {
    balance: '0',
    totalUsed: '0',
    tokenPass: null,
  })
  assert.deepEqual(parseVercelCredits({
    balance: '0',
    token_pass: { remaining: '20.00', resets_at: '2027-01-01T00:00:00.000Z', window: null },
    total_used: '0',
  }).tokenPass, { remaining: '20.00', resetsAt: '2027-01-01T00:00:00.000Z', window: null })
})

test('fetchVercelCredits calls /v1/credits with the account key', async () => {
  let url = ''
  let authorization = ''
  const credits = await fetchVercelCredits({
    apiBase: 'https://ai-gateway.vercel.sh/v1',
    apiKey: 'secret-key',
    fetchImpl: async (input, init) => {
      url = input
      authorization = String((init?.headers as Record<string, string>).authorization)
      return new Response(JSON.stringify(payload), { status: 200 })
    },
  })
  assert.equal(url, 'https://ai-gateway.vercel.sh/v1/credits')
  assert.equal(authorization, 'Bearer secret-key')
  assert.equal(credits.tokenPass?.window?.used, '1.25')
})

test('fetchVercelCredits reports HTTP errors with the response detail', async () => {
  await assert.rejects(async () => fetchVercelCredits({
    apiBase: 'https://ai-gateway.vercel.sh/v1',
    apiKey: 'bad-key',
    fetchImpl: async () => new Response('{"error":{"message":"Invalid API key"}}', { status: 401 }),
  }), /HTTP 401.*Invalid API key/)
})
