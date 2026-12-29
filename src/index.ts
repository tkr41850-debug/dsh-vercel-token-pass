/**
 * dsh-vercel-token-pass — DeepSeek Harness LLM provider plugin for Vercel AI
 * Gateway / Token Pass.
 *
 * Adapted from Mars-Sea/dsh-commandcode-provider (MIT) into a focused provider
 * for Vercel's OpenAI-compatible AI Gateway. Registers the `vercel` route on
 * ctx.llm and declares it in the configurable-provider directory.
 */
import type { Context } from '@deepseek-ai/cordis'
import {
  Config,
  zdrModeFor,
  DEFAULT_API_BASE,
  DEFAULT_API_KEY_ENV,
  DISPLAY_NAME,
  FALLBACK_API_KEY_ENV,
  PLUGIN_NAME,
  PROVIDER,
  resolveConfig,
  resolveApiKey,
  normalizeApiBase,
} from './config.ts'
import { VercelAdapter } from './adapter.ts'
import {
  FEATURED_MODEL_IDS,
  FALLBACK_FEATURED_MODELS,
  fetchVercelCatalog,
  listVercelModels,
  lookupVercelModel,
  parseVercelCatalog,
  parseVercelPricing,
  resolveVercelModel,
} from './catalog.ts'
import { applyCommands, TOKEN_PASS_DASHBOARD_URL } from './commands.ts'
import { buildChatRequestBody } from './request.ts'
import { messagesToOpenAI, toolsToOpenAI } from './messages.ts'
import { streamOpenAIChunks } from './stream.ts'
import { applyUsageRemote } from './usage-remote.ts'
import { toVercelPriceRow } from './model-prices.ts'

export {
  Config,
  DEFAULT_API_BASE,
  DEFAULT_API_KEY_ENV,
  DISPLAY_NAME,
  FALLBACK_API_KEY_ENV,
  FEATURED_MODEL_IDS,
  FALLBACK_FEATURED_MODELS,
  PLUGIN_NAME,
  PROVIDER,
  TOKEN_PASS_DASHBOARD_URL,
  VercelAdapter,
  applyCommands,
  buildChatRequestBody,
  fetchVercelCatalog,
  listVercelModels,
  lookupVercelModel,
  parseVercelPricing,
  messagesToOpenAI,
  normalizeApiBase,
  parseVercelCatalog,
  resolveApiKey,
  resolveConfig,
  resolveVercelModel,
  zdrModeFor,
  streamOpenAIChunks,
  toVercelPriceRow,
  toolsToOpenAI,
}

export const name = PLUGIN_NAME
// Cordis services must be declared before they are read directly: the loader
// otherwise rejects `ctx.llm` before apply runs and no settings namespace is
// published for the client page. Commands and credentials stay optional via
// ctx.inject / ctx.get.
export const inject = ['llm']

export function apply(ctx: Context, config: Config = {}): void {
  const current = () => resolveConfig(config)
  const initial = current()
  const adapter = new VercelAdapter({ ctx, getConfig: current })
  ctx.llm.registerConfigurableProviders([
    {
      provider: PROVIDER,
      displayName: DISPLAY_NAME,
      settingsNs: PLUGIN_NAME,
      settingsPath: [],
      defaultBaseURL: initial.apiBase,
      baseURLEnv: ['AI_GATEWAY_API_KEY'],
    },
  ])
  ctx.llm.registerAdapter([PROVIDER], adapter)
  applyUsageRemote(ctx, {
    credits: () => adapter.accountCredits(),
    prices: async () => ({
      models: (await adapter.modelCatalog()).map(toVercelPriceRow),
      fetchedAt: Date.now(),
    }),
  })
  ctx.inject(['settings'], (settingsCtx) => {
    settingsCtx.effect(() => {
      const settings = (settingsCtx as unknown as {
        settings: { configure(policy: { auto: boolean }, fiber: unknown): () => void }
      }).settings
      const dispose = settings.configure({ auto: false }, ctx.fiber)
      return () => { dispose() }
    }, 'dsh-vercel-token-pass: settings auto-form policy')
  })
  ctx.inject(['commands'], (commandCtx) => {
    applyCommands(commandCtx, { ctx, config: current, adapter })
  })
  if (ctx.logger?.info) {
    ctx.logger.info(`llm-vercel: registered provider "${PROVIDER}" at ${initial.apiBase} (Token Pass featured models${initial.featuredModelsOnly ? ' only' : ' plus all gateway models'})`)
  }
}
