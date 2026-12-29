# Command Code provider feature audit → Vercel AI Gateway / Token Pass

This audit compares the upstream `Mars-Sea/dsh-commandcode-provider` feature set
(read from its README and `src/` at the time of the fork) with what this fork
adapts for Vercel AI Gateway / Token Pass.

Status legend:

- **Adapted** — implemented for Vercel in this fork.
- **Partial** — the useful Vercel equivalent is implemented, with documented limits.
- **Dashboard / external** — Vercel provides the feature in the dashboard or CLI, not through this plugin.
- **Not applicable** — the feature is Command Code-specific or would not be safe/useful on Vercel.
- **Not ported** — feasible in principle but not implemented; reason noted.

## Provider and model catalog

| # | Upstream Command Code feature | Status | Vercel adaptation / reason |
| --- | --- | --- | --- |
| 1 | `commandcode` provider route and configurable Models-page card | Adapted | Route is `vercel`; card is **Vercel AI Gateway**. |
| 2 | Live model catalog with authless browsing | Adapted | `GET /v1/models`; language models only. |
| 3 | Static/fallback catalog when discovery fails | Adapted | Nine Token Pass featured models are kept as a local fallback. |
| 4 | Local catalog cache (`modelsCachePath`) | Adapted | Optional disk cache, written atomically after a live catalog read; used only when live discovery fails and the cached `apiBase` matches. |
| 5 | Per-plan filtering (plan tiers, out-of-plan, free/paid) | Partial | `featuredModelsOnly` (default `true`) is the Token Pass equivalent; Vercel plans cannot be queried per credential. |
| 6 | Explicit visible-model picker (`visibleModels`) | Adapted | Explicit allowlist wins over `featuredModelsOnly`; unknown ids are ignored. |
| 7 | Custom display names (`modelNames`) | Adapted | Same catalog-id-keyed map; model ids and requests are unchanged. |
| 8 | Context-window overrides (`contextWindow`, `contextWindowOverrides`) | Adapted | Same per-model-wins-over-global behavior. |
| 9 | Output-token tuning (`maxOutputTokens`) | Adapted | Request, catalog ceiling and config cap are clamped to the smallest positive value. |
| 10 | Model plan/deal/peak/context badges and descriptions | Partial | Featured models get a **Token Pass** badge and description with context size. Vercel has no Command Code deal/peak-pricing labels to port. |
| 11 | Model snapshot sync, drift checks, price-table sync scripts | Partial | The fork uses the live catalog plus static fallback and optional cache instead of maintained snapshots. Pricing is fetched live from `/v1/models` rather than synced into a vendored table. |
| 12 | Pricing tables, peak/off-peak rates, per-model allowances, cost projection and session-cost readout | Partial | `/v1/models` pricing (input/output/cache/fast/tier metadata) is parsed and shown in Model display, but there is no local session/turn cost projection or cost readout; peak/off-peak schedules and per-model allowances are Command Code-specific. |
| 13 | Model analytics/history views | Not ported | Local session/history analytics are not implemented yet; live list prices and account credits are shown instead. |

## Credentials and accounts

