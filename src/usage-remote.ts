/**
 * Host-side usage Remote for the Vercel settings page.
 *
 * The browser never sees an API key. This service resolves the configured
 * accounts on the Host, asks AI Gateway `/v1/credits` for each one, and returns
 * only normalized credit and Token Pass window figures over Typert.
 */
import type { Context } from '@deepseek-ai/cordis'
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import type { AccountCreditsResult, VercelCreditsReport } from './credits.ts'
import type { VercelPriceReport, VercelPriceRow } from './model-prices.ts'

export const USAGE_REMOTE_PACKAGE = 'dsh-vercel-token-pass'
export const USAGE_REMOTE_SERVICE = 'vercelUsage'
export const USAGE_REMOTE_NAMESPACE = 'vercel'
export const CREDITS_ENDPOINT = 'vercel/credits'
export const PRICES_ENDPOINT = 'vercel/prices'

export interface UsageRemoteDeps {
  credits: () => Promise<VercelCreditsReport>
  prices: () => Promise<VercelPriceReport>
}

function record(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new TypeError(`vercel/credits result: invalid ${field}`)
  }
  return value as Record<string, unknown>
}

function stringField(source: Record<string, unknown>, key: string, field: string): string {
  if (typeof source[key] !== 'string') throw new TypeError(`vercel/credits result: invalid ${field}`)
  return source[key] as string
}

function booleanField(source: Record<string, unknown>, key: string, field: string): boolean {
  if (typeof source[key] !== 'boolean') throw new TypeError(`vercel/credits result: invalid ${field}`)
  return source[key] as boolean
}

function optionalString(source: Record<string, unknown>, key: string, field: string): string | undefined {
  if (source[key] === undefined) return undefined
  return stringField(source, key, field)
}

function nullableString(source: Record<string, unknown>, key: string, field: string): string | null {
  const value = source[key]
  if (value === null || value === undefined) return null
  return stringField(source, key, field)
}

function parseCredits(value: unknown, field: string) {
  const source = record(value, field)
  const rawPass = source.tokenPass
  let tokenPass: unknown = null
  if (rawPass !== null && rawPass !== undefined) {
    const pass = record(rawPass, `${field}.tokenPass`)
    const rawWindow = pass.window
    let window: unknown = null
    if (rawWindow !== null && rawWindow !== undefined) {
      const row = record(rawWindow, `${field}.tokenPass.window`)
      window = {
        limit: stringField(row, 'limit', `${field}.tokenPass.window.limit`),
        used: stringField(row, 'used', `${field}.tokenPass.window.used`),
        startedAt: nullableString(row, 'startedAt', `${field}.tokenPass.window.startedAt`),
        resetsAt: nullableString(row, 'resetsAt', `${field}.tokenPass.window.resetsAt`),
      }
    }
    tokenPass = {
      remaining: nullableString(pass, 'remaining', `${field}.tokenPass.remaining`),
      resetsAt: nullableString(pass, 'resetsAt', `${field}.tokenPass.resetsAt`),
      window,
    }
  }
  return {
    balance: stringField(source, 'balance', `${field}.balance`),
    totalUsed: stringField(source, 'totalUsed', `${field}.totalUsed`),
    tokenPass,
  }
}

function parseAccount(value: unknown): AccountCreditsResult {
  const source = record(value, 'account')
  const credits = source.credits === undefined
    ? undefined
    : parseCredits(source.credits, 'account.credits') as NonNullable<AccountCreditsResult['credits']>
  const account: AccountCreditsResult = {
    id: stringField(source, 'id', 'account.id'),
    label: stringField(source, 'label', 'account.label'),
    configured: booleanField(source, 'configured', 'account.configured'),
    ...(credits === undefined ? {} : { credits }),
  }
  const error = optionalString(source, 'error', 'account.error')
  if (error !== undefined) account.error = error
  return account
}

/** Strict result codec shared with the client descriptor. */
export const creditsResultSchema = {
  parse(value: unknown): VercelCreditsReport {
    const wrapper = record(value, 'result')
    const result = record(wrapper.result, 'result')
    if (!Array.isArray(result.accounts)) throw new TypeError('vercel/credits result: invalid accounts')
    const accounts = result.accounts.map(parseAccount)
    if (typeof result.fetchedAt !== 'number' || !Number.isFinite(result.fetchedAt)) {
      throw new TypeError('vercel/credits result: invalid fetchedAt')
    }
    const report: VercelCreditsReport = { accounts, fetchedAt: result.fetchedAt }
    const error = optionalString(result, 'error', 'error')
    if (error !== undefined) report.error = error
    return report
  },
}

function makeCodec(typeSymbol: string, schema: { parse(value: unknown): unknown }) {
  return { mode: 'strict' as const, typeSymbol, create: () => schema }
}

export const CREDITS_DESCRIPTOR = {
  id: `${USAGE_REMOTE_PACKAGE}#${CREDITS_ENDPOINT}`,
  service: USAGE_REMOTE_SERVICE,
  namespace: USAGE_REMOTE_NAMESPACE,
  method: 'credits',
  invocation: { kind: 'direct' },
  parameters: [],
  result: makeCodec(`${USAGE_REMOTE_PACKAGE}#VercelCreditsReport`, creditsResultSchema),
}

