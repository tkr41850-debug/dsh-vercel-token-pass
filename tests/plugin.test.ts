import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, inject, name, Config, PROVIDER, resolveConfig } from '../src/index.ts'

test('Config schema defaults apiKeyEnv and accepts provider routing', () => {
  const config = resolveConfig(Config({ providerOrder: ['token-pass'], featuredModelsOnly: false }) ?? {})
  assert.equal(config.apiKeyEnv, 'AI_GATEWAY_API_KEY')
  assert.deepEqual([...config.providerOrder], ['token-pass'])
  assert.equal(config.featuredModelsOnly, false)

  const withAccounts = resolveConfig(Config({
    accounts: [{ label: 'Team B', apiKeyEnv: 'TEAM_B_KEY' }],
    activeAccount: 'TEAM_B_KEY',
    zdr: true,
    zdrOverrides: { 'zai/glm-5.3': false },
  }) ?? {})
  assert.deepEqual(withAccounts.accounts.map((account) => account.id), ['default', 'TEAM_B_KEY'])
  assert.equal(withAccounts.activeAccount, 'TEAM_B_KEY')
  assert.equal(withAccounts.zdr, true)
  assert.deepEqual(withAccounts.zdrOverrides, { 'zai/glm-5.3': false })
})

test('apply registers the vercel provider adapter and configurable card', () => {
  assert.equal(name, 'llm-vercel')
  assert.deepEqual([...inject], ['llm'])
  assert.equal(PROVIDER, 'vercel')
  const configured: Array<Record<string, unknown>> = []
  const adapters: Array<{ providers: string[]; adapter: { providerInfo: (provider: string) => unknown } }> = []
  const commands: unknown[] = []
  const ctx = {
    llm: {
      registerConfigurableProviders: (entries: Array<Record<string, unknown>>) => { configured.push(...entries); return { dispose() {} } },
      registerAdapter: (providers: string[], adapter: { providerInfo: (provider: string) => unknown }) => { adapters.push({ providers, adapter }); return { dispose() {} } },
    },
    logger: { info() {} },
    inject: (deps: string[], callback: (ctx: unknown) => void) => {
      if (deps.includes('commands')) {
        callback({ commands: { register: (definition: unknown) => { commands.push(definition); return () => {} } } })
      } else if (deps.includes('settings')) {
        callback({
          effect: (_fn: () => () => void) => () => {},
          settings: { configure: () => () => {} },
          fiber: {},
        })
      }
    },
  }
  apply(ctx as never, { apiKeyEnv: 'AI_GATEWAY_API_KEY' })
  assert.equal(configured.length, 1)
  assert.equal(configured[0]?.provider, 'vercel')
  assert.equal(configured[0]?.displayName, 'Vercel AI Gateway')
  assert.equal(configured[0]?.settingsNs, 'llm-vercel')
  assert.equal(adapters.length, 1)
  assert.deepEqual(adapters[0]?.providers, ['vercel'])
  const info = adapters[0]!.adapter.providerInfo('vercel')
  assert.deepEqual(info, { id: 'vercel', name: 'Vercel AI Gateway' })
})
