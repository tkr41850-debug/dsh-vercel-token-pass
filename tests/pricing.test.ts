import test from 'node:test'
import assert from 'node:assert/strict'
import { parseVercelCatalog, parseVercelPricing } from '../src/catalog.ts'
import { toVercelPriceRow } from '../src/model-prices.ts'

test('parseVercelCatalog captures live pricing, tiers, fast and regional rates', () => {
  const models = parseVercelCatalog({
    data: [{
      id: 'deepseek/deepseek-v4.1-flash',
      name: 'DeepSeek V4.1 Flash',
      type: 'language',
      context_window: 1048576,
      max_tokens: 32768,
      pricing: {
        input: '0.0000003',
        output: '0.0000012',
        input_cache_read: '0.000000007',
        input_tiers: [{ cost: '0.0000003', min: 0, max: 1000 }, { cost: '0.0000006', min: 1000 }],
        varies_by_provider: true,
        fast: { input: '0.0000006', output: '0.0000024' },
        regional: { us: { input: '0.0000003', output: '0.0000012' } },
      },
    }],
  })
  assert.equal(models.length, 1)
  const model = models[0]
  assert.ok(model)
  assert.deepEqual(model.pricing, {
    input: '0.0000003',
    output: '0.0000012',
    inputCacheRead: '0.000000007',
    inputTiers: [{ cost: '0.0000003', min: 0, max: 1000 }, { cost: '0.0000006', min: 1000 }],
    variesByProvider: true,
    fast: { input: '0.0000006', output: '0.0000024' },
    regional: { us: { input: '0.0000003', output: '0.0000012' } },
  })
  const row = toVercelPriceRow(model)
  assert.equal(row.input, '0.0000003')
  assert.equal(row.fastInput, '0.0000006')
  assert.equal(row.variesByProvider, true)
  assert.equal(row.inputTiers?.length, 2)
})

test('parseVercelPricing ignores malformed blocks and empty pricing', () => {
  assert.equal(parseVercelPricing(undefined), undefined)
  assert.equal(parseVercelPricing({}), undefined)
  assert.equal(parseVercelPricing({ input: true }), undefined)
  assert.equal(parseVercelPricing({ unknown: 'x' }), undefined)
})
