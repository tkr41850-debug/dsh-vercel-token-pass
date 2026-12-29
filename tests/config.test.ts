import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeApiBase, resolveAccountKey, resolveApiKey, resolveConfig, zdrModeFor } from '../src/config.ts'

const originalEnv = {
  AI_GATEWAY_API_KEY: process.env.AI_GATEWAY_API_KEY,
  VERCEL_OIDC_TOKEN: process.env.VERCEL_OIDC_TOKEN,
  TEST_GATEWAY_KEY: process.env.TEST_GATEWAY_KEY,
}

test.afterEach(() => {
  for (const [name, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
})

const noCredentials = { get: () => undefined } as never

test('normalizeApiBase adds /v1 and strips route suffixes', () => {
  assert.equal(normalizeApiBase(undefined), 'https://ai-gateway.vercel.sh/v1')
  assert.equal(normalizeApiBase('https://ai-gateway.vercel.sh'), 'https://ai-gateway.vercel.sh/v1')
  assert.equal(normalizeApiBase('https://ai-gateway.vercel.sh/v1/'), 'https://ai-gateway.vercel.sh/v1')
  assert.equal(normalizeApiBase('https://gateway.example/proxy/v1/chat/completions'), 'https://gateway.example/proxy/v1')
  assert.equal(normalizeApiBase('https://gateway.example/proxy'), 'https://gateway.example/proxy/v1')
  assert.throws(() => normalizeApiBase('https://user:pass@gateway.example/v1'), (error: { code?: string }) => error.code === 'INVALID_CONFIG')
  assert.throws(() => normalizeApiBase('not-a-url'), (error: { code?: string }) => error.code === 'INVALID_CONFIG')
})

test('resolveConfig applies defaults and rejects/ignores invalid optional values', () => {
  const config = resolveConfig({ featuredModelsOnly: false, maxOutputTokens: 0, contextWindowOverrides: { a: 10, b: -1, c: 'x' } as never, providerOrder: [' token-pass ', ''] })
  assert.equal(config.apiKeyEnv, 'AI_GATEWAY_API_KEY')
  assert.equal(config.apiBase, 'https://ai-gateway.vercel.sh/v1')
  assert.equal(config.featuredModelsOnly, false)
  assert.equal(config.maxOutputTokens, undefined)
  assert.deepEqual(config.contextWindowOverrides, { a: 10 })
  assert.deepEqual([...config.providerOrder], ['token-pass'])
})

test('resolveApiKey prefers literal config, then configured env, then AI_GATEWAY_API_KEY, then VERCEL_OIDC_TOKEN', async () => {
  delete process.env.AI_GATEWAY_API_KEY
  delete process.env.VERCEL_OIDC_TOKEN
  delete process.env.TEST_GATEWAY_KEY
  await assert.rejects(() => resolveApiKey(noCredentials, resolveConfig({ apiKeyEnv: 'TEST_GATEWAY_KEY' })), (error: { code?: string }) => error.code === 'MISSING_CREDENTIAL')

  process.env.TEST_GATEWAY_KEY = 'configured-key'
  assert.equal(await resolveApiKey(noCredentials, resolveConfig({ apiKeyEnv: 'TEST_GATEWAY_KEY' })), 'configured-key')

  process.env.AI_GATEWAY_API_KEY = 'gateway-key'
  assert.equal(await resolveApiKey(noCredentials, resolveConfig({ apiKeyEnv: 'TEST_GATEWAY_KEY' })), 'configured-key')
  assert.equal(await resolveApiKey(noCredentials, resolveConfig({})), 'gateway-key')

  delete process.env.AI_GATEWAY_API_KEY
  process.env.VERCEL_OIDC_TOKEN = 'oidc-token'
  assert.equal(await resolveApiKey(noCredentials, resolveConfig({})), 'oidc-token')

  assert.equal(await resolveApiKey(noCredentials, resolveConfig({ apiKey: 'literal-key' })), 'literal-key')
})

test('resolveApiKey resolves through the DSH credential service before the environment', async () => {
  process.env.AI_GATEWAY_API_KEY = 'env-key'
  const ctx = {
    get: () => ({
      resolve: async (ref: string) => ({ value: `stored:${ref}`, source: 'file' }),
    }),
  } as never
  assert.equal(await resolveApiKey(ctx, resolveConfig({})), 'stored:AI_GATEWAY_API_KEY')
})

test('resolveConfig supports ZDR, visible models, and live volatile references', () => {
  const config = resolveConfig({
    zdr: true,
    zdrOverrides: { 'zai/glm-5.3': false, 'deepseek/deepseek-v4.1-flash': true, ignored: 'no' as never },
    visibleModels: [' zai/glm-5.3 ', '', 'deepseek/deepseek-v4.1-flash'],
  })
  assert.equal(config.zdr, true)
  assert.deepEqual(config.zdrOverrides, { 'zai/glm-5.3': false, 'deepseek/deepseek-v4.1-flash': true })
  assert.deepEqual([...config.visibleModels], ['zai/glm-5.3', 'deepseek/deepseek-v4.1-flash'])
  assert.equal(zdrModeFor(config, 'zai/glm-5.3'), 'exempt')
  assert.equal(zdrModeFor(config, 'deepseek/deepseek-v4.1-flash'), 'on')
  assert.equal(zdrModeFor(resolveConfig({}), 'deepseek/deepseek-v4.1-flash'), 'off')

  const live = resolveConfig({
    featuredModelsOnly: Object.freeze({ get: () => false }),
    zdr: Object.freeze({ get: () => true }),
    apiKey: 'literal',
  } as never)
  assert.equal(live.featuredModelsOnly, false)
  assert.equal(live.zdr, true)
  assert.equal(live.apiKey, 'literal')
})

test('resolveConfig builds accounts, active account, and model account rules', () => {
  const config = resolveConfig({
    apiKeyEnv: 'PRIMARY_KEY',
    apiKey: 'primary-literal',
    accounts: [
      { label: 'Team B', apiKeyEnv: 'SECONDARY_KEY' },
      { label: 'Literal C', apiKey: 'third-literal' },
      { label: 'Empty' },
      { label: 'Duplicate', apiKeyEnv: 'SECONDARY_KEY' },
    ],
    activeAccount: 'TEAM_B_REF',
    modelAccountRules: [
      { models: ['zai/glm-5.3', ''], account: 'Team B' },
      { models: ['deepseek/deepseek-v4.1-flash'], account: 'Literal C' },
      { models: ['unknown/model'], account: 'missing-account' },
    ],
  })
  assert.deepEqual(config.accounts.map((account) => [account.id, account.label]), [
    ['default', 'Default'],
    ['SECONDARY_KEY', 'Team B'],
    ['account-3', 'Literal C'],
  ])
  assert.equal(config.accounts[0]?.apiKey, 'primary-literal')
  assert.equal(config.accounts[0]?.allowFallback, true)
  assert.equal(config.accounts[1]?.allowFallback, false)
  // activeAccount resolves by apiKeyEnv, id, or label; unknown ones are ignored.
  assert.equal(resolveConfig({ accounts: [{ apiKeyEnv: 'SECONDARY_KEY' }], activeAccount: 'SECONDARY_KEY' }).activeAccount, 'SECONDARY_KEY')
  assert.equal(resolveConfig({ accounts: [{ label: 'Team B', apiKeyEnv: 'SECONDARY_KEY' }], activeAccount: 'Team B' }).activeAccount, 'SECONDARY_KEY')
  assert.equal(resolveConfig({ apiKeyEnv: 'PRIMARY_KEY', activeAccount: 'PRIMARY_KEY' }).activeAccount, 'default')
  assert.equal(resolveConfig({ activeAccount: 'missing-account' }).activeAccount, undefined)
  assert.deepEqual(config.modelAccountRules, [
    { models: ['zai/glm-5.3'], account: 'SECONDARY_KEY' },
    { models: ['deepseek/deepseek-v4.1-flash'], account: 'account-3' },
  ])
})

test('resolveAccountKey uses fallbacks only for the default account', async () => {
  const originalPrimary = process.env.PRIMARY_KEY
  const originalSecondary = process.env.SECONDARY_KEY
  const originalGateway = process.env.AI_GATEWAY_API_KEY
  const originalOidc = process.env.VERCEL_OIDC_TOKEN
  delete process.env.PRIMARY_KEY
  delete process.env.SECONDARY_KEY
  process.env.AI_GATEWAY_API_KEY = 'gateway-fallback'
  try {
    const config = resolveConfig({
      apiKeyEnv: 'PRIMARY_KEY',
      accounts: [{ label: 'Team B', apiKeyEnv: 'SECONDARY_KEY' }, { label: 'Literal C', apiKey: 'third-literal' }],
    })
    assert.equal(await resolveAccountKey(noCredentials, config, config.accounts[0]!), 'gateway-fallback')
    assert.equal(await resolveAccountKey(noCredentials, config, config.accounts[1]!), undefined)
    assert.equal(await resolveAccountKey(noCredentials, config, config.accounts[2]!), 'third-literal')
    process.env.SECONDARY_KEY = 'secondary-value'
    assert.equal(await resolveAccountKey(noCredentials, config, config.accounts[1]!), 'secondary-value')
    delete process.env.PRIMARY_KEY
    delete process.env.SECONDARY_KEY
    delete process.env.AI_GATEWAY_API_KEY
    if (originalOidc !== undefined) process.env.VERCEL_OIDC_TOKEN = originalOidc
  } finally {
    if (originalPrimary === undefined) delete process.env.PRIMARY_KEY; else process.env.PRIMARY_KEY = originalPrimary
    if (originalSecondary === undefined) delete process.env.SECONDARY_KEY; else process.env.SECONDARY_KEY = originalSecondary
    if (originalGateway === undefined) delete process.env.AI_GATEWAY_API_KEY; else process.env.AI_GATEWAY_API_KEY = originalGateway
    if (originalOidc === undefined) delete process.env.VERCEL_OIDC_TOKEN; else process.env.VERCEL_OIDC_TOKEN = originalOidc
  }
})
