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

Requirements: Node.js **24.9+**, a DSH release from `0.3.0-rc.1` through `0.3.x` or `0.4.x`, and `git` when installing from GitHub.

### 1. Create a Vercel AI Gateway credential

Create an AI Gateway API key in the Vercel dashboard under **AI Gateway → API Keys**:

- **Standard key** — works with Token Pass credit plus AI Gateway credits; featured models use Token Pass first by default and fall back to Gateway credits.
- **Token Pass-scoped key** — optional; restrict the key to Token Pass only when creating it. It caps spend at the monthly Token Pass allowance and accepts featured models only. With the Vercel CLI:

  ```sh
  vercel ai-gateway api-keys create --name dsh-token-pass --token-pass
  ```

Save the value as `AI_GATEWAY_API_KEY` in the shell that launches DSH:

```sh
export AI_GATEWAY_API_KEY="your-ai-gateway-key"
```

Deployments can alternatively provide `VERCEL_OIDC_TOKEN`; this plugin checks `AI_GATEWAY_API_KEY` first and then `VERCEL_OIDC_TOKEN`. Do not commit a literal key to a profile.

### 2. Install the plugin into your DSH profile

Install straight from GitHub (this repository commits the built `lib/`, so no local build step is required):

```sh
dsh plugin --profile web add git+https://github.com/tkr41850-debug/dsh-vercel-token-pass.git
```

Other installed profiles work the same way, for example `--profile dsh-tui`.

You can also install a tagged release tarball from the GitHub Releases page:

```sh
dsh plugin --profile web add \
  https://github.com/tkr41850-debug/dsh-vercel-token-pass/releases/download/v0.1.1/dsh-vercel-token-pass-0.1.1.tgz
```

For local development, clone this repository and link the checkout:

```sh
git clone git@github.com:tkr41850-debug/dsh-vercel-token-pass.git
cd dsh-vercel-token-pass
npm ci
npm run build
dsh plugin --profile web add "$PWD"
```

`dsh plugin add` installs the dependency and activates the bundle. Restart DSH after installation or after changing environment credentials. If the bundle is present in the profile but not active, enable it on the **Plugins** page or add the bundle row to `~/.dsh/profiles/web/cordis.patch.yml`:

```yaml
- insert:
    - id: llm-vercel
      name: "dsh-vercel-token-pass"
      config:
        apiKeyEnv: AI_GATEWAY_API_KEY
```

Do not add a second row if the bundle is already active.

### 3. Verify in DSH

Restart the Web/TUI process from the shell that has `AI_GATEWAY_API_KEY` exported (or configured through the DSH credential store under that reference):

```sh
dsh web
```

Open **Settings → Models**: an **Vercel AI Gateway** card and provider route `vercel` should appear. The model picker lists the Token Pass featured models by default; pick one such as `deepseek/deepseek-v4.1-flash` or `zai/glm-5.3` and send a short prompt.

If the provider is missing, check the DSH process environment for `AI_GATEWAY_API_KEY`, confirm the plugin is enabled under **Plugins**, and inspect DSH Host logs for `llm-vercel` diagnostics.

### Updating and removing

- **Git installs**: update from the Web **Plugins** page, or reinstall from a specific commit/tag with `dsh plugin --profile web add ...`, then restart DSH.
- **Remove**:

  ```sh
  dsh plugin --profile web remove dsh-vercel-token-pass
  ```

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

## Provider details and parity

This fork focuses on the Vercel AI Gateway transport and does **not** currently port the upstream Command Code provider's plan/quota/ZDR detail surfaces:

| Area | Status in this plugin | Vercel equivalent |
| --- | --- | --- |
| Subscription plan / live quota panel | Not included | Token Pass tab in the Vercel dashboard: monthly allowance used, 5-hour window usage, and UTC reset times |
| Usage windows | Not queried or displayed | Token Pass ($5/month) has a 5-hour window limited to 20% of the monthly allowance plus a monthly allowance; Token Pass Plus ($20/month) has no 5-hour limit. Vercel's docs define no weekly window. |
| Limit handling | Reactive error mapping only | HTTP `429` for the 5-hour limit (with `Retry-After`), `403` when a Token Pass-scoped key is out of monthly credit or used on a non-featured model; both are mapped to DSH rate-limit/quota errors |
| Zero Data Retention (ZDR) | Not configurable here | Token Pass featured-model requests satisfy Vercel's ZDR and disallow-prompt-training policies; team-wide ZDR is an AI Gateway Settings toggle; Vercel also supports per-request `providerOptions.gateway.zeroDataRetention` |
| Response usage/cache accounting | Included | OpenAI-compatible `usage` fields, including prompt-cache and reasoning-token counts when returned |

Vercel does not document a public REST API for reading Token Pass plan usage, so there is no reliable live 5-hour/monthly quota to display in the plugin. The dashboard Token Pass tab is the source of truth.

## Limitations

- Command Code–specific features from upstream (account pools, browser sign-in, plan/quota dashboards, `/commandcode`, cost analytics, web search, TUI settings, model snapshot sync) are intentionally not part of this fork.
- Only the OpenAI-compatible Chat Completions surface is used; Anthropic Messages/OpenAI Responses are not implemented.
- Model catalog metadata is advisory; `featuredModelsOnly` only filters the picker, while exact non-featured model ids can still be routed directly if requested.
- No disk cache of the model catalog yet (`modelsCachePath` is reserved).

## License

MIT. See [LICENSE](LICENSE) and [NOTICE](NOTICE). Adapted from `Mars-Sea/dsh-commandcode-provider`, which is MIT-licensed.