function optionalPriceString(source: Record<string, unknown>, key: string, field: string): string | undefined {
  const value = source[key]
  if (value === undefined) return undefined
  if (typeof value !== 'string') throw new TypeError(`vercel/prices result: invalid ${field}`)
  return value
}

function parsePriceTier(value: unknown, field: string) {
  const source = record(value, field)
  const cost = stringField(source, 'cost', `${field}.cost`)
  const tier: { cost: string; min?: number; max?: number } = { cost }
  if (source.min !== undefined) {
    if (typeof source.min !== 'number' || !Number.isFinite(source.min)) throw new TypeError(`vercel/prices result: invalid ${field}.min`)
    tier.min = source.min
  }
  if (source.max !== undefined) {
    if (typeof source.max !== 'number' || !Number.isFinite(source.max)) throw new TypeError(`vercel/prices result: invalid ${field}.max`)
    tier.max = source.max
  }
  return tier
}

function parsePriceTiers(source: Record<string, unknown>, key: string, field: string) {
  const value = source[key]
  if (value === undefined) return undefined
  if (!Array.isArray(value)) throw new TypeError(`vercel/prices result: invalid ${field}`)
  return value.map((tier, index) => parsePriceTier(tier, `${field}[${index}]`))
}

function parsePriceRow(value: unknown, field: string): VercelPriceRow {
  const source = record(value, field)
  const row: VercelPriceRow = {
    id: stringField(source, 'id', `${field}.id`),
    name: stringField(source, 'name', `${field}.name`),
    featured: booleanField(source, 'featured', `${field}.featured`),
  }
  const input = optionalPriceString(source, 'input', `${field}.input`)
  const output = optionalPriceString(source, 'output', `${field}.output`)
  const inputCacheRead = optionalPriceString(source, 'inputCacheRead', `${field}.inputCacheRead`)
  const inputCacheWrite = optionalPriceString(source, 'inputCacheWrite', `${field}.inputCacheWrite`)
  const fastInput = optionalPriceString(source, 'fastInput', `${field}.fastInput`)
  const fastOutput = optionalPriceString(source, 'fastOutput', `${field}.fastOutput`)
  if (input !== undefined) row.input = input
  if (output !== undefined) row.output = output
  if (inputCacheRead !== undefined) row.inputCacheRead = inputCacheRead
  if (inputCacheWrite !== undefined) row.inputCacheWrite = inputCacheWrite
  if (fastInput !== undefined) row.fastInput = fastInput
  if (fastOutput !== undefined) row.fastOutput = fastOutput
  const inputTiers = parsePriceTiers(source, 'inputTiers', `${field}.inputTiers`)
  const outputTiers = parsePriceTiers(source, 'outputTiers', `${field}.outputTiers`)
  if (inputTiers !== undefined) row.inputTiers = inputTiers
  if (outputTiers !== undefined) row.outputTiers = outputTiers
  if (source.variesByProvider !== undefined) row.variesByProvider = booleanField(source, 'variesByProvider', `${field}.variesByProvider`)
  return row
}

/** Strict result codec shared with the client price descriptor. */
export const pricesResultSchema = {
  parse(value: unknown): VercelPriceReport {
    const wrapper = record(value, 'result')
    const result = record(wrapper.result, 'result')
    if (!Array.isArray(result.models)) throw new TypeError('vercel/prices result: invalid models')
    const models = result.models.map((row, index) => parsePriceRow(row, `models[${index}]`))
    if (typeof result.fetchedAt !== 'number' || !Number.isFinite(result.fetchedAt)) {
      throw new TypeError('vercel/prices result: invalid fetchedAt')
    }
    return { models, fetchedAt: result.fetchedAt }
  },
}

export const PRICES_DESCRIPTOR = {
  id: `${USAGE_REMOTE_PACKAGE}#${PRICES_ENDPOINT}`,
  service: USAGE_REMOTE_SERVICE,
  namespace: USAGE_REMOTE_NAMESPACE,
  method: 'prices',
  invocation: { kind: 'direct' },
  parameters: [],
  result: makeCodec(`${USAGE_REMOTE_PACKAGE}#VercelPriceReport`, pricesResultSchema),
}

export class VercelUsageService extends TypertRemoteService {
  constructor(ctx: Context, private readonly deps: UsageRemoteDeps) {
    super(ctx, USAGE_REMOTE_SERVICE, { namespace: USAGE_REMOTE_NAMESPACE })
  }

  async credits(): Promise<VercelCreditsReport> {
    return this.deps.credits()
  }

  async prices(): Promise<VercelPriceReport> {
    return this.deps.prices()
  }
}

/** Register the usage service and its Typert descriptor for the plugin lifetime. */
export function applyUsageRemote(ctx: Context, deps: UsageRemoteDeps): void {
  ctx.inject(['typert'], (remoteCtx) => {
    new VercelUsageService(remoteCtx, deps)
    const typert = (remoteCtx as unknown as {
      typert: { register(contribution: unknown): () => void }
    }).typert
    const unregister = typert.register({
      package: USAGE_REMOTE_PACKAGE,
      face: 'host',
      schemas: [],
      model: { services: [], events: [], objects: [] },
      invocations: [CREDITS_DESCRIPTOR, PRICES_DESCRIPTOR],
    })
    remoteCtx.effect(() => () => { unregister() }, 'dsh-vercel-token-pass: usage remote')
  })
}
