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

export const USAGE_REMOTE_PACKAGE = 'dsh-vercel-token-pass'
export const USAGE_REMOTE_SERVICE = 'vercelUsage'
export const USAGE_REMOTE_NAMESPACE = 'vercel'
export const CREDITS_ENDPOINT = 'vercel/credits'

export interface UsageRemoteDeps {
  credits: () => Promise<VercelCreditsReport>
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

export class VercelUsageService extends TypertRemoteService {
  constructor(ctx: Context, private readonly deps: UsageRemoteDeps) {
    super(ctx, USAGE_REMOTE_SERVICE, { namespace: USAGE_REMOTE_NAMESPACE })
  }

  async credits(): Promise<VercelCreditsReport> {
    return this.deps.credits()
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
      invocations: [CREDITS_DESCRIPTOR],
    })
    remoteCtx.effect(() => () => { unregister() }, 'dsh-vercel-token-pass: usage remote')
  })
}