| # | Upstream Command Code feature | Status | Vercel adaptation / reason |
| --- | --- | --- | --- |
| 14 | Credential reference (`apiKeyEnv`), DSH credential store, launching environment, literal `apiKey` | Adapted | Resolved per request; order is literal `apiKey`, configured reference, `AI_GATEWAY_API_KEY`, then `VERCEL_OIDC_TOKEN`. |
| 15 | Official CLI auth file fallback (`~/.commandcode/auth.json`) | Not adapted | Vercel AI Gateway keys are independent of the Vercel CLI login session; no equivalent file is read automatically. Use an API key, OIDC token, or secret literal. |
| 16 | Browser OAuth sign-in and account enrollment | Not supported | Vercel keys are created in the dashboard or with `vercel token-pass` / `vercel ai-gateway api-keys create`; the plugin Settings page offers API-key entry only, with no sign-in mode. |
| 17 | Multi-account rotation, pinning, per-model account rules | Adapted | `accounts` adds credentials after the default account; `activeAccount` pins a preferred account (requests fall back while it cools down); `modelAccountRules` routes models to an account while usable. Rotation is reactive on 401/402/403/429 with per-account cooldowns. Keys may belong to different teams/accounts; keys on the same team still share one Token Pass allowance. |
| 18 | Account status, quota reports (`/alpha/whoami`, `/alpha/usage/summary`, `/alpha/billing/credits`) | Adapted | Vercel `GET /v1/credits` returns AI Gateway balance, lifetime spend, Token Pass remaining/reset, and (on Token Pass $5/month) the 5-hour window limit/used/start/end. The plugin shows these per account and in `/vercel`; a documented `window: null` (Plus, legacy, or no active window) is omitted. Token Pass $5/month includes a monthly allowance covering up to $100 in list-price usage (varies by model; Plus $20/month up to $200); remaining USD is the allowance left, not a $5 credit. Monthly allowance percentage, plan tier and live usage-analysis queries are not exposed by that endpoint. |
| 19 | API key validation / account onboarding flows | Partial | Missing credentials and HTTP 401 are classified as DSH credential/auth errors; provider-side key creation remains in Vercel's dashboard/CLI. |
| 20 | Multiple credential formats and rotation-safe request retry | Adapted | Each account resolves its own literal key or credential reference; the adapter retries the same request on the next usable account after a credential/rate/quota rejection and reports all-cooling-down with the next reset. Explicit accounts do not inherit the default env fallbacks. |
| 20a | Web settings page for API keys and accounts | Adapted (API-key mode) | `Settings → Vercel AI Gateway` manages a default key and additional accounts through the DSH credential store and settings namespace `llm-vercel`; it supports add, rename, replace, clear, remove, preferred-account selection, live `/v1/credits` usage cards, and Model display / Context / Advanced config forms. Upstream's sign-in and model-tier editors are not ported. |

## Plan, usage and ZDR details

| # | Upstream Command Code feature | Status | Vercel adaptation / reason |
| --- | --- | --- | --- |
| 21 | `/commandcode` usage command | Partial | `/vercel` reports route, API base, configured-account count, account ids/labels and cooldown state, live `/v1/credits` balance/Token Pass/window figures, visible-model count, ZDR state, provider routing, documented Token Pass limits and dashboard link. |
| 22 | Account usage card, sidebar quota card, refresh loops | Adapted | Settings shows per-account live balance, Token Pass remaining, 5-hour window and resets from `/v1/credits` with a Refresh action. A Command Code-style sidebar footer card shows the configured account's remaining allowance, gateway balance, active state and 5-hour meter, refreshes on mount/every five minutes, updates from settings refreshes, and opens the Vercel settings section when clicked. Snapshots are cached locally so Settings paints immediately while revalidating. Weekly usage, today's spend and plan tier are not exposed by `/v1/credits`; `/v1/report` usage analysis remains out of scope. |
| 23 | Plan status, 5-hour, weekly and monthly meters | Partial | Only reactive limit handling is possible: 429 for the 5-hour window (with `Retry-After`) and 403 for monthly/scope limits. Vercel defines no weekly window; the 5-hour window applies to Token Pass ($5/month; up to $100 list-price usage), not Token Pass Plus ($20/month; up to $200). |
| 24 | ZDR toggle and per-model exceptions (`zdr`, `zdrOverrides`) | Adapted | `zdr: true` sends `providerOptions.gateway.zeroDataRetention: true`; `zdrOverrides[model] === false` omits it for that model. Matches upstream's "only false exempts" rule. |
| 24a | Disallow prompt training toggle | Adapted | `disallowPromptTraining: true` sends `providerOptions.gateway.disallowPromptTraining: true`; Vercel treats it as a separate restriction from ZDR. |
| 25 | ZDR refusal diagnostics (`cmd_zdr_no_providers`) | Adapted | `no_zdr_providers_available` and other ZDR refusals produce a clear `INVALID_REQUEST` naming `zdr`, `zdrOverrides`, and dashboard-team-wide ZDR. |
| 26 | Team-wide ZDR and Token Pass ZDR coverage | Dashboard / external | Team-wide ZDR is an AI Gateway Settings toggle. Token Pass featured requests already satisfy Vercel ZDR and disallow-prompt-training policies; Vercel waives the team-wide ZDR per-request fee for featured requests while Token Pass credit remains. |
| 27 | Automatic plan/deal/peak-price labels and plan-aware model filtering | Not applicable | Vercel has no Command Code plan tiers, deals or peak-pricing schedule. Featured vs non-featured is the available distinction. |

