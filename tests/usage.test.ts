import test from 'node:test'
import assert from 'node:assert/strict'
import { Context } from '@deepseek-ai/cordis'
import { applyUsageRemote, CREDITS_DESCRIPTOR, creditsResultSchema, USAGE_REMOTE_PACKAGE } from '../src/usage-remote.ts'

test('applyUsageRemote registers the vercel/credits descriptor on Typert', async () => {
  const root = new Context()
  let contribution: { package?: string; invocations?: unknown[] } | undefined
  root.provide('typert', {
    register(value: { package?: string; invocations?: unknown[] }) {
      contribution = value
      return () => {}
    },
  })
  applyUsageRemote(root, { credits: async () => ({ accounts: [], fetchedAt: 1 }) })
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.equal(contribution?.package, USAGE_REMOTE_PACKAGE)
  assert.equal((contribution?.invocations?.[0] as { id?: string } | undefined)?.id, 'dsh-vercel-token-pass#vercel/credits')
  assert.equal(CREDITS_DESCRIPTOR.id, 'dsh-vercel-token-pass#vercel/credits')
  assert.equal(root.get('vercelUsage') !== undefined, true)
})

test('creditsResultSchema rejects malformed account rows', () => {
  assert.throws(() => creditsResultSchema.parse({ result: { accounts: [{ id: 'x' }], fetchedAt: 1 } }), /vercel\/credits result/)
  assert.throws(() => creditsResultSchema.parse({ result: { accounts: [], fetchedAt: 'x' } }), /vercel\/credits result/)
})
