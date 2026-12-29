import assert from 'node:assert/strict'

const mod = await import('../lib/index.js')
assert.equal(mod.name, 'llm-vercel')
assert.equal(mod.PROVIDER, 'vercel')
assert.equal(typeof mod.apply, 'function')

const configured = []
const adapters = []
const commands = []
const ctx = {
  llm: {
    registerConfigurableProviders(entries) { configured.push(...entries); return { dispose() {} } },
    registerAdapter(providers, adapter) { adapters.push({ providers, adapter }); return { dispose() {} } },
  },
  inject(deps, callback) {
    if (deps.includes('commands')) callback({ commands: { register(definition) { commands.push(definition); return () => {} } } })
  },
  logger: { info() {} },
}
mod.apply(ctx, {})
assert.equal(adapters.length, 1)
assert.deepEqual(adapters[0].providers, ['vercel'])
assert.equal(configured[0].provider, 'vercel')
assert.equal(adapters[0].adapter.providerInfo('vercel').name, 'Vercel AI Gateway')
assert.equal(commands.length, 1)
assert.equal(commands[0].name, 'vercel')
console.log('build ok: lib/index.js loads, registers the vercel provider and /vercel command')