## Request, streaming and protocol behavior

| # | Upstream Command Code feature | Status | Vercel adaptation / reason |
| --- | --- | --- | --- |
| 28 | OpenAI-compatible Chat Completions transport | Adapted | `POST /v1/chat/completions` with Bearer auth and attribution headers. |
| 29 | CLI (`/v1/generate`) and Anthropic Messages transports | Not ported | Vercel AI Gateway also exposes Responses/Messages shapes, but this fork is intentionally OpenAI Chat Completions only. |
| 30 | SSE text and reasoning streaming | Adapted | Parses OpenAI SSE, emits text/reasoning deltas, buffers tool calls, and maps finish reasons. |
| 31 | Tool calls and tool-schema normalization | Adapted | Drops unpaired tool calls/results; normalizes non-object root schemas (type-less object, root `$ref`, combinators, scalar roots) to an object schema. |
| 32 | Image input, vision gating, resize/byte caps | Adapted | Image modalities come from the catalog; images are converted to data URLs through the DSH attachment service with a 1568px long-edge/1 MiB target. |
| 33 | Image offload cache mitigation (`offloadSeenImagesForCache`) and 32 MiB whole-body budget | Not ported | Command Code-specific CLI cache workaround; Vercel's request body constraints are not documented as a matching 32 MiB cap. |
| 34 | Stop sequences | Adapted | Vercel Chat Completions accepts `stop`; the provider passes it through. |
| 35 | Usage, prompt-cache and reasoning-token accounting | Adapted | Maps `usage` fields and keeps cache-read tokens disjoint from input tokens; emits reasoning-token counts when reported. |
| 36 | Reasoning replay and tool-pair replay rules | Partial | Replays assistant text/tool calls with matching tool results and optional `reasoning_content`; no provider-signed/encrypted reasoning blocks exist on this API. |
| 37 | Reasoning stalls, DSML detection, raw stream tracing | Not ported | Command Code-specific diagnostics; Vercel malformed streams still fail with `MALFORMED_RESPONSE`. |
| 38 | Timeouts (request headers, stream idle) | Adapted | `requestTimeoutMs` and `streamIdleTimeoutMs`, both default 300s, with AbortController handling. |
| 39 | Retries and provider retry policy | Partial | Relies on DSH runtime retry behavior plus `Retry-After`; no upstream-style per-step budget or providerRetryPolicy override. |
| 40 | Request routing (`providerOrder`, `providerOnly`) | Adapted | Emitted as `providerOptions.gateway.order` / `.only`. |
| 41 | Volatile/live settings updates | Adapted | Config fields are marked volatile and unwrapped per request, so saved profile settings reach the next request without a restart. `apiKey` stays composition-only. |

## Multi-key rotation behavior

Multiple credentials are configured as additional accounts after the default
credential:

```yaml
llm-vercel:
  apiKeyEnv: AI_GATEWAY_API_KEY       # default account
  activeAccount: TEAM_B_KEY           # optional preferred account
  accounts:
    - label: Team B
      apiKeyEnv: TEAM_B_KEY
    - label: Team C
      apiKeyEnv: TEAM_C_KEY
  modelAccountRules:                  # optional, first matching rule wins
    - models: [zai/glm-5.3]
      account: TEAM_B_KEY
```

- The default account is always first. Additional accounts are resolved by their
  own literal `apiKey` or `apiKeyEnv`; explicit accounts do not inherit
  `AI_GATEWAY_API_KEY`/`VERCEL_OIDC_TOKEN` fallbacks.
- `activeAccount` prefers one account, but requests fall back to other usable
  accounts while it is cooling down and return to it once its cooldown expires.
- `modelAccountRules` routes matching model ids to their assigned account while
  it is usable, then falls back to normal rotation.
- On HTTP `401` (invalid key), `403` quota/allowance errors, or `429` rate/quota
  errors, the adapter cools that account down and retries the same request with
  the next usable account. `Retry-After` is honored when present; defaults are
  5 minutes for auth, 15 minutes for rate limits, and 1 hour for quota.
