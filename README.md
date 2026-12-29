# dsh-vercel-token-pass

A standalone **DeepSeek Harness (DSH)** provider plugin for **[Vercel AI Gateway](https://vercel.com/docs/ai-gateway) / [Token Pass](https://vercel.com/docs/ai-gateway/token-pass)**.

Forked and adapted from [`Mars-Sea/dsh-commandcode-provider`](https://github.com/Mars-Sea/dsh-commandcode-provider) (MIT): the DSH adapter contract, credential handling, model metadata, image transport and error taxonomy are retained, while the upstream Command Code gateway, account rotation, plans, usage dashboard, browser login, web-search and settings UI have been replaced by a focused Vercel AI Gateway transport.

## What it provides

- Registers the `vercel` provider route and a Models-page card.
- Uses Vercel's public `GET /v1/models` catalog for context windows, output limits, input modalities and reasoning effort levels.
- **Token Pass featured models only by default** (set `featuredModelsOnly: false` to list the whole language catalog).
- OpenAI-compatible `POST /v1/chat/completions` streaming with text, reasoning, tool calls, usage and cache accounting.
- Auth from `AI_GATEWAY_API_KEY` (standard or Token Pass-scoped), `VERCEL_OIDC_TOKEN`, or a literal/config `apiKey`; resolved per request.
- Optional AI Gateway provider routing via `providerOrder` / `providerOnly` (`providerOptions.gateway.order` / `.only`).
- Text and image requests; request images are normalized through the DSH attachment service.

## Token Pass notes

Token Pass credit applies automatically to featured models while the team has allowance remaining; you do not need to set provider order for that. A **Token Pass-scoped key** locks requests to the `token-pass` provider and caps spend at the pass, so only featured models are accepted. With a standard credential or OIDC token, requests can fall back to AI Gateway credits when the pass is exhausted. See Vercel's [Token Pass models and routing](https://vercel.com/docs/ai-gateway/token-pass/models-and-routing).

Featured model ids as of implementation:

| Model | Model ID |
| --- | --- |
| Kimi K3 | `moonshotai/kimi-k3` |
| Kimi K3.1 Pro | `moonshotai/kimi-k3.1-pro` |
| GLM 5.3 | `zai/glm-5.3` |
| GLM 5.3 Flash | `zai/glm-5.3-flash` |
| GLM 5.4 | `zai/glm-5.4` |
| DeepSeek V4.1 Flash | `deepseek/deepseek-v4.1-flash` |
| DeepSeek V4.1 Flash 1017 | `deepseek/deepseek-v4.1-flash-1017` |
| DeepSeek V4.1 Flash 1214 | `deepseek/deepseek-v4.1-flash-1214` |
| Amazon Ergo 1.0 | `amazon/ergo-1.0` |

The catalog is fetched live, so new featured ids appear automatically; the static fallback is used only if the catalog request fails.

## Install

```sh
dsh plugin --profile web add dsh-vercel-token-pass
```

Or link a local checkout in the profile's `package.json` / bundle list and add the bundle row (see `cordis.patch.yml`).

## Configuration

Set the credential in the environment (or through the DSH credential store under the same reference):

```sh
export AI_GATEWAY_API_KEY="..."   # standard or Token Pass-scoped AI Gateway key
```

`VERCEL_OIDC_TOKEN` is accepted as a fallback. Do not put a literal key in a committed profile; use the credential reference.

Example row (`cordis.patch.yml`):

```yaml
- id: llm-vercel
  name: "dsh-vercel-token-pass"
  config:
    apiKeyEnv: AI_GATEWAY_API_KEY
    # apiBase: https://ai-gateway.vercel.sh/v1
    # featuredModelsOnly: true
    # providerOrder: [token-pass]
    # providerOnly: [token-pass]
```

| Field | Default | Description |
| --- | --- | --- |
| `apiKeyEnv` | `AI_GATEWAY_API_KEY` | Credential reference resolved per request. |
| `apiKey` | — | Literal composition-only secret override. |
| `apiBase` | `https://ai-gateway.vercel.sh/v1` | Gateway API root; must end in `/v1` (added automatically). |
| `featuredModelsOnly` | `true` | List only Token Pass featured models in the picker. |
| `providerOrder` | — | `providerOptions.gateway.order` for every request. |
| `providerOnly` | — | `providerOptions.gateway.only` for every request. |
| `modelNames` | — | Display-name overrides by model id. |
| `contextWindow` / `contextWindowOverrides` | catalog | Context-window overrides. |
| `maxOutputTokens` | catalog `max_tokens` | Upper output-token cap. |
| `requestTimeoutMs` / `streamIdleTimeoutMs` | `300000` | Header and stream-idle timeouts. |

## Develop and test

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run test:pack
```

Tests cover catalog normalization and fallback, request/message conversion, SSE streaming (text, reasoning, tool calls, usage, errors), credential resolution and plugin registration.

## CI/CD

- `.github/workflows/ci.yml` runs typecheck, tests, build, a committed-`lib/` drift check, and package verification on every push/PR.
- `.github/workflows/release.yml` runs on `v*` tags (or manual dispatch), verifies the build, creates a GitHub Release with the packed tarball, and publishes to npm when an `NPM_TOKEN` repository secret is configured.
- `.github/workflows/security.yml` runs a production dependency audit.

## Limitations

- Command Code–specific features from upstream (account pools, browser sign-in, plan/quota dashboards, `/commandcode`, cost analytics, web search, TUI settings, model snapshot sync) are intentionally not part of this fork.
- Only the OpenAI-compatible Chat Completions surface is used; Anthropic Messages/OpenAI Responses are not implemented.
- Model catalog metadata is advisory; `featuredModelsOnly` only filters the picker, while exact non-featured model ids can still be routed directly if requested.
- No disk cache of the model catalog yet (`modelsCachePath` is reserved).

## License

MIT. See [LICENSE](LICENSE) and [NOTICE](NOTICE). Adapted from `Mars-Sea/dsh-commandcode-provider`, which is MIT-licensed.
