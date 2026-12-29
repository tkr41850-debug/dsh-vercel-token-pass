import test from 'node:test'
import assert from 'node:assert/strict'
import { commandDefinition } from '../src/commands.ts'
import { resolveConfig } from '../src/config.ts'

test('/vercel reports provider details, ZDR state, limits, and dashboard link', async () => {
  const definition = commandDefinition({
    ctx: { get: () => undefined } as never,
    config: () => resolveConfig({
      apiKey: 'literal-key',
      zdr: true,
      zdrOverrides: { 'zai/glm-5.3': false },
      visibleModels: ['deepseek/deepseek-v4.1-flash', 'zai/glm-5.3'],
      providerOrder: ['token-pass'],
    }),
    adapter: {
      listModels: async () => [{}, {}],
      accountStatus: () => [
        { id: 'default', label: 'Default' },
        { id: 'TEAM_B', label: 'Team B', cooldownUntil: Date.now() + 60_000, reason: 'rate-limit' },
      ],
    } as never,
  })
  assert.equal(definition.name, 'vercel')
  const result = await definition.handler({} as never)
  assert.equal(result.kind, 'success')
  assert.match(result.text ?? '', /Vercel AI Gateway/)
  assert.match(result.text ?? '', /Credential: configured \(1\/1 accounts configured/)
  assert.match(result.text ?? '', /Models: 2 visible \(2 explicit visibleModels\)/)
  assert.match(result.text ?? '', /ZDR: on \(exempt: zai\/glm-5\.3\)/)
  assert.match(result.text ?? '', /Token Pass \(\$5\/month\): 5-hour window/)
  assert.match(result.text ?? '', /no weekly window/)
  assert.match(result.text ?? '', /Token Pass Plus \(\$20\/month\)/)
  assert.match(result.text ?? '', /Accounts: 2 \(automatic rotation\): default\(Default\), TEAM_B\(Team B, cooling until/) 
  assert.match(result.text ?? '', /Model account rules: 0/)
  assert.match(result.text ?? '', /%2Fai-gateway%2Ftoken-pass/)
})
