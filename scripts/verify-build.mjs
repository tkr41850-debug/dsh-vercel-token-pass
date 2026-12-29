import assert from 'node:assert/strict'

const mod = await import('../lib/index.js')
assert.equal(mod.name, 'llm-vercel')
assert.equal(mod.PROVIDER, 'vercel')
assert.equal(typeof mod.apply, 'function')

const configured = []
const adapters = []
const ctx = {
  llm: {
    registerConfigurableProviders(entries) { configured.push(...entries); return { dispose() {} } },
    registerAdapter(providers, adapter) { adapters.push({ providers, adapter }); return { dispose() {} } },
  },
  logger: { info() {} },
}
mod.apply(ctx, {})
assert.equal(adapters.length, 1)
assert.deepEqual(adapters[0].providers, ['vercel'])
assert.equal(configured[0].provider, 'vercel')
assert.equal(adapters[0].adapter.providerInfo('vercel').name, 'Vercel AI Gateway')
console.log('build ok: lib/index.js loads and registers the vercel provider')
