/**
 * `/vercel` slash command — Vercel AI Gateway / Token Pass provider details.
 *
 * Live credit and Token Pass window figures come from each account's
 * `/v1/credits` response; configuration, model visibility, ZDR state and the
 * documented limit semantics are reported even when usage is unavailable.
 */
import type { Context } from '@deepseek-ai/cordis'
import type { CommandDefinition } from '@deepseek-ai/dsh-commands'
import { DISPLAY_NAME, PROVIDER, resolveAccountKey, type ResolvedConfig } from './config.ts'
import type { VercelAdapter } from './adapter.ts'

export const TOKEN_PASS_DASHBOARD_URL = 'https://vercel.com/d?to=%2F%5Bteam%5D%2F%7E%2Fai-gateway%2Ftoken-pass'

export interface VercelCommandDeps {
  ctx: Context
  config: () => ResolvedConfig
  adapter: VercelAdapter
}

export function commandDefinition(deps: VercelCommandDeps): CommandDefinition {
  return {
    name: 'vercel',
    description: 'Vercel AI Gateway / Token Pass provider details',
    input: { hint: '[status]' },
    handler: async () => {
      try {
        const config = deps.config()
        let configuredAccounts = 0
        for (const account of config.accounts) {
          try {
            if (await resolveAccountKey(deps.ctx, config, account) !== undefined) configuredAccounts += 1
          } catch {
            // An unreadable credential leaves this account unconfigured for the status report.
          }
        }
        const credential = configuredAccounts > 0 ? 'configured' : 'missing'
        let modelCount: number | undefined
        try {
          modelCount = (await deps.adapter.listModels(PROVIDER)).length
        } catch {
          modelCount = undefined
        }
        const exemptions = Object.entries(config.zdrOverrides).filter(([, value]) => value === false).map(([id]) => id)
        const accountStatuses = deps.adapter.accountStatus()
        const accountLine = accountStatuses.map((account) => {
          if (account.cooldownUntil === undefined) return `${account.id}(${account.label})`
          return `${account.id}(${account.label}, cooling until ${new Date(account.cooldownUntil).toISOString()}: ${account.reason})`
        }).join(', ')
        let credits: Awaited<ReturnType<VercelAdapter['accountCredits']>> | undefined
        try {
          credits = await deps.adapter.accountCredits?.()
        } catch {
          credits = undefined
        }
        const usageLines: string[] = []
        if (credits?.error !== undefined) {
          usageLines.push(`- Usage lookup failed: ${credits.error}`)
        } else if (credits !== undefined && credits.accounts.length > 0) {
          for (const account of credits.accounts) {
            if (account.error !== undefined) {
              usageLines.push(`- ${account.id} (${account.label}): usage unavailable: ${account.error}`)
              continue
            }
            if (account.credits === undefined) continue
            const parts = [`balance ${account.credits.balance}`, `total used ${account.credits.totalUsed}`]
            if (account.credits.tokenPass === null) {
              parts.push('no active Token Pass')
            } else {
              parts.push(`Token Pass remaining ${account.credits.tokenPass.remaining ?? 'unknown'}${account.credits.tokenPass.resetsAt === null ? '' : ` (resets ${account.credits.tokenPass.resetsAt})`}`)
              const window = account.credits.tokenPass.window
              if (window !== null) parts.push(`5-hour ${window.used}/${window.limit}${window.resetsAt === null ? '' : ` (resets ${window.resetsAt})`}`)
            }
            usageLines.push(`- ${account.id} (${account.label}): ${parts.join('; ')}`)
          }
        } else {
          usageLines.push('- No configured account key; usage was not queried.')
        }
        const lines = [
          DISPLAY_NAME,
          `Provider route: ${PROVIDER}`,
          `API base: ${config.apiBase}`,
          `Credential: ${credential} (${configuredAccounts}/${config.accounts.length} accounts configured; reference ${config.apiKeyEnv}; configure keys in Settings → Vercel AI Gateway, with VERCEL_OIDC_TOKEN as the environment fallback)`,
          `Accounts: ${accountStatuses.length}${config.activeAccount === undefined ? ' (automatic rotation)' : ` (preferred ${config.activeAccount})`}${accountLine === '' ? '' : `: ${accountLine}`}`,
          `Model account rules: ${config.modelAccountRules.length}`,
          `Models: ${modelCount === undefined ? 'unavailable' : `${modelCount} visible`} (${config.visibleModels.length > 0 ? `${config.visibleModels.length} explicit visibleModels` : config.featuredModelsOnly ? 'Token Pass featured only' : 'full language catalog'})`,
          `ZDR: ${config.zdr ? `on${exemptions.length > 0 ? ` (exempt: ${exemptions.join(', ')})` : ''}` : 'off; Token Pass featured requests already satisfy Vercel ZDR and disallow-prompt-training policies'}`,
          `Provider routing: order=${config.providerOrder.length > 0 ? config.providerOrder.join(',') : '(default)'}; only=${config.providerOnly.length > 0 ? config.providerOnly.join(',') : '(default)'}`,
          '',
          'Token Pass usage and plan:',
          '- Token Pass ($5/month): 5-hour window limited to 20% of the monthly allowance, plus the monthly allowance; no weekly window.',
          '- Token Pass Plus ($20/month): monthly allowance with no 5-hour window.',
          '- Live balance, Token Pass remaining, 5-hour window and UTC resets (from /v1/credits):',
          ...usageLines,
          '- Dashboard Token Pass tab:',
          `  ${TOKEN_PASS_DASHBOARD_URL}`,
          '- This plugin maps 429 (5-hour limit, with Retry-After) and 403 (monthly/scope) responses to DSH rate-limit/quota errors.',
        ]
        return { kind: 'success', text: lines.join('\n') }
      } catch (error: unknown) {
        return { kind: 'error', text: `Vercel provider status failed: ${error instanceof Error ? error.message : String(error)}` }
      }
    },
  }
}

export function applyCommands(ctx: Context, deps: VercelCommandDeps): void {
  ctx.commands.register(commandDefinition(deps))
}
