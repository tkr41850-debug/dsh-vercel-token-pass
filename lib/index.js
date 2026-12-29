import z from "@deepseek-ai/schemastery";
import { credentialRef } from "@deepseek-ai/dsh-credentials";
import { LlmAdapter, LlmError, ReasoningEffortId, ToolCallId, attributionHeaders, isContextWindowExceededError, isQuotaExceededError, offloadedImageText } from "@deepseek-ai/dsh-llm";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
// src/config-volatile.ts
/**
* Helpers for DSH's volatile profile-config references.
*
* The loader marks supported settings fields volatile and hands them to the
* plugin as frozen `{ get() }` references that are written in place. Reading a
* fresh plain value for every request lets saved settings reach the next model
* call without restarting the plugin.
*/
function markVolatile(schema) {
	return schema.volatile();
}
function markVolatileFields(fields, skip = []) {
	return Object.fromEntries(Object.entries(fields).map(([name, schema]) => [name, skip.includes(name) ? schema : markVolatile(schema)]));
}
function isVolatileRef(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value) && Object.isFrozen(value) && typeof value.get === "function";
}
/** Read every top-level field, resolving volatile references to fresh plain values. */
function unwrapVolatileConfig(config) {
	if (typeof config !== "object" || config === null) return config;
	const plain = {};
	for (const [field, value] of Object.entries(config)) plain[field] = isVolatileRef(value) ? value.get() : value;
	return plain;
}
// src/config.ts
/**
* Configuration and credential resolution for the Vercel AI Gateway
* (Token Pass) provider.
*/
const PROVIDER = "vercel";
const PLUGIN_NAME = "llm-vercel";
const DISPLAY_NAME = "Vercel AI Gateway";
const DEFAULT_API_KEY_ENV = "AI_GATEWAY_API_KEY";
const FALLBACK_API_KEY_ENV = "VERCEL_OIDC_TOKEN";
const DEFAULT_API_BASE = "https://ai-gateway.vercel.sh/v1";
const MAX_TIMER_DELAY_MS = 2147483647;
const MAX_CONTEXT_WINDOW = 1e7;
const Config = z.object(markVolatileFields({
	apiKeyEnv: z.string().role("credential-ref").default(DEFAULT_API_KEY_ENV),
	apiKey: z.string().role("secret"),
	accounts: z.array(z.object({
		label: z.string(),
		apiKeyEnv: z.string().role("credential-ref"),
		apiKey: z.string().role("secret")
	})),
	activeAccount: z.string(),
	modelAccountRules: z.array(z.object({
		models: z.array(z.string()),
		account: z.string()
	})),
	apiBase: z.string(),
	featuredModelsOnly: z.boolean(),
	visibleModels: z.array(z.string()),
	modelNames: z.dict(z.string()),
	contextWindow: z.number().min(1).max(MAX_CONTEXT_WINDOW).step(1),
	contextWindowOverrides: z.dict(z.number().min(1).max(MAX_CONTEXT_WINDOW).step(1)),
	maxOutputTokens: z.number().min(1).max(1e6).step(1),
	providerOrder: z.array(z.string()),
	providerOnly: z.array(z.string()),
	providerSort: z.union([
		"cost",
		"ttft",
		"tps"
	]),
	sessionAffinity: z.boolean(),
	caching: z.union(["auto"]),
	reportingUser: z.string(),
	reportingTags: z.array(z.string()),
	zdr: z.boolean(),
	disallowPromptTraining: z.boolean(),
	zdrOverrides: z.dict(z.boolean()),
	requestTimeoutMs: z.number().min(1).max(MAX_TIMER_DELAY_MS),
	streamIdleTimeoutMs: z.number().min(1).max(MAX_TIMER_DELAY_MS),
	modelsCachePath: z.string()
}, ["apiKey"]));
function positiveInt(value) {
	return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : void 0;
}
function cleanString(value) {
	return typeof value === "string" && value.trim() !== "" ? value.trim() : void 0;
}
function resolveAccounts(config, apiKeyEnv, apiKey) {
	const accounts = [{
		id: "default",
		label: "Default",
		apiKeyEnv,
		...apiKey === void 0 ? {} : { apiKey },
		allowFallback: true
	}];
	const seen = /* @__PURE__ */ new Set(["default"]);
	const raw = Array.isArray(config.accounts) ? config.accounts : [];
	for (const [index, entry] of raw.entries()) {
		if (typeof entry !== "object" || entry === null) continue;
		const label = cleanString(entry.label) ?? `Account ${index + 2}`;
		const ref = cleanString(entry.apiKeyEnv);
		const literal = cleanString(entry.apiKey);
		if (ref === void 0 && literal === void 0) continue;
		const id = ref ?? `account-${index + 2}`;
		if (seen.has(id)) continue;
		seen.add(id);
		accounts.push({
			id,
			label,
			...ref === void 0 ? {} : { apiKeyEnv: ref },
			...literal === void 0 ? {} : { apiKey: literal },
			allowFallback: false
		});
	}
	return accounts;
}
function resolveAccountReference(accounts, raw) {
	const value = cleanString(raw);
	if (value === void 0) return void 0;
	return accounts.find((account) => account.id === value || account.apiKeyEnv === value || account.label === value)?.id;
}
function resolveModelAccountRules(accounts, raw) {
	if (!Array.isArray(raw)) return [];
	const rules = [];
	for (const rule of raw) {
		if (typeof rule !== "object" || rule === null) continue;
		const models = readStringList(rule.models);
		const account = resolveAccountReference(accounts, rule.account);
		if (models.length > 0 && account !== void 0) rules.push({
			models,
			account
		});
	}
	return rules;
}
function readBooleanMap(value) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
	const out = {};
	for (const [key, item] of Object.entries(value)) if (typeof item === "boolean") out[key] = item;
	return out;
}
function readStringMap(value) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
	const out = {};
	for (const [key, item] of Object.entries(value)) if (typeof item === "string" && item.length > 0) out[key] = item;
	return out;
}
function readNumberMap(value, max) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
	const out = {};
	for (const [key, item] of Object.entries(value)) {
		const n = positiveInt(item);
		if (n !== void 0 && n <= max) out[key] = n;
	}
	return out;
}
function readStringList(value) {
	if (!Array.isArray(value)) return [];
	return value.filter((item) => typeof item === "string" && item.trim() !== "").map((item) => item.trim());
}
/** Normalize an AI Gateway base URL to an absolute API root ending in /v1. */
function normalizeApiBase(raw) {
	const input = (raw ?? "https://ai-gateway.vercel.sh/v1").trim();
	let url;
	try {
		url = new URL(input);
	} catch {
		throw new LlmError(`Invalid Vercel AI Gateway apiBase: ${input}`, "INVALID_CONFIG");
	}
	if (url.protocol !== "https:" && url.protocol !== "http:") throw new LlmError(`Vercel AI Gateway apiBase must use http or https: ${input}`, "INVALID_CONFIG");
	if (url.username !== "" || url.password !== "") throw new LlmError("Vercel AI Gateway apiBase must not include credentials; use apiKey/apiKeyEnv", "INVALID_CONFIG");
	url.search = "";
	url.hash = "";
	let path = url.pathname.replace(/\/+$/, "");
	path = path.replace(/\/(?:chat\/completions|models|messages)$/, "");
	if (!/\/v1$/.test(path)) path = `${path}/v1`;
	url.pathname = path || "/v1";
	return url.toString().replace(/\/+$/, "");
}
function resolveConfig(input = {}) {
	const config = unwrapVolatileConfig(input);
	const apiKeyEnv = typeof config.apiKeyEnv === "string" && config.apiKeyEnv.trim() !== "" ? config.apiKeyEnv.trim() : DEFAULT_API_KEY_ENV;
	const apiKey = typeof config.apiKey === "string" && config.apiKey.trim() !== "" ? config.apiKey.trim() : void 0;
	const accounts = resolveAccounts(config, apiKeyEnv, apiKey);
	const activeAccount = resolveAccountReference(accounts, config.activeAccount);
	const contextWindow = positiveInt(config.contextWindow);
	const maxOutputTokens = positiveInt(config.maxOutputTokens);
	return {
		apiKeyEnv,
		...apiKey === void 0 ? {} : { apiKey },
		accounts,
		...activeAccount === void 0 ? {} : { activeAccount },
		modelAccountRules: resolveModelAccountRules(accounts, config.modelAccountRules),
		apiBase: normalizeApiBase(config.apiBase),
		featuredModelsOnly: config.featuredModelsOnly !== false,
		visibleModels: readStringList(config.visibleModels),
		modelNames: readStringMap(config.modelNames),
		...contextWindow === void 0 || contextWindow > 1e7 ? {} : { contextWindow },
		contextWindowOverrides: readNumberMap(config.contextWindowOverrides, MAX_CONTEXT_WINDOW),
		...maxOutputTokens === void 0 || maxOutputTokens > 1e6 ? {} : { maxOutputTokens },
		providerOrder: readStringList(config.providerOrder),
		providerOnly: readStringList(config.providerOnly),
		...config.providerSort === "cost" || config.providerSort === "ttft" || config.providerSort === "tps" ? { providerSort: config.providerSort } : {},
		sessionAffinity: config.sessionAffinity !== false,
		...config.caching === "auto" ? { caching: "auto" } : {},
		...typeof config.reportingUser === "string" && config.reportingUser.trim() !== "" ? { reportingUser: config.reportingUser.trim() } : {},
		reportingTags: readStringList(config.reportingTags).slice(0, 10),
		zdr: config.zdr === true,
		disallowPromptTraining: config.disallowPromptTraining === true,
		zdrOverrides: readBooleanMap(config.zdrOverrides),
		requestTimeoutMs: positiveInt(config.requestTimeoutMs) ?? 3e5,
		streamIdleTimeoutMs: positiveInt(config.streamIdleTimeoutMs) ?? 3e5,
		...typeof config.modelsCachePath === "string" && config.modelsCachePath.trim() !== "" ? { modelsCachePath: config.modelsCachePath.trim() } : {}
	};
}
/** Effective ZDR decision for one model: on, off, or exempted by a per-model override. */
function zdrModeFor(config, modelId) {
	if (!config.zdr) return "off";
	return config.zdrOverrides[modelId] === false ? "exempt" : "on";
}
/**
* Resolve the AI Gateway credential for one request. Supports a literal config
* key, the configured credential reference (default AI_GATEWAY_API_KEY), and
* VERCEL_OIDC_TOKEN as a fallback. Re-resolved per request so credential-store
* and environment changes reach the next call without a restart.
*/
async function resolveCredentialRef(ctx, name) {
	let credentials;
	try {
		credentials = ctx.get("credentials");
	} catch {
		credentials = void 0;
	}
	if (credentials !== void 0) try {
		const resolved = await credentials.resolve(credentialRef(name));
		if (resolved !== void 0 && resolved.value.trim() !== "") return resolved.value.trim();
	} catch {}
	const ambient = process.env[name];
	return typeof ambient === "string" && ambient.trim() !== "" ? ambient.trim() : void 0;
}
/** Resolve one configured account's key. Explicit accounts never inherit the default env fallbacks. */
async function resolveAccountKey(ctx, config, account) {
	if (account.apiKey !== void 0) return account.apiKey;
	const names = [];
	const candidates = account.allowFallback ? [
		account.apiKeyEnv ?? config.apiKeyEnv,
		DEFAULT_API_KEY_ENV,
		FALLBACK_API_KEY_ENV
	] : [account.apiKeyEnv];
	for (const name of candidates) {
		if (name === void 0) continue;
		const trimmed = name.trim();
		if (trimmed !== "" && !names.includes(trimmed)) names.push(trimmed);
	}
	for (const name of names) {
		const value = await resolveCredentialRef(ctx, name);
		if (value !== void 0) return value;
	}
}
/** Resolve the default credential; kept for callers that only need one key. */
async function resolveApiKey(ctx, config) {
	const key = await resolveAccountKey(ctx, config, config.accounts.find((entry) => entry.id === "default") ?? {
		id: "default",
		label: "Default",
		apiKeyEnv: config.apiKeyEnv,
		...config.apiKey === void 0 ? {} : { apiKey: config.apiKey },
		allowFallback: true
	});
	if (key !== void 0) return key;
	throw new LlmError(`Missing Vercel AI Gateway credential. Set ${config.apiKeyEnv} (or VERCEL_OIDC_TOKEN), or configure apiKey.`, "MISSING_CREDENTIAL");
}
// src/catalog.ts
/**
* Vercel AI Gateway model catalog and Token Pass featured-model metadata.
*
* The public `GET /v1/models` endpoint requires no authentication and carries
* context windows, output limits, modalities, reasoning controls and pricing.
* A static fallback keeps the Token Pass featured models selectable when the
* catalog cannot be fetched.
*/
/** Token Pass featured models, in the order shown by the provider. */
const FEATURED_MODEL_IDS = [
	"moonshotai/kimi-k3",
	"moonshotai/kimi-k3.1-pro",
	"zai/glm-5.3",
	"zai/glm-5.3-flash",
	"zai/glm-5.4",
	"deepseek/deepseek-v4.1-flash",
	"deepseek/deepseek-v4.1-flash-1017",
	"deepseek/deepseek-v4.1-flash-1214",
	"amazon/ergo-1.0"
];
const FEATURED_ORDER = new Map(FEATURED_MODEL_IDS.map((id, index) => [id, index]));
/** Static fallback used only when the live catalog cannot be read. */
const FALLBACK_FEATURED_MODELS = [
	{
		id: "moonshotai/kimi-k3",
		name: "Kimi K3",
		contextWindow: 1e6,
		maxTokens: 131072,
		inputModalities: ["text", "image"],
		reasoningEfforts: [
			"low",
			"high",
			"max"
		],
		featured: true,
		temperature: false
	},
	{
		id: "moonshotai/kimi-k3.1-pro",
		name: "Kimi K3.1 Pro",
		contextWindow: 1e6,
		maxTokens: 131072,
		inputModalities: ["text", "image"],
		reasoningEfforts: [
			"low",
			"high",
			"max"
		],
		featured: true,
		temperature: true
	},
	{
		id: "zai/glm-5.3",
		name: "GLM 5.3",
		contextWindow: 1e6,
		maxTokens: 131072,
		inputModalities: ["text"],
		reasoningEfforts: [
			"low",
			"high",
			"max"
		],
		featured: true,
		temperature: true
	},
	{
		id: "zai/glm-5.3-flash",
		name: "GLM 5.3 Flash",
		contextWindow: 1e6,
		maxTokens: 131072,
		inputModalities: ["text"],
		reasoningEfforts: [
			"low",
			"high",
			"max"
		],
		featured: true,
		temperature: true
	},
	{
		id: "zai/glm-5.4",
		name: "GLM 5.4",
		contextWindow: 1e6,
		maxTokens: 131072,
		inputModalities: ["text"],
		reasoningEfforts: [
			"low",
			"high",
			"max"
		],
		featured: true,
		temperature: true
	},
	{
		id: "deepseek/deepseek-v4.1-flash",
		name: "DeepSeek V4.1 Flash",
		contextWindow: 1048576,
		maxTokens: 32768,
		inputModalities: ["text", "image"],
		reasoningEfforts: [
			"none",
			"low",
			"high",
			"max"
		],
		featured: true,
		temperature: true
	},
	{
		id: "deepseek/deepseek-v4.1-flash-1017",
		name: "DeepSeek V4.1 Flash 1017",
		contextWindow: 1048576,
		maxTokens: 262144,
		inputModalities: ["text", "image"],
		reasoningEfforts: [
			"none",
			"low",
			"high",
			"max"
		],
		featured: true,
		temperature: true
	},
	{
		id: "deepseek/deepseek-v4.1-flash-1214",
		name: "DeepSeek V4.1 Flash 1214",
		contextWindow: 1048576,
		maxTokens: 262144,
		inputModalities: ["text", "image"],
		reasoningEfforts: [
			"none",
			"low",
			"high",
			"max"
		],
		featured: true,
		temperature: true
	},
	{
		id: "amazon/ergo-1.0",
		name: "Amazon Ergo 1.0",
		contextWindow: 1048576,
		maxTokens: 131072,
		inputModalities: ["text"],
		reasoningEfforts: [
			"low",
			"medium",
			"high",
			"xhigh",
			"max"
		],
		featured: true,
		temperature: true
	}
];
function isRecord$2(value) {
	return typeof value === "object" && value !== null;
}
function positiveNumber(value) {
	return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : void 0;
}
function priceString(value) {
	if (typeof value === "string" && value !== "") return value;
	if (typeof value === "number" && Number.isFinite(value)) return String(value);
}
function priceTiers(raw) {
	if (!Array.isArray(raw)) return void 0;
	const tiers = [];
	for (const item of raw) {
		if (!isRecord$2(item)) continue;
		const cost = priceString(item.cost);
		if (cost === void 0) continue;
		const tier = { cost };
		if (typeof item.min === "number" && Number.isFinite(item.min)) tier.min = item.min;
		if (typeof item.max === "number" && Number.isFinite(item.max)) tier.max = item.max;
		tiers.push(tier);
	}
	return tiers.length > 0 ? tiers : void 0;
}
function parsePriceRate(raw) {
	if (!isRecord$2(raw)) return void 0;
	const rate = {};
	const input = priceString(raw.input);
	const output = priceString(raw.output);
	const cacheRead = priceString(raw.input_cache_read);
	const cacheWrite = priceString(raw.input_cache_write);
	if (input !== void 0) rate.input = input;
	if (output !== void 0) rate.output = output;
	if (cacheRead !== void 0) rate.inputCacheRead = cacheRead;
	if (cacheWrite !== void 0) rate.inputCacheWrite = cacheWrite;
	const inputTiers = priceTiers(raw.input_tiers);
	const outputTiers = priceTiers(raw.output_tiers);
	const cacheReadTiers = priceTiers(raw.input_cache_read_tiers);
	const cacheWriteTiers = priceTiers(raw.input_cache_write_tiers);
	if (inputTiers !== void 0) rate.inputTiers = inputTiers;
	if (outputTiers !== void 0) rate.outputTiers = outputTiers;
	if (cacheReadTiers !== void 0) rate.inputCacheReadTiers = cacheReadTiers;
	if (cacheWriteTiers !== void 0) rate.inputCacheWriteTiers = cacheWriteTiers;
	return Object.keys(rate).length > 0 ? rate : void 0;
}
/** Normalize the `/v1/models` pricing block (USD per token, as decimal strings). */
function parseVercelPricing(raw) {
	if (!isRecord$2(raw)) return void 0;
	const pricing = { ...parsePriceRate(raw) ?? {} };
	if (raw.varies_by_provider === true) pricing.variesByProvider = true;
	const fast = parsePriceRate(raw.fast);
	if (fast !== void 0) pricing.fast = fast;
	if (isRecord$2(raw.regional)) {
		const regional = {};
		for (const [region, value] of Object.entries(raw.regional)) {
			const rate = parsePriceRate(value);
			if (rate !== void 0) regional[region] = rate;
		}
		if (Object.keys(regional).length > 0) pricing.regional = regional;
	}
	return Object.keys(pricing).length > 0 ? pricing : void 0;
}
function stringList(value) {
	return Array.isArray(value) ? value.filter((item) => typeof item === "string" && item !== "") : [];
}
function reasoningEfforts(raw) {
	if (!Array.isArray(raw)) return [];
	const efforts = [];
	const seen = /* @__PURE__ */ new Set();
	for (const option of raw) {
		if (!isRecord$2(option) || option.type !== "effort" || !Array.isArray(option.values)) continue;
		for (const value of option.values) if (typeof value === "string" && value !== "" && !seen.has(value)) {
			seen.add(value);
			efforts.push(value);
		}
	}
	return efforts;
}
/** Normalize one `/v1/models` payload into provider-agnostic language models. */
function parseVercelCatalog(payload) {
	if (!isRecord$2(payload) || !Array.isArray(payload.data)) return [];
	const out = [];
	for (const raw of payload.data) {
		if (!isRecord$2(raw) || typeof raw.id !== "string" || raw.id === "") continue;
		if (raw.type !== void 0 && raw.type !== "language") continue;
		const modalities = isRecord$2(raw.modalities) ? raw.modalities : void 0;
		const inputs = stringList(modalities?.input);
		const outputs = stringList(modalities?.output);
		if (outputs.length > 0 && !outputs.includes("text")) continue;
		const id = raw.id;
		const name = typeof raw.name === "string" && raw.name.trim() !== "" ? raw.name.trim() : id;
		const contextWindow = positiveNumber(raw.context_window);
		const maxTokens = positiveNumber(raw.max_tokens);
		const pricing = parseVercelPricing(raw.pricing);
		const featured = FEATURED_ORDER.has(id);
		out.push({
			id,
			name,
			...featured ? { description: "Token Pass featured model" } : {},
			...contextWindow === void 0 ? {} : { contextWindow },
			...maxTokens === void 0 ? {} : { maxTokens },
			inputModalities: inputs.includes("image") ? ["text", "image"] : ["text"],
			reasoningEfforts: reasoningEfforts(raw.reasoning_options),
			featured,
			temperature: raw.temperature !== false,
			...pricing === void 0 ? {} : { pricing }
		});
	}
	return out;
}
async function fetchVercelCatalogPayload(config, fetchImpl = fetch, signal) {
	const controller = new AbortController();
	const timeoutMs = Math.min(config.requestTimeoutMs, 3e4);
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	const combined = signal === void 0 ? controller.signal : AbortSignal.any([signal, controller.signal]);
	try {
		const response = await fetchImpl(`${config.apiBase}/models`, {
			method: "GET",
			headers: {
				accept: "application/json",
				...attributionHeaders()
			},
			signal: combined
		});
		if (!response.ok) throw new Error(`Vercel AI Gateway catalog returned HTTP ${response.status}`);
		return await response.json();
	} finally {
		clearTimeout(timer);
	}
}
/** Fetch the public Vercel AI Gateway model catalog. */
async function fetchVercelCatalog(config, fetchImpl = fetch, signal) {
	return parseVercelCatalog(await fetchVercelCatalogPayload(config, fetchImpl, signal));
}
function cachePathFor(path) {
	if (path === "~") return homedir();
	return path.startsWith("~/") ? join(homedir(), path.slice(2)) : path;
}
async function writeCatalogCache(config, payload) {
	if (config.modelsCachePath === void 0) return;
	const target = cachePathFor(config.modelsCachePath);
	const temporary = `${target}.${process.pid}.${Date.now()}.tmp`;
	try {
		await mkdir(dirname(target), { recursive: true });
		await writeFile(temporary, `${JSON.stringify({
			version: 1,
			apiBase: config.apiBase,
			savedAt: (/* @__PURE__ */ new Date()).toISOString(),
			payload
		})}\n`, "utf8");
		await rename(temporary, target);
	} catch {}
}
async function readCatalogCache(config) {
	if (config.modelsCachePath === void 0) return [];
	try {
		const parsed = JSON.parse(await readFile(cachePathFor(config.modelsCachePath), "utf8"));
		if (!isRecord$2(parsed) || parsed.version !== 1 || parsed.apiBase !== config.apiBase) return [];
		return parseVercelCatalog(parsed.payload);
	} catch {
		return [];
	}
}
async function loadVercelCatalog(config, fetchImpl, signal) {
	try {
		const payload = await fetchVercelCatalogPayload(config, fetchImpl, signal);
		const live = parseVercelCatalog(payload);
		if (live.length > 0) {
			await writeCatalogCache(config, payload);
			return live;
		}
	} catch {}
	const cached = await readCatalogCache(config);
	if (cached.length > 0) return cached;
	return [...FALLBACK_FEATURED_MODELS];
}
function applyOverrides(model, config) {
	const contextWindow = config.contextWindowOverrides[model.id] ?? config.contextWindow ?? model.contextWindow;
	const name = config.modelNames[model.id] ?? model.name;
	return {
		...model,
		name,
		...contextWindow === void 0 ? {} : { contextWindow }
	};
}
function formatContext(contextWindow) {
	if (contextWindow >= 1e6) return `${Number((contextWindow / 1e6).toFixed(2))}M`;
	if (contextWindow >= 1e3) return `${Number((contextWindow / 1e3).toFixed(1))}K`;
	return String(contextWindow);
}
function toInfo(provider, model) {
	const description = model.featured ? model.contextWindow === void 0 ? "Token Pass featured model" : `Token Pass featured model · ${formatContext(model.contextWindow)} context` : model.description;
	return {
		provider,
		id: model.id,
		name: model.name,
		...description === void 0 ? {} : { description },
		inputModalities: model.inputModalities,
		...model.featured ? { badge: {
			text: { en: "Token Pass" },
			tone: "info"
		} } : {}
	};
}
/** Look up one normalized model entry (full catalog, including non-featured models). */
async function lookupVercelModel(config, modelId, fetchImpl, signal, source) {
	return (source ?? await loadVercelCatalog(config, fetchImpl, signal)).map((model) => applyOverrides(model, config)).find((model) => model.id === modelId);
}
/** List selectable models for the provider route. */
async function listVercelModels(provider, config, fetchImpl, signal, source) {
	const catalog = (source ?? await loadVercelCatalog(config, fetchImpl, signal)).map((model) => applyOverrides(model, config));
	const sorted = [...config.visibleModels.length > 0 ? catalog.filter((model) => config.visibleModels.includes(model.id)) : config.featuredModelsOnly ? catalog.filter((model) => model.featured) : catalog];
	if (config.visibleModels.length === 0 && config.featuredModelsOnly) sorted.sort((a, b) => {
		return (FEATURED_ORDER.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (FEATURED_ORDER.get(b.id) ?? Number.MAX_SAFE_INTEGER);
	});
	return sorted.map((model) => toInfo(provider, model));
}
/** Resolve exact metadata for one model, including featured models outside a filtered picker. */
async function resolveVercelModel(provider, modelId, config, fetchImpl, signal, source) {
	const entry = (source ?? await loadVercelCatalog(config, fetchImpl, signal)).map((model) => applyOverrides(model, config)).find((model) => model.id === modelId);
	if (entry === void 0) return {
		provider,
		id: modelId,
		name: config.modelNames[modelId] ?? modelId,
		inputModalities: ["text"]
	};
	const maxTokens = config.maxOutputTokens === void 0 ? entry.maxTokens : entry.maxTokens === void 0 ? config.maxOutputTokens : Math.min(entry.maxTokens, config.maxOutputTokens);
	const efforts = entry.reasoningEfforts;
	return {
		...toInfo(provider, entry),
		toolUpdate: "addition-only",
		...entry.contextWindow === void 0 ? {} : { context: { contextWindow: entry.contextWindow } },
		...maxTokens === void 0 ? {} : { defaultMaxTokens: maxTokens },
		...efforts.length === 0 ? {} : { reasoning: { efforts: efforts.map((effort) => ({
			id: ReasoningEffortId(effort),
			name: effort
		})) } }
	};
}
// src/tool-schema.ts
/**
* Tool-schema root normalization, adapted from dsh-commandcode-provider (MIT).
*
* Vercel AI Gateway validates every function schema's root as an object schema.
* Tools can come from third-party plugins or MCP bridges with a hand-written
* schema, a root `$ref`, or a combinator; normalize only the root so such tools
* do not fail the whole request.
*/
const SCHEMA_NORMALIZE_MAX_DEPTH = 4;
function isRecord$1(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isObjectShaped(node) {
	return isRecord$1(node.properties) || isRecord$1(node.patternProperties) || Array.isArray(node.required) || node.additionalProperties !== void 0;
}
function requiredNames(node) {
	return Array.isArray(node.required) ? node.required.filter((name) => typeof name === "string") : [];
}
function resolveLocalRef(root, ref) {
	if (!ref.startsWith("#/")) return void 0;
	let node = root;
	for (const rawSegment of ref.slice(2).split("/")) {
		const segment = rawSegment.replace(/~1/g, "/").replace(/~0/g, "~");
		if (!isRecord$1(node)) return void 0;
		node = node[segment];
	}
	return isRecord$1(node) ? node : void 0;
}
function mergeCombinatorBranches(node, depth) {
	if (depth >= SCHEMA_NORMALIZE_MAX_DEPTH) return void 0;
	const properties = {};
	const required = /* @__PURE__ */ new Set();
	const alternatives = [];
	let sawBranch = false;
	for (const key of [
		"allOf",
		"anyOf",
		"oneOf"
	]) {
		const branches = node[key];
		if (!Array.isArray(branches)) continue;
		const objectBranches = [];
		for (const branch of branches) {
			if (!isRecord$1(branch)) continue;
			objectBranches.push(normalizeToolParameters(branch, depth + 1));
		}
		if (objectBranches.length === 0) continue;
		sawBranch = true;
		const names = objectBranches.map(requiredNames);
		if (key === "allOf") for (const name of names.flat()) required.add(name);
		else if (names.length > 0) alternatives.push(names[0].filter((name) => names.every((list) => list.includes(name))));
		for (const branch of objectBranches) {
			const branchProperties = isRecord$1(branch.properties) ? branch.properties : {};
			for (const [name, schema] of Object.entries(branchProperties)) if (!(name in properties)) properties[name] = schema;
		}
	}
	if (!sawBranch) return void 0;
	for (const group of alternatives) for (const name of group) required.add(name);
	const merged = {
		type: "object",
		properties
	};
	if (required.size > 0) merged.required = [...required];
	if (node.additionalProperties !== void 0) merged.additionalProperties = node.additionalProperties;
	for (const key of ["description", "title"]) if (node[key] !== void 0) merged[key] = node[key];
	return merged;
}
function normalizeToolParameters(parameters, depth) {
	if (!isRecord$1(parameters)) return {
		type: "object",
		properties: {},
		additionalProperties: true
	};
	if (parameters.type === "object") return parameters;
	if (Array.isArray(parameters.type) && parameters.type.includes("object")) return {
		...parameters,
		type: "object"
	};
	if (parameters.type === void 0 || parameters.type === null) {
		if (typeof parameters.$ref === "string" && depth < SCHEMA_NORMALIZE_MAX_DEPTH) {
			const target = resolveLocalRef(parameters, parameters.$ref);
			if (target !== void 0) {
				const { $ref: _ref, ...rest } = parameters;
				return normalizeToolParameters({
					...target,
					...rest
				}, depth + 1);
			}
		}
		if (isObjectShaped(parameters)) return {
			...parameters,
			type: "object"
		};
		const merged = mergeCombinatorBranches(parameters, depth);
		if (merged !== void 0) return merged;
		if (typeof parameters.$ref === "string") return {
			...parameters,
			type: "object"
		};
	}
	return {
		type: "object",
		properties: {},
		additionalProperties: true
	};
}
/** Normalize a tool's root parameter schema to an object schema. */
function toolParametersSchema(parameters) {
	return normalizeToolParameters(parameters, 0);
}
// src/messages.ts
/**
* Convert DeepSeek Harness messages and tools to the OpenAI-compatible Chat
* Completions shape used by Vercel AI Gateway.
*/
function blockText(blocks) {
	return blocks.filter((block) => block.type === "text" || block.type === "reasoning").map((block) => block.text ?? "").filter((text) => text !== "").join("\n");
}
function filePlaceholder(name) {
	return `[file: ${name ?? "attachment"}]`;
}
function toolCallIds(messages) {
	const calls = /* @__PURE__ */ new Set();
	const results = /* @__PURE__ */ new Set();
	for (const message of messages) {
		if (message.role === "tool" && typeof message.toolCallId === "string" && message.toolCallId !== "") results.add(message.toolCallId);
		if (message.role === "assistant") {
			for (const block of message.content) if (block.type === "tool-call" && block.id !== "") calls.add(block.id);
		}
	}
	return {
		calls,
		results
	};
}
async function userContent(parts, readImage) {
	const content = [];
	const pushText = (text) => {
		if (text === "") return;
		const last = content[content.length - 1];
		if (typeof last === "object" && last !== null && last.type === "text") last.text += text;
		else content.push({
			type: "text",
			text
		});
	};
	for (const part of parts) if (part.type === "text") pushText(part.text ?? "");
	else if (part.type === "file") pushText(filePlaceholder(part.name));
	else if (part.type === "image") {
		if (part.ref === void 0) continue;
		if (part.offloaded === true) {
			pushText(offloadedImageText(part.ref));
			continue;
		}
		if (readImage === void 0) throw new LlmError("Image input requires the durable attachment service", "UNSUPPORTED_CONTENT");
		const url = await readImage(part.ref);
		content.push({
			type: "image_url",
			image_url: { url }
		});
	}
	if (content.length === 0) return "";
	if (content.length === 1 && typeof content[0] === "object" && content[0] !== null && content[0].type === "text") return content[0].text;
	return content;
}
/**
* Convert the harness message history to OpenAI Chat Completions messages.
* Tool calls without a paired tool result and tool results without a call are
* dropped together so the wire never contains an orphaned half-pair. Images
* nested in a tool result are carried in a following user message because the
* OpenAI `tool` role accepts text only.
*/
async function messagesToOpenAI(messages, options = {}) {
	const { calls, results } = toolCallIds(messages);
	const paired = new Set([...calls].filter((id) => results.has(id)));
	const systemParts = [];
	if (typeof options.system === "string" && options.system.trim() !== "") systemParts.push(options.system);
	for (const message of messages) {
		if (message.role !== "system" && message.role !== "developer") continue;
		const text = blockText(message.content);
		if (text.trim() !== "") systemParts.push(text);
	}
	const out = [];
	if (systemParts.length > 0) out.push({
		role: "system",
		content: systemParts.join("\n\n")
	});
	const pendingImages = [];
	const flushImages = () => {
		for (const pending of pendingImages) out.push(pending);
		pendingImages.length = 0;
	};
	for (const message of messages) {
		if (message.role === "system" || message.role === "developer") continue;
		if (message.role === "user") {
			flushImages();
			const parts = [];
			for (const block of message.content) if (block.type === "text") parts.push({
				type: "text",
				text: block.text
			});
			else if (block.type === "image") parts.push({
				type: "image",
				ref: block.attachment,
				offloaded: block.offloaded === true
			});
			else if (block.type === "file") parts.push({
				type: "file",
				name: block.attachment.name
			});
			out.push({
				role: "user",
				content: await userContent(parts, options.readImage)
			});
			continue;
		}
		if (message.role === "assistant") {
			flushImages();
			const text = message.content.filter((block) => block.type === "text").map((block) => block.text).join("");
			const reasoning = message.content.filter((block) => block.type === "reasoning").map((block) => block.text).join("\n");
			const toolCalls = message.content.filter((block) => block.type === "tool-call" && paired.has(block.id)).map((block) => ({
				id: block.id,
				type: "function",
				function: {
					name: block.name,
					arguments: block.arguments
				}
			}));
			if (text === "" && reasoning === "" && toolCalls.length === 0) continue;
			const assistant = {
				role: "assistant",
				content: text !== "" ? text : toolCalls.length > 0 ? null : ""
			};
			if (reasoning !== "") assistant.reasoning_content = reasoning;
			if (toolCalls.length > 0) assistant.tool_calls = toolCalls;
			out.push(assistant);
			continue;
		}
		if (!paired.has(message.toolCallId)) continue;
		message.content;
		const textParts = [];
		const images = [];
		for (const block of message.content) if (block.type === "text" || block.type === "reasoning") {
			if (block.text !== "") textParts.push(block.text);
		} else if (block.type === "image") images.push(block.attachment);
		else if (block.type === "file") textParts.push(filePlaceholder(block.attachment.name));
		const text = textParts.join("\n");
		out.push({
			role: "tool",
			tool_call_id: message.toolCallId,
			content: text !== "" ? text : images.length > 0 ? "(image returned; see the attached image)" : ""
		});
		if (images.length > 0) {
			const parts = [{
				type: "text",
				text: `Attached image(s) from tool result (${message.toolCallId}):`
			}];
			for (const ref of images) parts.push({
				type: "image",
				ref
			});
			pendingImages.push({
				role: "user",
				content: await userContent(parts, options.readImage)
			});
		}
	}
	flushImages();
	return out;
}
/** Convert DSH tool schemas to OpenAI function tools. */
function toolsToOpenAI(tools) {
	if (!Array.isArray(tools) || tools.length === 0) return [];
	return tools.map((tool) => ({
		type: "function",
		function: {
			name: tool.name,
			description: tool.description,
			parameters: toolParametersSchema(tool.parameters)
		}
	}));
}
// src/request.ts
async function buildChatRequestBody(input) {
	const messages = await messagesToOpenAI(input.messages, {
		...input.system === void 0 ? {} : { system: input.system },
		...input.readImage === void 0 ? {} : { readImage: input.readImage }
	});
	const tools = toolsToOpenAI(input.tools);
	const body = {
		model: input.model,
		messages,
		stream: true,
		stream_options: { include_usage: true }
	};
	if (input.maxTokens !== void 0 && input.maxTokens > 0) body.max_tokens = input.maxTokens;
	if (typeof input.temperature === "number" && Number.isFinite(input.temperature)) body.temperature = input.temperature;
	if (Array.isArray(input.stop) && input.stop.length > 0) body.stop = [...input.stop];
	if (input.reasoningEffort !== void 0 && input.reasoningEffort !== "") body.reasoning_effort = input.reasoningEffort === "off" ? "none" : String(input.reasoningEffort);
	if (tools.length > 0) body.tools = tools;
	const gateway = {};
	if (input.config.providerOrder.length > 0) gateway.order = [...input.config.providerOrder];
	if (input.config.providerOnly.length > 0) gateway.only = [...input.config.providerOnly];
	if (input.config.providerSort !== void 0) gateway.sort = input.config.providerSort;
	if (input.config.caching !== void 0) gateway.caching = input.config.caching;
	if (input.sessionId !== void 0 && input.sessionId !== "") gateway.sessionId = input.sessionId;
	if (input.config.sessionAffinity === false) gateway.sessionAffinity = false;
	if (input.zeroDataRetention === true) gateway.zeroDataRetention = true;
	if (input.config.disallowPromptTraining) gateway.disallowPromptTraining = true;
	if (input.config.reportingUser !== void 0) gateway.user = input.config.reportingUser;
	if (input.config.reportingTags.length > 0) gateway.tags = [...input.config.reportingTags];
	if (Object.keys(gateway).length > 0) body.providerOptions = { gateway };
	return body;
}
// src/stream.ts
/**
* SSE reader and OpenAI Chat Completions stream mapper for Vercel AI Gateway.
* Buffers tool-call fragments and emits complete tool-call blocks at stream
* end, while text and reasoning stream incrementally.
*/
function isRecord(value) {
	return typeof value === "object" && value !== null;
}
function stringValue(value) {
	return typeof value === "string" ? value : void 0;
}
function numberValue(value) {
	return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : void 0;
}
function extractText(value) {
	if (typeof value === "string") return value;
	if (!Array.isArray(value)) return "";
	let text = "";
	for (const part of value) if (typeof part === "string") text += part;
	else if (isRecord(part) && typeof part.text === "string") text += part.text;
	return text;
}
function extractReasoning(delta) {
	for (const key of [
		"reasoning_content",
		"reasoning_text",
		"reasoning",
		"thinking"
	]) {
		const value = delta[key];
		if (typeof value === "string" && value !== "") return value;
		if (isRecord(value)) {
			const text = stringValue(value.text) ?? stringValue(value.summary);
			if (text !== void 0 && text !== "") return text;
		}
	}
	const details = delta.reasoning_details;
	if (Array.isArray(details)) {
		let text = "";
		for (const entry of details) {
			if (!isRecord(entry)) continue;
			const part = stringValue(entry.text) ?? stringValue(entry.summary);
			if (part !== void 0 && part !== "") text += part;
		}
		if (text !== "") return text;
	}
	return "";
}
function mapUsage(raw) {
	if (!isRecord(raw)) return void 0;
	const prompt = numberValue(raw.prompt_tokens);
	const completion = numberValue(raw.completion_tokens);
	const total = numberValue(raw.total_tokens);
	if (prompt === void 0 && completion === void 0) return void 0;
	const promptDetails = isRecord(raw.prompt_tokens_details) ? raw.prompt_tokens_details : void 0;
	const completionDetails = isRecord(raw.completion_tokens_details) ? raw.completion_tokens_details : void 0;
	const cacheRead = numberValue(promptDetails?.cached_tokens) ?? 0;
	const cacheWrite = numberValue(promptDetails?.cache_creation_input_tokens) ?? 0;
	const reasoningTokens = numberValue(completionDetails?.reasoning_tokens);
	const usage = {
		inputTokens: Math.max(0, (prompt ?? 0) - cacheRead - cacheWrite),
		outputTokens: completion ?? 0,
		cacheReadTokens: cacheRead
	};
	if (cacheWrite > 0) usage.cacheWriteTokens = cacheWrite;
	if (reasoningTokens !== void 0) usage.reasoningTokens = reasoningTokens;
	if (total !== void 0) usage.totalTokens = total;
	return usage;
}
function createState() {
	return {
		nextIndex: 0,
		textIndex: -1,
		text: "",
		reasoningIndex: -1,
		reasoning: "",
		toolCalls: /* @__PURE__ */ new Map()
	};
}
function* mapEvent(state, event) {
	if (!isRecord(event)) return;
	if (isRecord(event.error) || typeof event.error === "string") {
		const error = isRecord(event.error) ? event.error : { message: event.error };
		const message = stringValue(error.message) ?? "Vercel AI Gateway stream error";
		const type = stringValue(error.type) ?? stringValue(error.code) ?? "";
		let code = "UNKNOWN";
		if (/rate|limit/i.test(type) || /rate limit/i.test(message)) code = "RATE_LIMIT";
		else if (/auth|key|credential|unauthorized/i.test(`${type} ${message}`)) code = "AUTH";
		else if (/quota|credit|allowance|billing/i.test(`${type} ${message}`)) code = "QUOTA";
		else if (/context|token.*limit|too long|maximum context/i.test(`${type} ${message}`)) code = "CONTEXT_WINDOW_EXCEEDED";
		else if (/invalid|bad request/i.test(type)) code = "INVALID_REQUEST";
		else if (/server|internal|unavailable/i.test(type)) code = "SERVER";
		throw new LlmError(`Vercel AI Gateway error: ${message}`, code);
	}
	const rawUsage = mapUsage(event.usage);
	if (rawUsage !== void 0) state.usage = rawUsage;
	const choices = Array.isArray(event.choices) ? event.choices : [];
	for (const choice of choices) {
		if (!isRecord(choice)) continue;
		const delta = isRecord(choice.delta) ? choice.delta : void 0;
		if (delta !== void 0) {
			const content = extractText(delta.content);
			if (content !== "") {
				if (state.textIndex < 0) {
					state.textIndex = state.nextIndex++;
					yield {
						type: "block-start",
						index: state.textIndex,
						blockType: "text"
					};
				}
				state.text += content;
				yield {
					type: "text-delta",
					index: state.textIndex,
					text: content
				};
			}
			const reasoning = extractReasoning(delta);
			if (reasoning !== "") {
				if (state.reasoningIndex < 0) {
					state.reasoningIndex = state.nextIndex++;
					yield {
						type: "block-start",
						index: state.reasoningIndex,
						blockType: "reasoning"
					};
				}
				state.reasoning += reasoning;
				yield {
					type: "reasoning-delta",
					index: state.reasoningIndex,
					text: reasoning
				};
			}
			const toolCalls = Array.isArray(delta.tool_calls) ? delta.tool_calls : [];
			for (const rawCall of toolCalls) {
				if (!isRecord(rawCall)) continue;
				const index = typeof rawCall.index === "number" && Number.isInteger(rawCall.index) ? rawCall.index : state.toolCalls.size;
				let call = state.toolCalls.get(index);
				if (call === void 0) {
					call = {
						name: "",
						arguments: ""
					};
					state.toolCalls.set(index, call);
				}
				const id = stringValue(rawCall.id);
				if (id !== void 0 && id !== "") call.id = id;
				const fn = isRecord(rawCall.function) ? rawCall.function : void 0;
				const name = stringValue(fn?.name);
				if (name !== void 0 && name !== "") call.name += name;
				const args = stringValue(fn?.arguments);
				if (args !== void 0) call.arguments += args;
			}
		}
		const finishReason = stringValue(choice.finish_reason);
		if (finishReason !== void 0 && finishReason !== "") state.finishReason = finishReason;
	}
}
function mapFinishReason(reason) {
	if (reason === "tool_calls" || reason === "tool-calls" || reason === "function_call") return { kind: "tool-calls" };
	if (reason === "length" || reason === "max_tokens" || reason === "max_output_tokens") return { kind: "max-tokens" };
	return { kind: "stop" };
}
function* finalize(state) {
	const opened = [];
	if (state.textIndex >= 0) opened.push({
		index: state.textIndex,
		block: {
			type: "text",
			text: state.text
		}
	});
	if (state.reasoningIndex >= 0) opened.push({
		index: state.reasoningIndex,
		block: {
			type: "reasoning",
			text: state.reasoning
		}
	});
	opened.sort((a, b) => a.index - b.index);
	for (const entry of opened) yield {
		type: "block-end",
		index: entry.index,
		block: entry.block
	};
	for (const index of [...state.toolCalls.keys()].sort((a, b) => a - b)) {
		const call = state.toolCalls.get(index);
		if (call === void 0) continue;
		const blockIndex = state.nextIndex++;
		const id = ToolCallId(call.id ?? `call_${index}`);
		yield {
			type: "block-start",
			index: blockIndex,
			blockType: "tool-call"
		};
		yield {
			type: "tool-call-delta",
			index: blockIndex,
			id,
			name: call.name,
			argumentsDelta: call.arguments
		};
		yield {
			type: "block-end",
			index: blockIndex,
			block: {
				type: "tool-call",
				id,
				name: call.name,
				arguments: call.arguments !== "" ? call.arguments : "{}"
			}
		};
	}
	if (state.usage !== void 0) yield {
		type: "usage",
		usage: state.usage
	};
	yield {
		type: "finish",
		reason: mapFinishReason(state.finishReason)
	};
}
/**
* Parse an SSE byte/string stream into JSON events and map them to DSH chunks.
* Non-data SSE fields (event/id/retry/comments) are ignored; data lines are
* joined across multi-line events and `[DONE]` terminates the stream.
*/
async function* streamOpenAIChunks(chunks) {
	const decoder = new TextDecoder();
	const state = createState();
	let buffer = "";
	let dataLines = [];
	let done = false;
	let sawFinish = false;
	const flushEvent = function* () {
		if (dataLines.length === 0) return;
		const payload = dataLines.join("\n").trim();
		dataLines = [];
		if (payload === "" || payload === "[DONE]") {
			done = true;
			return;
		}
		let event;
		try {
			event = JSON.parse(payload);
		} catch (error) {
			throw new LlmError("Vercel AI Gateway stream returned invalid JSON data", "MALFORMED_RESPONSE", { cause: error });
		}
		yield* mapEvent(state, event);
		if (isRecord(event) && Array.isArray(event.choices) && event.choices.some((c) => isRecord(c) && typeof c.finish_reason === "string" && c.finish_reason !== "")) sawFinish = true;
	};
	const handleLine = function* (line) {
		const clean = line.endsWith("\r") ? line.slice(0, -1) : line;
		if (clean === "") {
			yield* flushEvent();
			return;
		}
		if (clean.startsWith(":")) return;
		if (/^(event|id|retry):/.test(clean)) return;
		if (clean.startsWith("data:")) {
			const value = clean.slice(5);
			dataLines.push(value.startsWith(" ") ? value.slice(1) : value);
		}
	};
	for await (const chunk of chunks) {
		buffer += typeof chunk === "string" ? chunk : decoder.decode(chunk, { stream: true });
		let newline = buffer.indexOf("\n");
		while (newline >= 0) {
			const line = buffer.slice(0, newline);
			buffer = buffer.slice(newline + 1);
			yield* handleLine(line);
			if (done) break;
			newline = buffer.indexOf("\n");
		}
		if (done) break;
	}
	if (!done && buffer !== "") yield* handleLine(buffer);
	if (!done) yield* flushEvent();
	if (!sawFinish && state.finishReason === void 0) {}
	yield* finalize(state);
}
// src/credits.ts
function record$1(value) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("AI Gateway credits response is not an object");
	return value;
}
function decimal(value, field) {
	if (typeof value === "string") return value;
	if (typeof value === "number" && Number.isFinite(value)) return String(value);
	throw new Error(`AI Gateway credits response is missing ${field}`);
}
function nullableDecimal(value, field) {
	if (value === null || value === void 0) return null;
	return decimal(value, field);
}
function nullableIso(value, field) {
	if (value === null || value === void 0) return null;
	if (typeof value === "string") return value;
	throw new Error(`AI Gateway credits response has an invalid ${field}`);
}
/** Normalize the `/v1/credits` payload into the shape stored by the UI remote. */
function parseVercelCredits(payload) {
	const source = record$1(payload);
	const rawPass = source.token_pass;
	let tokenPass = null;
	if (rawPass !== null && rawPass !== void 0) {
		const pass = record$1(rawPass);
		const rawWindow = pass.window;
		let window = null;
		if (rawWindow !== null && rawWindow !== void 0) {
			const value = record$1(rawWindow);
			window = {
				limit: decimal(value.limit, "token_pass.window.limit"),
				used: decimal(value.used, "token_pass.window.used"),
				startedAt: nullableIso(value.started_at, "token_pass.window.started_at"),
				resetsAt: nullableIso(value.resets_at, "token_pass.window.resets_at")
			};
		}
		tokenPass = {
			remaining: nullableDecimal(pass.remaining, "token_pass.remaining"),
			resetsAt: nullableIso(pass.resets_at, "token_pass.resets_at"),
			window
		};
	}
	return {
		balance: decimal(source.balance, "balance"),
		totalUsed: decimal(source.total_used, "total_used"),
		tokenPass
	};
}
/** Fetch one credential's team credits; the caller decides how to surface failures. */
async function fetchVercelCredits(options) {
	const fetchImpl = options.fetchImpl ?? fetch;
	const signal = options.signal ?? AbortSignal.timeout(15e3);
	const response = await fetchImpl(`${options.apiBase}/credits`, {
		method: "GET",
		headers: {
			authorization: `Bearer ${options.apiKey}`,
			accept: "application/json"
		},
		signal
	});
	const text = await response.text().catch(() => "");
	if (!response.ok) {
		const detail = text.trim().slice(0, 400);
		throw new Error(`AI Gateway credits request returned HTTP ${response.status}${detail === "" ? "" : `: ${detail}`}`);
	}
	let payload;
	try {
		payload = JSON.parse(text);
	} catch {
		throw new Error("AI Gateway credits response was not valid JSON");
	}
	return parseVercelCredits(payload);
}
// src/adapter.ts
const MAX_REQUEST_IMAGE_LONG_EDGE = 1568;
const MAX_REQUEST_IMAGE_BYTES = 1048576;
function requestImageTarget(ref) {
	const width = Number.isFinite(ref.width) && ref.width > 0 ? ref.width : 1;
	const height = Number.isFinite(ref.height) && ref.height > 0 ? ref.height : 1;
	const scale = Math.min(1, MAX_REQUEST_IMAGE_LONG_EDGE / Math.max(width, height));
	return {
		width: Math.max(1, Math.round(width * scale)),
		height: Math.max(1, Math.round(height * scale)),
		maxImageBytes: MAX_REQUEST_IMAGE_BYTES,
		imageTargetBytes: MAX_REQUEST_IMAGE_BYTES
	};
}
async function imageDataUrl(attachments, ref, signal) {
	const version = await attachments.readImageRequest(ref, requestImageTarget(ref), signal);
	return `data:${version.mediaType};base64,${Buffer.from(version.data).toString("base64")}`;
}
function parseRetryAfter(headers) {
	const raw = headers.get("retry-after");
	if (raw === null || raw.trim() === "") return void 0;
	const seconds = Number(raw);
	if (Number.isFinite(seconds) && seconds > 0) return Math.round(seconds * 1e3);
	const at = Date.parse(raw);
	if (Number.isFinite(at)) {
		const delta = at - Date.now();
		if (delta > 0) return delta;
	}
}
function errorDetail(body) {
	const trimmed = body.trim();
	if (trimmed === "") return "";
	try {
		const parsed = JSON.parse(trimmed);
		if (typeof parsed === "object" && parsed !== null) {
			const record = parsed;
			const error = record.error;
			if (typeof error === "string") return error;
			if (typeof error === "object" && error !== null && typeof error.message === "string") {
				const message = error.message;
				const type = error.type;
				return typeof type === "string" && type !== "" ? `${type}: ${message}` : message;
			}
			if (typeof record.message === "string") return record.message;
		}
	} catch {}
	return trimmed.slice(0, 4e3);
}
function httpError(status, body, headers) {
	const detail = errorDetail(body);
	const text = `${status} ${detail}`.toLowerCase();
	if (/no[_-]?zdr[_-]?providers[_-]?available|no zdr.*providers.*available|zero data retention.*(?:no|not).*provider/.test(text)) return new LlmError("Vercel AI Gateway could not satisfy zero data retention (ZDR) for this model: no ZDR-capable provider is available. Set zdr: false, add this model to zdrOverrides with false, or choose a ZDR-supported model.", "INVALID_REQUEST", { status });
	if ((status === 400 || status === 403 || status === 422) && /zero[ _-]?data[ _-]?retention|\bzdr\b/.test(text)) return new LlmError("Vercel AI Gateway rejected this request under Zero Data Retention (ZDR). Enable team-wide ZDR in AI Gateway Settings or use a ZDR-eligible credential/model; set zdr: false or exempt the model via zdrOverrides to disable the per-request flag.", "INVALID_REQUEST", { status });
	let code = "UNKNOWN";
	if (status === 401) code = "AUTH";
	else if (status === 403) code = isQuotaExceededError(text) || /token pass|credit|allowance|billing|budget/.test(text) ? "QUOTA" : "AUTH";
	else if (status === 429) code = isQuotaExceededError(text) ? "QUOTA" : "RATE_LIMIT";
	else if (status === 402) code = "QUOTA";
	else if (status === 400) code = isContextWindowExceededError(text) ? "CONTEXT_WINDOW_EXCEEDED" : "INVALID_REQUEST";
	else if (status === 404) code = /model/.test(text) ? "UNKNOWN_MODEL" : "INVALID_REQUEST";
	else if (status === 408 || status === 504) code = "TIMEOUT";
	else if (status >= 500) code = "SERVER";
	const message = detail === "" ? `Vercel AI Gateway returned HTTP ${status}` : `Vercel AI Gateway returned HTTP ${status}: ${detail}`;
	const retryAfter = parseRetryAfter(headers);
	return new LlmError(message, code, {
		status,
		...retryAfter === void 0 ? {} : { providerRetryAfterMs: retryAfter }
	});
}
function transportError(error, signal, timedOut) {
	if (signal?.aborted) return new LlmError("Vercel AI Gateway request aborted", "ABORTED", { cause: error });
	if (timedOut) return new LlmError("Vercel AI Gateway request timed out", "TIMEOUT", { cause: error });
	const message = error instanceof Error ? error.message : String(error);
	return new LlmError(`Vercel AI Gateway transport failed: ${message}`, "TRANSPORT", { cause: error });
}
const DEFAULT_AUTH_COOLDOWN_MS = 3e5;
const DEFAULT_RATE_LIMIT_COOLDOWN_MS = 9e5;
const DEFAULT_QUOTA_COOLDOWN_MS = 36e5;
/**
* Decide whether one rejected credential should be taken out of rotation and
* for how long. Token Pass key-scope and ZDR refusals are request-level: try
* another account for this request, but keep the account available for models
* it can serve. Credential, rate and quota failures cool the account down
* using Retry-After when Vercel supplies it.
*/
function classifyAccountFailure(status, error, headers) {
	const retryAfter = parseRetryAfter(headers);
	const text = error.message.toLowerCase();
	if (status === 401) return {
		mark: true,
		cooldownMs: retryAfter ?? DEFAULT_AUTH_COOLDOWN_MS,
		reason: "auth"
	};
	if (status === 403) {
		if (/scoped to token pass|token pass models only|only be used with token pass models|zero[ _-]?data[ _-]?retention|\bzdr\b|no[_-]?zdr[_-]?providers/.test(text)) return {
			mark: false,
			cooldownMs: 0,
			reason: "quota"
		};
		if (error.code === "QUOTA" || /credit|allowance|billing|budget|quota|used up|monthly/.test(text)) return {
			mark: true,
			cooldownMs: retryAfter ?? DEFAULT_QUOTA_COOLDOWN_MS,
			reason: "quota"
		};
		return {
			mark: false,
			cooldownMs: 0,
			reason: "quota"
		};
	}
	if (status === 429) return {
		mark: true,
		cooldownMs: retryAfter ?? (error.code === "QUOTA" ? DEFAULT_QUOTA_COOLDOWN_MS : DEFAULT_RATE_LIMIT_COOLDOWN_MS),
		reason: error.code === "QUOTA" ? "quota" : "rate-limit"
	};
	if (status === 402) return {
		mark: true,
		cooldownMs: retryAfter ?? DEFAULT_QUOTA_COOLDOWN_MS,
		reason: "quota"
	};
	return {
		mark: false,
		cooldownMs: 0,
		reason: "quota"
	};
}
var VercelAdapter = class extends LlmAdapter {
	ctx;
	getConfig;
	fetchImpl;
	catalogCache;
	accountFailures = /* @__PURE__ */ new Map();
	constructor(deps) {
		super();
		this.ctx = deps.ctx;
		this.getConfig = deps.getConfig;
		this.fetchImpl = deps.fetchImpl;
	}
	/** Current rotation state for the `/vercel` provider-details command. */
	accountStatus() {
		const now = Date.now();
		return this.getConfig().accounts.map((account) => {
			const failure = this.accountFailures.get(account.id);
			if (failure === void 0 || failure.cooldownUntil <= now) return {
				id: account.id,
				label: account.label
			};
			return {
				id: account.id,
				label: account.label,
				cooldownUntil: failure.cooldownUntil,
				reason: failure.reason
			};
		});
	}
	/**
	* Team AI Gateway credits and Token Pass windows for each configured account.
	* Failures stay per-account so one bad key does not hide the others.
	*/
	async accountCredits() {
		const config = this.getConfig();
		let keys;
		try {
			keys = await this.resolveAccountKeys();
		} catch (error) {
			return {
				accounts: [],
				fetchedAt: Date.now(),
				error: error instanceof Error ? error.message : String(error)
			};
		}
		return {
			accounts: await Promise.all(keys.map(async ({ account, key }) => {
				try {
					const credits = await fetchVercelCredits({
						apiBase: config.apiBase,
						apiKey: key,
						...this.fetchImpl === void 0 ? {} : { fetchImpl: this.fetchImpl }
					});
					return {
						id: account.id,
						label: account.label,
						configured: true,
						credits
					};
				} catch (error) {
					return {
						id: account.id,
						label: account.label,
						configured: true,
						error: error instanceof Error ? error.message : String(error)
					};
				}
			})),
			fetchedAt: Date.now()
		};
	}
	async resolveAccountKeys() {
		const config = this.getConfig();
		const resolved = [];
		for (const account of config.accounts) {
			const key = await resolveAccountKey(this.ctx, config, account);
			if (key === void 0) continue;
			const previous = this.accountFailures.get(account.id);
			if (previous !== void 0 && previous.key !== key) this.accountFailures.delete(account.id);
			resolved.push({
				account,
				key
			});
		}
		return resolved;
	}
	selectAccount(accounts, config, model, attempted, now) {
		const usable = (entry) => {
			if (attempted.has(entry.account.id)) return false;
			const failure = this.accountFailures.get(entry.account.id);
			return failure === void 0 || failure.cooldownUntil <= now;
		};
		const rule = config.modelAccountRules.find((candidate) => candidate.models.includes(model));
		if (rule !== void 0) {
			const target = accounts.find((entry) => entry.account.id === rule.account);
			if (target !== void 0 && usable(target)) return target;
		}
		if (config.activeAccount !== void 0) {
			const target = accounts.find((entry) => entry.account.id === config.activeAccount);
			if (target !== void 0 && usable(target)) return target;
		}
		return accounts.find(usable);
	}
	coolingError(accounts) {
		const now = Date.now();
		const blocked = accounts.map((entry) => ({
			entry,
			state: this.accountFailures.get(entry.account.id)
		})).filter((item) => item.state !== void 0 && item.state.cooldownUntil > now).sort((a, b) => a.state.cooldownUntil - b.state.cooldownUntil);
		if (blocked.length === 0) return void 0;
		const next = blocked[0];
		const retryAfter = Math.max(1, next.state.cooldownUntil - now);
		const code = next.state.reason === "auth" ? "AUTH" : next.state.reason === "quota" ? "QUOTA" : "RATE_LIMIT";
		return new LlmError(`All configured Vercel AI Gateway credentials are cooling down; next available account "${next.entry.account.label}" (${next.entry.account.id}) at ${new Date(next.state.cooldownUntil).toISOString()} (${next.state.reason}). Add or replace a credential, or retry after the reset.`, code, code === "AUTH" ? {} : { providerRetryAfterMs: retryAfter });
	}
	providerInfo(provider) {
		return {
			id: provider,
			name: "Vercel AI Gateway"
		};
	}
	async catalog(signal) {
		const config = this.getConfig();
		const now = Date.now();
		if (this.catalogCache !== void 0 && this.catalogCache.apiBase === config.apiBase && now - this.catalogCache.at < 3e5) return this.catalogCache.models;
		const models = await loadVercelCatalog(config, this.fetchImpl, signal);
		this.catalogCache = {
			apiBase: config.apiBase,
			at: now,
			models
		};
		return models;
	}
	async listModels(provider, signal) {
		return listVercelModels(provider, this.getConfig(), this.fetchImpl, signal, await this.catalog(signal));
	}
	/** Live catalog rows, including pricing from `/v1/models`, for Host surfaces. */
	async modelCatalog(signal) {
		return this.catalog(signal);
	}
	async resolveModel(provider, model, signal) {
		return resolveVercelModel(provider, model, this.getConfig(), this.fetchImpl, signal, await this.catalog(signal));
	}
	async *stream(options) {
		const config = this.getConfig();
		const catalogModel = await lookupVercelModel(config, options.model, this.fetchImpl, options.signal, await this.catalog(options.signal));
		const attachments = this.ctx.get("attachments");
		const readImage = attachments === void 0 ? void 0 : (ref) => imageDataUrl(attachments, ref, options.signal);
		const limits = [
			options.maxTokens,
			catalogModel?.maxTokens,
			config.maxOutputTokens
		].filter((value) => typeof value === "number" && value > 0);
		const maxTokens = limits.length === 0 ? void 0 : Math.min(...limits);
		const temperature = catalogModel?.temperature === false ? void 0 : options.temperature;
		const body = await buildChatRequestBody({
			model: options.model,
			messages: options.messages,
			...options.system === void 0 ? {} : { system: options.system },
			...options.tools === void 0 ? {} : { tools: options.tools },
			...maxTokens === void 0 ? {} : { maxTokens },
			...temperature === void 0 ? {} : { temperature },
			...options.stop === void 0 ? {} : { stop: options.stop },
			...options.reasoningEffort === void 0 ? {} : { reasoningEffort: options.reasoningEffort },
			...zdrModeFor(config, options.model) === "on" ? { zeroDataRetention: true } : {},
			...options.sessionId === void 0 ? {} : { sessionId: String(options.sessionId) },
			...readImage === void 0 ? {} : { readImage },
			config
		});
		const accounts = await this.resolveAccountKeys();
		if (accounts.length === 0) throw new LlmError("Missing Vercel AI Gateway credential. Set AI_GATEWAY_API_KEY (or VERCEL_OIDC_TOKEN), configure apiKey, or add accounts.", "MISSING_CREDENTIAL");
		const fetchImpl = this.fetchImpl ?? fetch;
		const attempted = /* @__PURE__ */ new Set();
		let lastError;
		for (let attempt = 0; attempt < accounts.length; attempt += 1) {
			const selection = this.selectAccount(accounts, config, options.model, attempted, Date.now());
			if (selection === void 0) break;
			attempted.add(selection.account.id);
			const controller = new AbortController();
			let timedOut = false;
			const headerTimer = setTimeout(() => {
				timedOut = true;
				controller.abort();
			}, config.requestTimeoutMs);
			const requestSignal = options.signal === void 0 ? controller.signal : AbortSignal.any([options.signal, controller.signal]);
			let response;
			try {
				response = await fetchImpl(`${config.apiBase}/chat/completions`, {
					method: "POST",
					headers: {
						authorization: `Bearer ${selection.key}`,
						"content-type": "application/json",
						accept: "text/event-stream",
						...attributionHeaders()
					},
					body: JSON.stringify(body),
					signal: requestSignal
				});
			} catch (error) {
				clearTimeout(headerTimer);
				throw transportError(error, options.signal, timedOut);
			}
			clearTimeout(headerTimer);
			if (!response.ok) {
				const text = await response.text().catch(() => "");
				const error = httpError(response.status, text, response.headers);
				lastError = error;
				if (response.status === 401 || response.status === 402 || response.status === 403 || response.status === 429) {
					const failure = classifyAccountFailure(response.status, error, response.headers);
					if (failure.mark) this.accountFailures.set(selection.account.id, {
						key: selection.key,
						cooldownUntil: Date.now() + failure.cooldownMs,
						reason: failure.reason
					});
					continue;
				}
				throw error;
			}
			this.accountFailures.delete(selection.account.id);
			if (response.body === null) throw new LlmError("Vercel AI Gateway returned an empty response body", "INVALID_RESPONSE");
			let idleTimer;
			const resetIdle = () => {
				if (idleTimer !== void 0) clearTimeout(idleTimer);
				idleTimer = setTimeout(() => {
					timedOut = true;
					controller.abort();
				}, config.streamIdleTimeoutMs);
			};
			resetIdle();
			try {
				const stream = streamOpenAIChunks(response.body);
				for await (const chunk of stream) {
					resetIdle();
					yield chunk;
				}
			} catch (error) {
				if (error instanceof LlmError) throw error;
				throw transportError(error, options.signal, timedOut);
			} finally {
				if (idleTimer !== void 0) clearTimeout(idleTimer);
			}
			return;
		}
		if (lastError !== void 0) throw lastError;
		const cooling = this.coolingError(accounts);
		if (cooling !== void 0) throw cooling;
		throw new LlmError("No usable Vercel AI Gateway credential is configured. Set AI_GATEWAY_API_KEY (or VERCEL_OIDC_TOKEN), configure apiKey, or add accounts.", "MISSING_CREDENTIAL");
	}
};
// src/commands.ts
const TOKEN_PASS_DASHBOARD_URL = "https://vercel.com/d?to=%2F%5Bteam%5D%2F%7E%2Fai-gateway%2Ftoken-pass";
function commandDefinition(deps) {
	return {
		name: "vercel",
		description: "Vercel AI Gateway / Token Pass provider details",
		input: { hint: "[status]" },
		handler: async () => {
			try {
				const config = deps.config();
				let configuredAccounts = 0;
				for (const account of config.accounts) try {
					if (await resolveAccountKey(deps.ctx, config, account) !== void 0) configuredAccounts += 1;
				} catch {}
				const credential = configuredAccounts > 0 ? "configured" : "missing";
				let modelCount;
				try {
					modelCount = (await deps.adapter.listModels(PROVIDER)).length;
				} catch {
					modelCount = void 0;
				}
				const exemptions = Object.entries(config.zdrOverrides).filter(([, value]) => value === false).map(([id]) => id);
				const accountStatuses = deps.adapter.accountStatus();
				const accountLine = accountStatuses.map((account) => {
					if (account.cooldownUntil === void 0) return `${account.id}(${account.label})`;
					return `${account.id}(${account.label}, cooling until ${new Date(account.cooldownUntil).toISOString()}: ${account.reason})`;
				}).join(", ");
				let credits;
				try {
					credits = await deps.adapter.accountCredits?.();
				} catch {
					credits = void 0;
				}
				const usageLines = [];
				if (credits?.error !== void 0) usageLines.push(`- Usage lookup failed: ${credits.error}`);
				else if (credits !== void 0 && credits.accounts.length > 0) for (const account of credits.accounts) {
					if (account.error !== void 0) {
						usageLines.push(`- ${account.id} (${account.label}): usage unavailable: ${account.error}`);
						continue;
					}
					if (account.credits === void 0) continue;
					const parts = [`balance ${account.credits.balance}`, `total used ${account.credits.totalUsed}`];
					if (account.credits.tokenPass === null) parts.push("no active Token Pass");
					else {
						parts.push(`Token Pass remaining ${account.credits.tokenPass.remaining ?? "unknown"}${account.credits.tokenPass.resetsAt === null ? "" : ` (resets ${account.credits.tokenPass.resetsAt})`}`);
						const window = account.credits.tokenPass.window;
						if (window !== null) parts.push(`5-hour ${window.used}/${window.limit}${window.resetsAt === null ? "" : ` (resets ${window.resetsAt})`}`);
					}
					usageLines.push(`- ${account.id} (${account.label}): ${parts.join("; ")}`);
				}
				else usageLines.push("- No configured account key; usage was not queried.");
				return {
					kind: "success",
					text: [
						DISPLAY_NAME,
						`Provider route: ${PROVIDER}`,
						`API base: ${config.apiBase}`,
						`Credential: ${credential} (${configuredAccounts}/${config.accounts.length} accounts configured; reference ${config.apiKeyEnv}; configure keys in Settings → Vercel AI Gateway, with VERCEL_OIDC_TOKEN as the environment fallback)`,
						`Accounts: ${accountStatuses.length}${config.activeAccount === void 0 ? " (automatic rotation)" : ` (preferred ${config.activeAccount})`}${accountLine === "" ? "" : `: ${accountLine}`}`,
						`Model account rules: ${config.modelAccountRules.length}`,
						`Models: ${modelCount === void 0 ? "unavailable" : `${modelCount} visible`} (${config.visibleModels.length > 0 ? `${config.visibleModels.length} explicit visibleModels` : config.featuredModelsOnly ? "Token Pass featured only" : "full language catalog"})`,
						`ZDR: ${config.zdr ? `on${exemptions.length > 0 ? ` (exempt: ${exemptions.join(", ")})` : ""}` : "off; Token Pass featured requests already satisfy Vercel ZDR and disallow-prompt-training policies"}`,
						`Provider routing: order=${config.providerOrder.length > 0 ? config.providerOrder.join(",") : "(default)"}; only=${config.providerOnly.length > 0 ? config.providerOnly.join(",") : "(default)"}`,
						"",
						"Token Pass usage and plan:",
						"- Token Pass ($5/month): 5-hour window limited to 20% of the monthly allowance, plus the monthly allowance; no weekly window.",
						"- Token Pass Plus ($20/month): monthly allowance with no 5-hour window.",
						"- Live balance, Token Pass remaining, 5-hour window and UTC resets (from /v1/credits):",
						...usageLines,
						"- Dashboard Token Pass tab:",
						`  ${TOKEN_PASS_DASHBOARD_URL}`,
						"- This plugin maps 429 (5-hour limit, with Retry-After) and 403 (monthly/scope) responses to DSH rate-limit/quota errors."
					].join("\n")
				};
			} catch (error) {
				return {
					kind: "error",
					text: `Vercel provider status failed: ${error instanceof Error ? error.message : String(error)}`
				};
			}
		}
	};
}
function applyCommands(ctx, deps) {
	ctx.commands.register(commandDefinition(deps));
}
// src/usage-remote.ts
const USAGE_REMOTE_PACKAGE = "dsh-vercel-token-pass";
const USAGE_REMOTE_SERVICE = "vercelUsage";
const USAGE_REMOTE_NAMESPACE = "vercel";
const CREDITS_ENDPOINT = "vercel/credits";
const PRICES_ENDPOINT = "vercel/prices";
function record(value, field) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) throw new TypeError(`vercel/credits result: invalid ${field}`);
	return value;
}
function stringField(source, key, field) {
	if (typeof source[key] !== "string") throw new TypeError(`vercel/credits result: invalid ${field}`);
	return source[key];
}
function booleanField(source, key, field) {
	if (typeof source[key] !== "boolean") throw new TypeError(`vercel/credits result: invalid ${field}`);
	return source[key];
}
function optionalString(source, key, field) {
	if (source[key] === void 0) return void 0;
	return stringField(source, key, field);
}
function nullableString(source, key, field) {
	const value = source[key];
	if (value === null || value === void 0) return null;
	return stringField(source, key, field);
}
function parseCredits(value, field) {
	const source = record(value, field);
	const rawPass = source.tokenPass;
	let tokenPass = null;
	if (rawPass !== null && rawPass !== void 0) {
		const pass = record(rawPass, `${field}.tokenPass`);
		const rawWindow = pass.window;
		let window = null;
		if (rawWindow !== null && rawWindow !== void 0) {
			const row = record(rawWindow, `${field}.tokenPass.window`);
			window = {
				limit: stringField(row, "limit", `${field}.tokenPass.window.limit`),
				used: stringField(row, "used", `${field}.tokenPass.window.used`),
				startedAt: nullableString(row, "startedAt", `${field}.tokenPass.window.startedAt`),
				resetsAt: nullableString(row, "resetsAt", `${field}.tokenPass.window.resetsAt`)
			};
		}
		tokenPass = {
			remaining: nullableString(pass, "remaining", `${field}.tokenPass.remaining`),
			resetsAt: nullableString(pass, "resetsAt", `${field}.tokenPass.resetsAt`),
			window
		};
	}
	return {
		balance: stringField(source, "balance", `${field}.balance`),
		totalUsed: stringField(source, "totalUsed", `${field}.totalUsed`),
		tokenPass
	};
}
function parseAccount(value) {
	const source = record(value, "account");
	const credits = source.credits === void 0 ? void 0 : parseCredits(source.credits, "account.credits");
	const account = {
		id: stringField(source, "id", "account.id"),
		label: stringField(source, "label", "account.label"),
		configured: booleanField(source, "configured", "account.configured"),
		...credits === void 0 ? {} : { credits }
	};
	const error = optionalString(source, "error", "account.error");
	if (error !== void 0) account.error = error;
	return account;
}
/** Strict result codec shared with the client descriptor. */
const creditsResultSchema = { parse(value) {
	const result = record(record(value, "result").result, "result");
	if (!Array.isArray(result.accounts)) throw new TypeError("vercel/credits result: invalid accounts");
	const accounts = result.accounts.map(parseAccount);
	if (typeof result.fetchedAt !== "number" || !Number.isFinite(result.fetchedAt)) throw new TypeError("vercel/credits result: invalid fetchedAt");
	const report = {
		accounts,
		fetchedAt: result.fetchedAt
	};
	const error = optionalString(result, "error", "error");
	if (error !== void 0) report.error = error;
	return report;
} };
function makeCodec(typeSymbol, schema) {
	return {
		mode: "strict",
		typeSymbol,
		create: () => schema
	};
}
const CREDITS_DESCRIPTOR = {
	id: `${USAGE_REMOTE_PACKAGE}#${CREDITS_ENDPOINT}`,
	service: USAGE_REMOTE_SERVICE,
	namespace: USAGE_REMOTE_NAMESPACE,
	method: "credits",
	invocation: { kind: "direct" },
	parameters: [],
	result: makeCodec(`${USAGE_REMOTE_PACKAGE}#VercelCreditsReport`, creditsResultSchema)
};
function optionalPriceString(source, key, field) {
	const value = source[key];
	if (value === void 0) return void 0;
	if (typeof value !== "string") throw new TypeError(`vercel/prices result: invalid ${field}`);
	return value;
}
function parsePriceTier(value, field) {
	const source = record(value, field);
	const tier = { cost: stringField(source, "cost", `${field}.cost`) };
	if (source.min !== void 0) {
		if (typeof source.min !== "number" || !Number.isFinite(source.min)) throw new TypeError(`vercel/prices result: invalid ${field}.min`);
		tier.min = source.min;
	}
	if (source.max !== void 0) {
		if (typeof source.max !== "number" || !Number.isFinite(source.max)) throw new TypeError(`vercel/prices result: invalid ${field}.max`);
		tier.max = source.max;
	}
	return tier;
}
function parsePriceTiers(source, key, field) {
	const value = source[key];
	if (value === void 0) return void 0;
	if (!Array.isArray(value)) throw new TypeError(`vercel/prices result: invalid ${field}`);
	return value.map((tier, index) => parsePriceTier(tier, `${field}[${index}]`));
}
function parsePriceRow(value, field) {
	const source = record(value, field);
	const row = {
		id: stringField(source, "id", `${field}.id`),
		name: stringField(source, "name", `${field}.name`),
		featured: booleanField(source, "featured", `${field}.featured`)
	};
	const input = optionalPriceString(source, "input", `${field}.input`);
	const output = optionalPriceString(source, "output", `${field}.output`);
	const inputCacheRead = optionalPriceString(source, "inputCacheRead", `${field}.inputCacheRead`);
	const inputCacheWrite = optionalPriceString(source, "inputCacheWrite", `${field}.inputCacheWrite`);
	const fastInput = optionalPriceString(source, "fastInput", `${field}.fastInput`);
	const fastOutput = optionalPriceString(source, "fastOutput", `${field}.fastOutput`);
	if (input !== void 0) row.input = input;
	if (output !== void 0) row.output = output;
	if (inputCacheRead !== void 0) row.inputCacheRead = inputCacheRead;
	if (inputCacheWrite !== void 0) row.inputCacheWrite = inputCacheWrite;
	if (fastInput !== void 0) row.fastInput = fastInput;
	if (fastOutput !== void 0) row.fastOutput = fastOutput;
	const inputTiers = parsePriceTiers(source, "inputTiers", `${field}.inputTiers`);
	const outputTiers = parsePriceTiers(source, "outputTiers", `${field}.outputTiers`);
	if (inputTiers !== void 0) row.inputTiers = inputTiers;
	if (outputTiers !== void 0) row.outputTiers = outputTiers;
	if (source.variesByProvider !== void 0) row.variesByProvider = booleanField(source, "variesByProvider", `${field}.variesByProvider`);
	return row;
}
const PRICES_DESCRIPTOR = {
	id: `${USAGE_REMOTE_PACKAGE}#${PRICES_ENDPOINT}`,
	service: USAGE_REMOTE_SERVICE,
	namespace: USAGE_REMOTE_NAMESPACE,
	method: "prices",
	invocation: { kind: "direct" },
	parameters: [],
	result: makeCodec(`${USAGE_REMOTE_PACKAGE}#VercelPriceReport`, { parse(value) {
		const result = record(record(value, "result").result, "result");
		if (!Array.isArray(result.models)) throw new TypeError("vercel/prices result: invalid models");
		const models = result.models.map((row, index) => parsePriceRow(row, `models[${index}]`));
		if (typeof result.fetchedAt !== "number" || !Number.isFinite(result.fetchedAt)) throw new TypeError("vercel/prices result: invalid fetchedAt");
		return {
			models,
			fetchedAt: result.fetchedAt
		};
	} })
};
var VercelUsageService = class extends TypertRemoteService {
	deps;
	constructor(ctx, deps) {
		super(ctx, USAGE_REMOTE_SERVICE, { namespace: USAGE_REMOTE_NAMESPACE });
		this.deps = deps;
	}
	async credits() {
		return this.deps.credits();
	}
	async prices() {
		return this.deps.prices();
	}
};
/** Register the usage service and its Typert descriptor for the plugin lifetime. */
function applyUsageRemote(ctx, deps) {
	ctx.inject(["typert"], (remoteCtx) => {
		new VercelUsageService(remoteCtx, deps);
		const unregister = remoteCtx.typert.register({
			package: USAGE_REMOTE_PACKAGE,
			face: "host",
			schemas: [],
			model: {
				services: [],
				events: [],
				objects: []
			},
			invocations: [CREDITS_DESCRIPTOR, PRICES_DESCRIPTOR]
		});
		remoteCtx.effect(() => () => {
			unregister();
		}, "dsh-vercel-token-pass: usage remote");
	});
}
// src/model-prices.ts
function toVercelPriceRow(model) {
	const pricing = model.pricing;
	const row = {
		id: model.id,
		name: model.name,
		featured: model.featured
	};
	if (pricing?.input !== void 0) row.input = pricing.input;
	if (pricing?.output !== void 0) row.output = pricing.output;
	if (pricing?.inputCacheRead !== void 0) row.inputCacheRead = pricing.inputCacheRead;
	if (pricing?.inputCacheWrite !== void 0) row.inputCacheWrite = pricing.inputCacheWrite;
	if (pricing?.inputTiers !== void 0) row.inputTiers = pricing.inputTiers;
	if (pricing?.outputTiers !== void 0) row.outputTiers = pricing.outputTiers;
	if (pricing?.fast?.input !== void 0) row.fastInput = pricing.fast.input;
	if (pricing?.fast?.output !== void 0) row.fastOutput = pricing.fast.output;
	if (pricing?.variesByProvider === true) row.variesByProvider = true;
	return row;
}
// src/index.ts
const name = PLUGIN_NAME;
const inject = ["llm"];
function apply(ctx, config = {}) {
	const current = () => resolveConfig(config);
	const initial = current();
	const adapter = new VercelAdapter({
		ctx,
		getConfig: current
	});
	ctx.llm.registerConfigurableProviders([{
		provider: PROVIDER,
		displayName: DISPLAY_NAME,
		settingsNs: PLUGIN_NAME,
		settingsPath: [],
		defaultBaseURL: initial.apiBase,
		baseURLEnv: ["AI_GATEWAY_API_KEY"]
	}]);
	ctx.llm.registerAdapter([PROVIDER], adapter);
	applyUsageRemote(ctx, {
		credits: () => adapter.accountCredits(),
		prices: async () => ({
			models: (await adapter.modelCatalog()).map(toVercelPriceRow),
			fetchedAt: Date.now()
		})
	});
	ctx.inject(["settings"], (settingsCtx) => {
		settingsCtx.effect(() => {
			const dispose = settingsCtx.settings.configure({ auto: false }, ctx.fiber);
			return () => {
				dispose();
			};
		}, "dsh-vercel-token-pass: settings auto-form policy");
	});
	ctx.inject(["commands"], (commandCtx) => {
		applyCommands(commandCtx, {
			ctx,
			config: current,
			adapter
		});
	});
	if (ctx.logger?.info) ctx.logger.info(`llm-vercel: registered provider "${PROVIDER}" at ${initial.apiBase} (Token Pass featured models${initial.featuredModelsOnly ? " only" : " plus all gateway models"})`);
}
export { Config, DEFAULT_API_BASE, DEFAULT_API_KEY_ENV, DISPLAY_NAME, FALLBACK_API_KEY_ENV, FALLBACK_FEATURED_MODELS, FEATURED_MODEL_IDS, PLUGIN_NAME, PROVIDER, TOKEN_PASS_DASHBOARD_URL, VercelAdapter, apply, applyCommands, buildChatRequestBody, fetchVercelCatalog, inject, listVercelModels, lookupVercelModel, messagesToOpenAI, name, normalizeApiBase, parseVercelCatalog, parseVercelPricing, resolveApiKey, resolveConfig, resolveVercelModel, streamOpenAIChunks, toVercelPriceRow, toolsToOpenAI, zdrModeFor };
