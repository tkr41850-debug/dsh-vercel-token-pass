import test from 'node:test'
import assert from 'node:assert/strict'
import { Context } from '@deepseek-ai/cordis'
import { applyUsageRemote, CREDITS_DESCRIPTOR, creditsResultSchema, pricesResultSchema, USAGE_REMOTE_PACKAGE } from '../src/usage-remote.ts'

test('applyUsageRemote registers the vercel/credits descriptor on Typert', async () => {
  const root = new Context()
  let contribution: { package?: string; invocations?: unknown[] } | undefined
  root.provide('typert', {
    register(value: { package?: string; invocations?: unknown[] }) {
      contribution = value
      return () => {}
    },
  })
  applyUsageRemote(root, {
    credits: async () => ({ accounts: [], fetchedAt: 1 }),
    prices: async () => ({ models: [], fetchedAt: 1 }),
  })
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.equal(contribution?.package, USAGE_REMOTE_PACKAGE)
  assert.deepEqual((contribution?.invocations as { id?: string }[]).map((row) => row.id), [
    'dsh-vercel-token-pass#vercel/credits',
    'dsh-vercel-token-pass#vercel/prices',
  ])
  assert.equal(CREDITS_DESCRIPTOR.id, 'dsh-vercel-token-pass#vercel/credits')
  assert.equal(root.get('vercelUsage') !== undefined, true)
})

test('creditsResultSchema rejects malformed account rows', () => {
  assert.throws(() => creditsResultSchema.parse({ result: { accounts: [{ id: 'x' }], fetchedAt: 1 } }), /vercel\/credits result/)
  assert.throws(() => creditsResultSchema.parse({ result: { accounts: [], fetchedAt: 'x' } }), /vercel\/credits result/)
})

test('pricesResultSchema validates live price rows and tiers', () => {
  const parsed = pricesResultSchema.parse({
    result: {
      models: [{
        id: 'deepseek/deepseek-v4.1-flash',
        name: 'DeepSeek V4.1 Flash',
        featured: true,
        input: '0.0000003',
        output: '0.0000012',
        inputTiers: [{ cost: '0.0000003', min: 0, max: 1000 }, { cost: '0.0000006', min: 1000 }],
        variesByProvider: true,
      }],
      fetchedAt: 1,
    },
  })
  assert.equal(parsed.models[0]?.inputTiers?.length, 2)
  assert.equal(parsed.models[0]?.variesByProvider, true)
  assert.throws(() => pricesResultSchema.parse({ result: { models: [{ id: 'x' }], fetchedAt: 1 } }), /invalid models\[0\]\.name/)
  assert.throws(() => pricesResultSchema.parse({ result: { models: [], fetchedAt: 'x' } }), /vercel\/prices result/)
})