- Token Pass key-scope `403` errors (for example a Token Pass-scoped key used on a
  non-featured model) and ZDR refusals are request-level: the adapter tries the
  next key for that request but does not cool the scoped key down, so it remains
  usable for featured models.
- If every account is cooling down, the next request fails immediately with a
  `RATE_LIMIT`/`QUOTA`/`AUTH` error naming the next available account and reset
  time instead of hammering limited keys. Replacing a credential under the same
  reference clears its cooldown on the next resolution.
- Keys from the same Vercel team share that team's Token Pass allowance; rotation
  is useful across different teams/accounts, separate AI Gateway budgets, or
  keys with different Token Pass scopes. It does not create extra allowance on a
  single team.
- `/vercel` lists configured accounts and any active cooldowns. There is still no
  live plan/quota API, so rotation is reactive rather than pre-emptive.

## Web search, UI and operations

| # | Upstream Command Code feature | Status | Vercel adaptation / reason |
| --- | --- | --- | --- |
| 42 | DSH web-search provider using the same API key | Not adapted | Vercel offers model-side search tools in Chat Completions/Messages/Responses (Perplexity, Exa, Tako, Browserbase, DeepSeek, Parallel, provider-native tools), not a standalone `/web-search` backend. DSH's `web_search` provider remains on its other backend; adding a Vercel-backed standalone search would require a model call and a different tool contract. |
| 43 | Web settings page with accounts, model display, context and advanced cards | Adapted | Settings page provides collapsible Accounts/Model display/Context/Advanced groups, account cards, live credits cards, model list prices and staged saves; a sidebar usage card mirrors the upstream footer card. Missing only upstream's sign-in, update UI and local cost analytics. |
| 44 | TUI settings page and `/commandcode` command | Partial | `/vercel` works wherever DSH mounts the commands service, including TUI/Web; no custom TUI settings form. |
| 45 | Browser locale switching / English–Chinese command copy | Partial | Settings page has EN/ZH dictionaries; `/vercel` command output is English. |
| 46 | Update checks, service status/health probes, plugin update UI | Not ported | Upstream client/browser network surfaces; install updates use DSH's Git/plugin page and GitHub Releases. |
| 47 | Official CLI / shell integration and `Dsh` profile help text | Not ported | Upstream install/update notes are adapted in this README; no Command Code CLI dependency exists. |
| 48 | CI/CD, packaging and release automation | Adapted independently | This fork has its own CI, security audit, tag release workflow, package verifier, and Git-install-compatible committed `lib/`. |

## Deliberate non-parity summary

1. **No browser OAuth sign-in or provider-side account creation** — Vercel keys come from the dashboard/CLI (or the Vercel REST API with a Vercel access token); this plugin stores pasted keys and does not handle Vercel account login or key creation/revocation.
2. **Live credits are read-only and limited** — `/v1/credits` supplies balance, Token Pass remaining and the 5-hour window, but not the plan tier or monthly allowance percentage; the dashboard Token Pass tab remains authoritative. `/v1/report` usage analysis is paid, Pro/Enterprise-only, and not called automatically.
3. **Reporting metadata and provider options are config-level** — `providerSort`, `sessionAffinity`, `caching`, `zdr`/`zdrOverrides`, `disallowPromptTraining`, and `reportingUser`/`reportingTags` are available in the Advanced form; `headquarters`, `inferenceRegion`, request-scoped BYOK and model fallbacks are not exposed yet.
4. **No weekly quota** — Vercel's Token Pass docs define a 5-hour window (Token Pass $5 tier only) and a monthly allowance, not a weekly window.
5. **No standalone DSH web-search backend** — Vercel search is a model-side tool, not a standalone search endpoint.
6. **Live list prices, no local cost analytics** — `/v1/models` pricing is fetched and displayed; upstream's session/turn cost projection, price snapshots and usage-analysis views are not ported, and `/v1/report` is paid/opt-in. The Web settings page and sidebar usage card are implemented; plugin self-update and usage-analysis UI are not.
7. **OpenAI Chat Completions only** — CLI `generate` and Anthropic Messages transports are not ported.
