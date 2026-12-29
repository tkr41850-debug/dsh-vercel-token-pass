/** Live `/v1/models` list prices normalized for the settings page. */
import type { VercelCatalogModel, VercelPriceTier } from './catalog.ts'

export interface VercelPriceRow {
  id: string
  name: string
  featured: boolean
  input?: string
  output?: string
  inputCacheRead?: string
  inputCacheWrite?: string
  inputTiers?: VercelPriceTier[]
  outputTiers?: VercelPriceTier[]
  fastInput?: string
  fastOutput?: string
  variesByProvider?: boolean
}

export interface VercelPriceReport {
  models: VercelPriceRow[]
  fetchedAt: number
}

export function toVercelPriceRow(model: VercelCatalogModel): VercelPriceRow {
  const pricing = model.pricing
  const row: VercelPriceRow = { id: model.id, name: model.name, featured: model.featured }
  if (pricing?.input !== undefined) row.input = pricing.input
  if (pricing?.output !== undefined) row.output = pricing.output
  if (pricing?.inputCacheRead !== undefined) row.inputCacheRead = pricing.inputCacheRead
  if (pricing?.inputCacheWrite !== undefined) row.inputCacheWrite = pricing.inputCacheWrite
  if (pricing?.inputTiers !== undefined) row.inputTiers = pricing.inputTiers
  if (pricing?.outputTiers !== undefined) row.outputTiers = pricing.outputTiers
  if (pricing?.fast?.input !== undefined) row.fastInput = pricing.fast.input
  if (pricing?.fast?.output !== undefined) row.fastOutput = pricing.fast.output
  if (pricing?.variesByProvider === true) row.variesByProvider = true
  return row
}
