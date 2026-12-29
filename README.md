# dsh-vercel-token-pass

A standalone **DeepSeek Harness (DSH)** provider plugin for **[Vercel AI Gateway](https://vercel.com/docs/ai-gateway) / [Token Pass](https://vercel.com/docs/ai-gateway/token-pass)**.

Forked and adapted from [`Mars-Sea/dsh-commandcode-provider`](https://github.com/Mars-Sea/dsh-commandcode-provider) (MIT). The DSH adapter contract, credential handling, model metadata, image transport, error taxonomy and settings plumbing are retained, while Command Code–only features (account pools, browser login, Command Code plan tiers and web-search backend) are replaced by Vercel AI Gateway equivalents where they exist. The Settings page keeps the upstream API-key-only account flow (browser sign-in is not ported) and adds collapsible Accounts, Model display, Context and Advanced groups, live `/v1/credits` usage cards and live `/v1/models` list prices. See the [feature audit](docs/FEATURE-AUDIT.md) for the complete mapping.

## What it provides

- Registers the `vercel` provider route and a Models-page card.
- Uses Vercel's public `GET /v1/models` catalog for context windows, output limits, input modalities, reasoning effort levels and **live per-model list prices**, with an optional disk cache fallback (`modelsCachePath`). The Model display picker shows per-model allowance/price metadata on hover, and a collapsed **Live list prices** disclosure shows the fetched input/output/cache rates (USD per 1M tokens) with provider/tier caveats.
- **Token Pass featured models only by default**; `visibleModels` selects an explicit picker allowlist and `featuredModelsOnly: false` lists the whole language catalog. Featured models carry a **Token Pass** badge.
- OpenAI-compatible `POST /v1/chat/completions` streaming with text, reasoning, tool calls, usage and cache accounting; tool parameter schemas are normalized to an object root.
- **Settings → Vercel AI Gateway**: collapsible **Accounts** (open by default), **Model display**, **Context** and **Advanced** groups with summaries like Command Code; fold state persists in browser storage. Model display has a searchable multi-select model picker with per-model metadata, custom display names as editable rows, and a single staged **Discard / Save** footer. Context and Advanced use row-style controls, toggle switches, model pickers for context overrides/ZDR exceptions and a global save bar. Add multiple API keys (standard or Token Pass-scoped) in the plugin menu; keys are stored in the local DSH credential store and never shown again, with one default account plus as many additional accounts as you add. Environment variables (`AI_GATEWAY_API_KEY`, `VERCEL_OIDC_TOKEN`) remain optional fallbacks. The page also shows live Token Pass remaining allowance, the 5-hour window, resets and AI Gateway credits via `GET /v1/credits`. The last good settings, usage and price snapshot is cached locally so reopening Settings paints immediately and refreshes in the background.
- **Sidebar usage card**: the sidebar footer shows the configured account's Token Pass remaining allowance, AI Gateway balance, active state, and the 5-hour window meter; clicking it opens **Settings → Vercel AI Gateway**. It refreshes on mount and every five minutes while visible, and updates immediately when the settings page refreshes usage. Command Code fields that Vercel does not expose (weekly window, today's spend, plan tier) are intentionally omitted rather than invented.
- The same page exposes **Model display**, **Context** and **Advanced** settings (featured/visible models, display names, context and output limits, routing, sort, session affinity, caching, ZDR and reporting metadata).
- Reactive key rotation on 401/402/403/429, optional preferred-account pinning in the menu, and per-model `modelAccountRules` in profile config.
- Optional AI Gateway provider routing via `providerOrder` / `providerOnly` / `providerSort` (`providerOptions.gateway.order` / `.only` / `.sort`), session affinity via `sessionAffinity`, caching via `caching: 'auto'`, and reporting metadata via `reportingUser` / `reportingTags`.
- Optional per-request **Zero Data Retention** via `zdr` and per-model `zdrOverrides`, mapped to `providerOptions.gateway.zeroDataRetention`, and optional **Disallow Prompt Training** via `disallowPromptTraining` (`providerOptions.gateway.disallowPromptTraining`). These are separate Vercel restrictions; team-wide settings still apply.
- `/vercel` slash command reports provider details, credential presence, live credits/Token Pass figures, visible models, ZDR state, routing, documented Token Pass limits and the dashboard link.
- Saved profile settings are read live (volatile config references) so the next request picks them up without a restart.
- Text and image requests; request images are normalized through the DSH attachment service.

## Token Pass notes

Token Pass credit applies automatically to featured models while the team has allowance remaining; you do not need to set provider order for that. A **Token Pass-scoped key** locks requests to the `token-pass` provider and caps spend at the pass, so only featured models are accepted. With a standard credential or OIDC token, requests can fall back to AI Gateway credits when the pass is exhausted. See Vercel's [Token Pass models and routing](https://vercel.com/docs/ai-gateway/token-pass/models-and-routing).

The **$5/month** Token Pass price is the subscription price, not the monthly allowance. The monthly allowance covers up to **$100 in list-price usage** on Token Pass (varies by model: for example DeepSeek V4.1 Flash $50 off-peak, GLM 5.4 $75, Kimi K3/K3.1 Pro, Amazon Ergo and GLM 5.3 Flash $25), and Token Pass Plus ($20/month) covers twice those amounts, up to **$200 in list-price usage**. `/v1/credits` reports the remaining allowance in USD, which can therefore exceed $5; the dashboard Token Pass tab shows the percentage used. The plugin's usage card therefore labels the figure **Monthly allowance left**.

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

After installing, open **Settings → Vercel AI Gateway** in DSH and paste the key; it is saved in the local DSH credential store. You can add more keys there too.

For headless deployments or environments without the settings UI, you can still provide the key through the launching environment:

```sh
export AI_GATEWAY_API_KEY="your-ai-gateway-key"
```

`VERCEL_OIDC_TOKEN` is accepted as an environment fallback. A stored key configured in the plugin menu outranks these environment variables. Do not commit a literal key to a profile.

### 2. Install the plugin into your DSH profile

Install straight from GitHub (this repository commits the built `lib/`, so no local build step is required):

```sh
dsh plugin --profile web add git+https://github.com/tkr41850-debug/dsh-vercel-token-pass.git
```

Other installed profiles work the same way, for example `--profile dsh-tui`.

You can also install a tagged release tarball from the GitHub Releases page:

```sh
dsh plugin --profile web add \
  https://github.com/tkr41850-debug/dsh-vercel-token-pass/releases/download/v0.6.1/dsh-vercel-token-pass-0.6.1.tgz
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

Open **Settings → Vercel AI Gateway** and add your API key (and any additional keys for rotation). Restart the Web/TUI process if you just installed the plugin:

```sh
dsh web
```

Open **Settings → Models**: a **Vercel AI Gateway** card and provider route `vercel` should appear. The model picker lists the Token Pass featured models by default; pick one such as `deepseek/deepseek-v4.1-flash` or `zai/glm-5.3` and send a short prompt.

If no key appears configured, re-enter it in **Settings → Vercel AI Gateway** and check the configured badge. If the provider is missing, confirm the plugin is enabled under **Plugins** and inspect DSH Host logs for `llm-vercel` diagnostics.

### Updating and removing

- **Git installs**: update from the Web **Plugins** page, or reinstall from a specific commit/tag with `dsh plugin --profile web add ...`, then restart DSH.
- **Remove**:

  ```sh
  dsh plugin --profile web remove dsh-vercel-token-pass
  ```

## Configuration

The normal place to configure credentials is **Settings → Vercel AI Gateway**. The page writes keys to the DSH credential store (never to `cordis.patch.yml`) and writes only the account labels and credential references to the profile settings. Existing environment variables continue to work as fallbacks:

```sh
export AI_GATEWAY_API_KEY="..."   # standard or Token Pass-scoped AI Gateway key
```

`VERCEL_OIDC_TOKEN` is accepted as a fallback. A stored key configured in the menu outranks the environment. Do not put a literal key in a committed profile; use the credential reference.

Example row (`cordis.patch.yml`):

```yaml
- id: llm-vercel
  name: "dsh-vercel-token-pass"
  config:
    apiKeyEnv: AI_GATEWAY_API_KEY
    # accounts:                         # optional additional keys; default key stays first
    #   - label: Team B
    #     apiKeyEnv: VERCEL_TEAM_B_KEY
    #   - label: Team C
    #     apiKeyEnv: VERCEL_TEAM_C_KEY
    # activeAccount: VERCEL_TEAM_B_KEY  # optional preferred account; falls back while cooling down
    # modelAccountRules:                # optional per-model account assignments
    #   - models: [zai/glm-5.3]
    #     account: VERCEL_TEAM_B_KEY
    # apiBase: https://ai-gateway.vercel.sh/v1
    # featuredModelsOnly: true
    # visibleModels: [deepseek/deepseek-v4.1-flash, zai/glm-5.3]
    # modelNames: { "deepseek/deepseek-v4.1-flash": "DeepSeek V4.1 Flash" }
    # providerOrder: [token-pass]
    # providerOnly: [token-pass]
    # zdr: true
    # zdrOverrides: { "zai/glm-5.3": false }
    # modelsCachePath: ~/.dsh/vercel-models-cache.json
```

| Field | Default | Description |
| --- | --- | --- |
| `apiKeyEnv` | `AI_GATEWAY_API_KEY` | Credential reference resolved per request. |
| `apiKey` | — | Literal composition-only secret override. |
| `accounts` | — | Additional credentials (`label`, `apiKeyEnv`, or composition-only `apiKey`); default account stays first. Explicit accounts do not inherit default env fallbacks. |
| `activeAccount` | — | Preferred account id, `apiKeyEnv`, or label; requests fall back to other usable accounts while it cools down. |
| `modelAccountRules` | — | `[{ models, account }]`; first matching model rule uses that account while usable, then falls back to rotation. |
| `apiBase` | `https://ai-gateway.vercel.sh/v1` | Gateway API root; must end in `/v1` (added automatically). |
| `featuredModelsOnly` | `true` | List only Token Pass featured models unless `visibleModels` is set. |
| `visibleModels` | — | Explicit picker allowlist; wins over `featuredModelsOnly`, ignored ids are skipped. |
| `providerOrder` | — | `providerOptions.gateway.order` for every request. |
| `providerOnly` | — | `providerOptions.gateway.only` for every request. |
| `providerSort` | — | `providerOptions.gateway.sort`: `cost`, `ttft`, or `tps`. |
| `sessionAffinity` | `true` | Keep a conversation on its cache provider; set `false` to disable. DSH session ids are sent as `providerOptions.gateway.sessionId`. |
| `caching` | — | Set `auto` for `providerOptions.gateway.caching`. |
| `reportingUser` / `reportingTags` | — | Attached as `providerOptions.gateway.user` / `.tags` for Vercel Custom Reporting (up to 10 tags). |
| `zdr` | `false` | Require zero-data-retention providers per request (`providerOptions.gateway.zeroDataRetention: true`). |
| `zdrOverrides` | — | Per-model ZDR exceptions; only `false` exempts a model while `zdr` is on. |
| `disallowPromptTraining` | `false` | Restrict requests to providers that disallow prompt training (`providerOptions.gateway.disallowPromptTraining: true`). |
| `modelNames` | — | Display-name overrides by model id. |
| `contextWindow` / `contextWindowOverrides` | catalog | Context-window overrides. |
| `maxOutputTokens` | catalog `max_tokens` | Upper output-token cap. |
| `modelsCachePath` | — | Optional disk cache of the public catalog; used only when live discovery fails. |
| `requestTimeoutMs` / `streamIdleTimeoutMs` | `300000` | Header and stream-idle timeouts. |

`apiBase`, `modelsCachePath`, `requestTimeoutMs` and `streamIdleTimeoutMs` remain profile-config fields; the Web settings page follows Command Code in hiding them, while the values keep working.

### Multiple keys and rotation

Use **Settings → Vercel AI Gateway** to add keys: the default row stores `apiKeyEnv` (normally `AI_GATEWAY_API_KEY`), and **Add account** allocates a new credential reference (`AI_GATEWAY_API_KEY_2`, `AI_GATEWAY_API_KEY_3`, …) and stores the key in the DSH credential store. The menu also lets you rename, replace or clear keys, remove accounts and choose the preferred account. When a key returns `401` (invalid), `403` (quota/allowance), or `429` (rate/quota), the adapter cools that account down and retries the same request with the next usable key. `Retry-After` is honored; fallback cooldowns are 5 minutes for auth, 15 minutes for rate limits, and 1 hour for quota.

Token Pass key-scope `403`s and ZDR refusals are treated as request-level: the next key is tried, but the scoped key is not cooled down and remains available for featured models. `activeAccount` pins a preferred account but falls back while it is cooling; `modelAccountRules` assigns models to an account while usable. If every account is cooling down, requests fail with the next reset time instead of hammering limited keys. Keys from the same Vercel team share one Token Pass allowance, so rotation adds quota only across different teams/accounts or separate AI Gateway budgets.

## Develop and test

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run test:pack
```

Tests cover catalog normalization, caching and fallback, visibility and metadata, request/message conversion, tool-schema normalization, SSE streaming (text, reasoning, tool calls, usage, errors), credential resolution, ZDR behavior, volatile live config, the `/vercel` command and plugin registration; `npm run test:build` also exercises the built client bundle's account API with mock settings and credential remotes.

## CI/CD

- `.github/workflows/ci.yml` runs typecheck, tests, build, a committed-`lib/` drift check, and package verification on every push/PR.
- `.github/workflows/release.yml` runs on `v*` tags, verifies the build, creates a GitHub Release with the packed tarball, and publishes to npm when an `NPM_TOKEN` repository secret is configured.
- `.github/workflows/security.yml` runs a production dependency audit.

## Provider details and parity

The upstream Command Code provider has a broad feature set; this fork adapts the
parts Vercel AI Gateway exposes. The full line-by-line mapping is in
[`docs/FEATURE-AUDIT.md`](docs/FEATURE-AUDIT.md); the main differences are:

| Area | Status in this plugin | Vercel equivalent |
| --- | --- | --- |
| Provider route, catalog, featured filter, `visibleModels`, `modelNames`, context/output tuning, disk cache | Adapted | `/v1/models`, Token Pass featured ids, optional cache |
| `/vercel` provider-details command and settings page | Adapted | Reports route, credential presence, live `/v1/credits` balance/Token Pass/window figures, visible models, routing, ZDR state, documented limits and dashboard link |
| Token Pass live plan/quota panel | Adapted | `GET /v1/credits` returns AI Gateway balance, Token Pass remaining/reset, and the 5-hour window limit/used/start/end; shown per account in Settings and `/vercel`. A `null` window (Token Pass Plus, legacy plans or no active window) is omitted rather than rendered as zero. The $5/month plan includes a monthly allowance covering up to $100 in list-price usage (varies by model); Plus ($20/month) covers up to $200. Monthly allowance percentage and plan tier are not exposed, only remaining USD. |
| Usage windows | Adapted | Token Pass ($5/month; up to $100 list-price usage, varies by model): 5-hour window limited to 20% of monthly allowance; Token Pass Plus ($20/month; up to $200): no 5-hour limit. Vercel defines no weekly window. HTTP `429` (with `Retry-After`), `402` budgets and `403` map to DSH rate-limit/quota errors. |
| Zero Data Retention (ZDR) | Adapted | `zdr` sends per-request `providerOptions.gateway.zeroDataRetention: true`; `zdrOverrides[model] === false` exempts a model. Team-wide ZDR remains in AI Gateway Settings; Token Pass featured requests already satisfy Vercel ZDR/disallow-prompt-training policies. |
| Response usage/cache accounting | Adapted | OpenAI-compatible `usage` fields, including prompt-cache and reasoning tokens when returned |
| Multi-key rotation | Adapted | `accounts`, `activeAccount`, `modelAccountRules`; reactive retry on 401/402/403/429 with per-account cooldowns. Browser sign-in remains dashboard/CLI only. Keys on the same team still share one Token Pass allowance. |
| Live model list prices | Adapted | `/v1/models` pricing is parsed and shown in a collapsed **Live list prices** disclosure and model-picker hover details (USD per 1M tokens, provider/tier caveats). Upstream's local session/turn cost projection and price snapshots are not ported; `/v1/report` remains paid/opt-in. |
| Custom usage analytics, web-search backend | Not ported | See audit for reasons; upstream's analytics views and price tables were Command Code-specific |

Vercel's `GET /v1/credits` is the live source for balance, Token Pass remaining and the 5-hour window; the dashboard Token Pass tab remains authoritative for plan details. Vercel's `GET /v1/report` Custom Reporting API can aggregate cost/token usage by model, provider, tag or credential, but it is paid (Pro/Enterprise only, billed per query/write) and is not called automatically by this plugin. `/v1/generation` can look up one generation by id. Key creation/revocation is available through the Vercel REST API with a Vercel access token (`VERCEL_TOKEN`), not with an AI Gateway key; the plugin does not store or use a Vercel access token.

## Limitations

- Command Code–specific features from upstream (browser sign-in, Command Code plan tiers/deals, Command Code usage-analysis views, standalone web-search backend, vendored model snapshot/price sync) are intentionally not part of this fork; see [`docs/FEATURE-AUDIT.md`](docs/FEATURE-AUDIT.md).
- Only the OpenAI-compatible Chat Completions surface is used; Anthropic Messages and OpenAI Responses are not implemented.
- Model catalog metadata is advisory; `featuredModelsOnly`/`visibleModels` only filter the picker, while exact non-featured model ids can still be routed directly if requested.
- List prices are live from `/v1/models`, but they are not a bill: Token Pass, provider-specific routing, regions, fast tiers and tiered context pricing can change the actual charge. Local session/turn cost estimates and Vercel's paid `/v1/report` analytics are not implemented.
- The Vercel Custom Reporting usage analysis (`GET /v1/report`) is not wired into the settings page: it is paid and plan-gated, so the plugin leaves it opt-in future work. Token Pass allowance percentages/plan tiers are not returned by `/v1/credits`; the dashboard Token Pass tab remains authoritative.

## License

MIT. See [LICENSE](LICENSE) and [NOTICE](NOTICE). Adapted from `Mars-Sea/dsh-commandcode-provider`, which is MIT-licensed.
