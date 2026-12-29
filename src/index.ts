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
  resolveVercelModel,
} from './catalog.ts'
import { buildChatRequestBody } from './request.ts'
import { messagesToOpenAI, toolsToOpenAI } from './messages.ts'
import { streamOpenAIChunks } from './stream.ts'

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
  VercelAdapter,
  buildChatRequestBody,
  fetchVercelCatalog,
  listVercelModels,
  lookupVercelModel,
  messagesToOpenAI,
  normalizeApiBase,
  parseVercelCatalog,
  resolveApiKey,
  resolveConfig,
  resolveVercelModel,
  streamOpenAIChunks,
  toolsToOpenAI,
}

export const name = PLUGIN_NAME

export function apply(ctx: Context, config: Config = {}): void {
  const resolved = resolveConfig(config)
  const adapter = new VercelAdapter({ ctx, getConfig: () => resolved })
  ctx.llm.registerConfigurableProviders([
    {
      provider: PROVIDER,
      displayName: DISPLAY_NAME,
      settingsNs: PLUGIN_NAME,
      settingsPath: [],
      defaultBaseURL: resolved.apiBase,
      baseURLEnv: ['AI_GATEWAY_API_KEY'],
    },
  ])
  ctx.llm.registerAdapter([PROVIDER], adapter)
  if (ctx.logger?.info) {
    ctx.logger.info(`llm-vercel: registered provider "${PROVIDER}" at ${resolved.apiBase} (Token Pass featured models${resolved.featuredModelsOnly ? ' only' : ' plus all gateway models'})`)
  }
}
