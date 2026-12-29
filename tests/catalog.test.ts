import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resolveConfig } from '../src/config.ts'
import {
  FEATURED_MODEL_IDS,
  FALLBACK_FEATURED_MODELS,
  listVercelModels,
  lookupVercelModel,
  parseVercelCatalog,
  resolveVercelModel,
} from '../src/catalog.ts'

const payload = {
  object: 'list',
  data: [
    {
      id: 'deepseek/deepseek-v4.1-flash',
      object: 'model',
      type: 'language',
      name: 'DeepSeek V4.1 Flash',
      context_window: 1048576,
      max_tokens: 32768,
      modalities: { input: ['text', 'image'], output: ['text'] },
      reasoning_options: [{ type: 'effort', values: ['none', 'low', 'high', 'max'] }],
      temperature: true,
    },
    {
      id: 'zai/glm-5.3',
      object: 'model',
      type: 'language',
      name: 'GLM 5.3',
      context_window: 1000000,
      max_tokens: 131072,
      modalities: { input: ['text'], output: ['text'] },
      reasoning_options: [{ type: 'effort', values: ['low', 'high', 'max'] }],
      temperature: true,
    },
    {
      id: 'acme/other-chat',
      object: 'model',
      type: 'language',
      name: 'Other Chat',
      context_window: 128000,
      max_tokens: 8192,
      modalities: { input: ['text'], output: ['text'] },
      reasoning_options: [],
      temperature: false,
    },
    { id: 'acme/image-gen', object: 'model', type: 'image', name: 'Image Gen' },
  ],
}

function mockFetch(body: unknown, status = 200): typeof fetch {
  return async () => new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

test('parseVercelCatalog normalizes language models and featured metadata', () => {
  const models = parseVercelCatalog(payload)
  assert.equal(models.length, 3)
  const ds = models.find((model) => model.id === 'deepseek/deepseek-v4.1-flash')
  assert.ok(ds)
  assert.equal(ds.contextWindow, 1048576)
  assert.equal(ds.maxTokens, 32768)
  assert.equal(ds.featured, true)
  assert.equal(ds.temperature, true)
  assert.equal(ds.description, 'Token Pass featured model')
  assert.deepEqual([...ds.inputModalities], ['text', 'image'])
  assert.deepEqual([...ds.reasoningEfforts], ['none', 'low', 'high', 'max'])
  const other = models.find((model) => model.id === 'acme/other-chat')
  assert.ok(other)
  assert.equal(other.featured, false)
  assert.equal(other.temperature, false)
})

test('listVercelModels filters to featured Token Pass models by default', async () => {
  const config = resolveConfig({})
  const models = await listVercelModels('vercel', config, mockFetch(payload))
  assert.deepEqual(models.map((model) => model.id), ['zai/glm-5.3', 'deepseek/deepseek-v4.1-flash'])
  const all = await listVercelModels('vercel', resolveConfig({ featuredModelsOnly: false }), mockFetch(payload))
  assert.equal(all.length, 3)
})

test('listVercelModels falls back to static Token Pass featured models when catalog fails', async () => {
  const config = resolveConfig({})
  const models = await listVercelModels('vercel', config, async () => { throw new Error('offline') })
  assert.equal(models.length, FEATURED_MODEL_IDS.length)
  assert.equal(models.length, FALLBACK_FEATURED_MODELS.length)
  assert.ok(models.some((model) => model.id === 'deepseek/deepseek-v4.1-flash'))
})

test('resolveVercelModel exposes context, default max tokens and reasoning efforts', async () => {
  const info = await resolveVercelModel('vercel', 'deepseek/deepseek-v4.1-flash', resolveConfig({ maxOutputTokens: 16384 }), mockFetch(payload))
  assert.equal(info.provider, 'vercel')
  assert.equal(info.name, 'DeepSeek V4.1 Flash')
  assert.equal(info.context?.contextWindow, 1048576)
  assert.equal(info.defaultMaxTokens, 16384)
  assert.equal(info.toolUpdate, 'addition-only')
  assert.deepEqual(info.reasoning?.efforts.map((effort) => effort.id), ['none', 'low', 'high', 'max'])
})

test('resolveVercelModel applies modelNames and context overrides and tolerates unknown models', async () => {
  const config = resolveConfig({
    modelNames: { 'zai/glm-5.3': 'GLM 5.3 (custom)' },
    contextWindowOverrides: { 'zai/glm-5.3': 500000 },
  })
  const info = await resolveVercelModel('vercel', 'zai/glm-5.3', config, mockFetch(payload))
  assert.equal(info.name, 'GLM 5.3 (custom)')
  assert.equal(info.context?.contextWindow, 500000)
  const unknown = await resolveVercelModel('vercel', 'acme/unknown', resolveConfig({}), mockFetch(payload))
  assert.deepEqual(unknown, { provider: 'vercel', id: 'acme/unknown', name: 'acme/unknown', inputModalities: ['text'] })
  const lookup = await lookupVercelModel(resolveConfig({}), 'acme/other-chat', mockFetch(payload))
  assert.equal(lookup?.name, 'Other Chat')
})

test('listVercelModels honors visibleModels and adds Token Pass badges', async () => {
  const config = resolveConfig({ visibleModels: ['acme/other-chat', 'zai/glm-5.3'] })
  const models = await listVercelModels('vercel', config, mockFetch(payload))
  assert.deepEqual(models.map((model) => model.id), ['zai/glm-5.3', 'acme/other-chat'])
  const featured = models.find((model) => model.id === 'zai/glm-5.3')
  assert.deepEqual(featured?.badge, { text: { en: 'Token Pass' }, tone: 'info' })
  assert.match(featured?.description ?? '', /Token Pass featured model/)
  const plain = await listVercelModels('vercel', resolveConfig({ featuredModelsOnly: false }), mockFetch(payload))
  assert.ok(plain.some((model) => model.id === 'acme/other-chat'))
  assert.ok(!plain.find((model) => model.id === 'acme/other-chat')?.badge)
})

test('listVercelModels writes and falls back to modelsCachePath when offline', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'vercel-catalog-'))
  try {
    const cache = join(dir, 'nested', 'models.json')
    const config = resolveConfig({ modelsCachePath: cache, featuredModelsOnly: false })
    await listVercelModels('vercel', config, mockFetch(payload))
    const stored = JSON.parse(await readFile(cache, 'utf8'))
    assert.equal(stored.version, 1)
    assert.equal(stored.apiBase, config.apiBase)
    const offline = await listVercelModels('vercel', config, async () => { throw new Error('offline') })
    assert.deepEqual(offline.map((model) => model.id), ['deepseek/deepseek-v4.1-flash', 'zai/glm-5.3', 'acme/other-chat'])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('listVercelModels ignores a cache for another apiBase', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'vercel-catalog-'))
  try {
    const cache = join(dir, 'models.json')
    await listVercelModels('vercel', resolveConfig({ modelsCachePath: cache }), mockFetch(payload))
    const otherBase = resolveConfig({ apiBase: 'https://other.example/v1', modelsCachePath: cache })
    const models = await listVercelModels('vercel', otherBase, async () => { throw new Error('offline') })
    assert.equal(models.length, FEATURED_MODEL_IDS.length)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
