/** Read AI Gateway credits, Token Pass allowance and 5-hour window state. */

export interface VercelCreditWindow {
  limit: string
  used: string
  startedAt: string | null
  resetsAt: string | null
}

export interface VercelTokenPass {
  remaining: string | null
  resetsAt: string | null
  window: VercelCreditWindow | null
}

export interface VercelCredits {
  balance: string
  totalUsed: string
  tokenPass: VercelTokenPass | null
}

export interface AccountCreditsResult {
  id: string
  label: string
  configured: boolean
  credits?: VercelCredits
  error?: string
}

export interface VercelCreditsReport {
  accounts: AccountCreditsResult[]
  fetchedAt: number
  error?: string
}

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('AI Gateway credits response is not an object')
  return value as Record<string, unknown>
}

function decimal(value: unknown, field: string): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  throw new Error(`AI Gateway credits response is missing ${field}`)
}

function nullableDecimal(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null
  return decimal(value, field)
}

function nullableIso(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'string') return value
  throw new Error(`AI Gateway credits response has an invalid ${field}`)
}

/** Normalize the `/v1/credits` payload into the shape stored by the UI remote. */
export function parseVercelCredits(payload: unknown): VercelCredits {
  const source = record(payload)
  const rawPass = source.token_pass
  let tokenPass: VercelTokenPass | null = null
  if (rawPass !== null && rawPass !== undefined) {
    const pass = record(rawPass)
    const rawWindow = pass.window
    let window: VercelCreditWindow | null = null
    if (rawWindow !== null && rawWindow !== undefined) {
      const value = record(rawWindow)
      window = {
        limit: decimal(value.limit, 'token_pass.window.limit'),
        used: decimal(value.used, 'token_pass.window.used'),
        startedAt: nullableIso(value.started_at, 'token_pass.window.started_at'),
        resetsAt: nullableIso(value.resets_at, 'token_pass.window.resets_at'),
      }
    }
    tokenPass = {
      remaining: nullableDecimal(pass.remaining, 'token_pass.remaining'),
      resetsAt: nullableIso(pass.resets_at, 'token_pass.resets_at'),
      window,
    }
  }
  return {
    balance: decimal(source.balance, 'balance'),
    totalUsed: decimal(source.total_used, 'total_used'),
    tokenPass,
  }
}

export interface FetchCreditsOptions {
  apiBase: string
  apiKey: string
  fetchImpl?: (input: string, init?: RequestInit) => Promise<Response>
  signal?: AbortSignal
}

/** Fetch one credential's team credits; the caller decides how to surface failures. */
export async function fetchVercelCredits(options: FetchCreditsOptions): Promise<VercelCredits> {
  const fetchImpl = options.fetchImpl ?? fetch
  const signal = options.signal ?? AbortSignal.timeout(15_000)
  const response = await fetchImpl(`${options.apiBase}/credits`, {
    method: 'GET',
    headers: {
      authorization: `Bearer ${options.apiKey}`,
      accept: 'application/json',
    },
    signal,
  })
  const text = await response.text().catch(() => '')
  if (!response.ok) {
    const detail = text.trim().slice(0, 400)
    throw new Error(`AI Gateway credits request returned HTTP ${response.status}${detail === '' ? '' : `: ${detail}`}`)
  }
  let payload: unknown
  try {
    payload = JSON.parse(text)
  } catch {
    throw new Error('AI Gateway credits response was not valid JSON')
  }
  return parseVercelCredits(payload)
}
