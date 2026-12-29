import assert from 'node:assert/strict'

const mod = await import('../lib/index.js')
assert.equal(mod.name, 'llm-vercel')
assert.equal(mod.PROVIDER, 'vercel')
assert.equal(typeof mod.apply, 'function')
assert.deepEqual([...mod.inject], ['llm'])

const configured = []
const adapters = []
const commands = []
const ctx = {
  llm: {
    registerConfigurableProviders(entries) { configured.push(...entries); return { dispose() {} } },
    registerAdapter(providers, adapter) { adapters.push({ providers, adapter }); return { dispose() {} } },
  },
  inject(deps, callback) {
    if (deps.includes('commands')) callback({ commands: { register(definition) { commands.push(definition); return () => {} } } })
  },
  logger: { info() {} },
}
mod.apply(ctx, {})
assert.equal(adapters.length, 1)
assert.deepEqual(adapters[0].providers, ['vercel'])
assert.equal(configured[0].provider, 'vercel')
assert.equal(adapters[0].adapter.providerInfo('vercel').name, 'Vercel AI Gateway')
assert.equal(commands.length, 1)
assert.equal(commands[0].name, 'vercel')

// Client bundle: DSH loads it through the browser module loader. Evaluate the
// real artifact with a minimal loader/React/remote mock and exercise its
// account API against an in-memory settings namespace and credential store.
let clientDefinition
const localStorageValues = new Map()
const styleElements = new Map()
globalThis.document = {
  querySelector(selector) {
    const match = /^style\[data-plugin-css="([^"]+)"\]$/.exec(selector)
    return match ? styleElements.get(match[1]) ?? null : null
  },
  createElement(tagName) {
    return {
      tagName,
      dataset: {},
      textContent: '',
      remove() {
        if (this.dataset.pluginCss) styleElements.delete(this.dataset.pluginCss)
      },
    }
  },
  head: {
    appendChild(element) {
      if (element.dataset.pluginCss) styleElements.set(element.dataset.pluginCss, element)
    },
  },
}
globalThis.window = {
  localStorage: {
    getItem(key) { return localStorageValues.has(key) ? localStorageValues.get(key) : null },
    setItem(key, value) { localStorageValues.set(key, String(value)) },
    removeItem(key) { localStorageValues.delete(key) },
  },
  __ModuleLoader__: {
    load(definition) {
      clientDefinition = definition
    },
  },
}
await import('../lib/client.js')
assert.equal(clientDefinition?.id, 'dsh-vercel-token-pass')
// Minimal hooks runtime so the real settings component renders to a tree and
// its initial load/error-free UI can be asserted without a browser.
function createReactHarness() {
  let hooks = []
  let index = 0
  let pendingEffects = []
  let dirty = false
  const React = {
    createElement(type, props, ...children) {
      return { type, props: { ...(props ?? {}), children: children.length <= 1 ? children[0] : children } }
    },
    useState(initial) {
      const at = index++
      if (!(at in hooks)) hooks[at] = typeof initial === 'function' ? initial() : initial
      const set = (value) => {
        const next = typeof value === 'function' ? value(hooks[at]) : value
        if (!Object.is(next, hooks[at])) {
          hooks[at] = next
          dirty = true
        }
      }
      return [hooks[at], set]
    },
    useRef(initial) {
      const at = index++
      if (!(at in hooks)) hooks[at] = { current: initial }
      return hooks[at]
    },
    useCallback(fn, deps) {
      const at = index++
      const previous = hooks[at]
      if (!previous || !deps || deps.some((dep, offset) => !Object.is(dep, previous.deps?.[offset]))) {
        hooks[at] = { fn, deps }
      }
      return hooks[at].fn
    },
    useEffect(fn, deps) {
      const at = index++
      const previous = hooks[at]
      if (!previous || !deps || deps.some((dep, offset) => !Object.is(dep, previous.deps?.[offset]))) {
        hooks[at] = { deps }
        pendingEffects.push(fn)
      }
    },
  }
  return {
    React,
    async render(Component, props) {
      for (let attempt = 0; attempt < 30; attempt++) {
        dirty = false
        index = 0
        pendingEffects = []
        const tree = Component(props)
        const effects = pendingEffects
        pendingEffects = []
        for (const effect of effects) effect()
        await new Promise((resolve) => setTimeout(resolve, 0))
        if (!dirty) return tree
      }
      throw new Error('settings component did not settle')
    },
  }
}
function textOf(node) {
  if (node === undefined || node === null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  return textOf(node.props?.children)
}
const reactHarness = createReactHarness()
const clientMod = clientDefinition.factory((name) => {
  if (name === 'react') return reactHarness.React
  throw new Error(`unexpected client import: ${name}`)
})
assert.deepEqual(clientMod.inject, ['slots', 'locale', 'remote'])

let namespace = {
  ns: 'llm-vercel',
  value: { apiKeyEnv: 'AI_GATEWAY_API_KEY' },
  base: { apiKeyEnv: 'AI_GATEWAY_API_KEY' },
  user: {},
  revision: 1,
  secrets: [],
}
const stored = new Map()
const mutations = []
function applyOps(ops) {
  for (const op of ops) {
    mutations.push(op)
    if (op.op === 'set' && op.path.length === 1) {
      namespace.user = { ...namespace.user, [op.path[0]]: structuredClone(op.value) }
    } else if (op.op === 'unset' && op.path.length === 1) {
      const { [op.path[0]]: _removed, ...rest } = namespace.user
      namespace.user = rest
    } else if (op.path[0] === 'accounts') {
      const accounts = [...(namespace.user.accounts ?? namespace.value.accounts ?? [])]
      if (op.op === 'set' && op.path.length === 2) accounts[Number(op.path[1])] = structuredClone(op.value)
      else if (op.op === 'set' && op.path.length === 3 && op.path[2] === 'label') accounts[Number(op.path[1])] = { ...accounts[Number(op.path[1])], label: op.value }
      else if (op.op === 'unset') accounts.splice(Number(op.path[1]), 1)
      namespace.user = { ...namespace.user, accounts }
    }
  }
  namespace.value = { ...namespace.base, ...namespace.user }
  namespace.revision += 1
}
const settingsRemote = {
  async describe() {
    return { ok: true, value: { writable: true, namespaces: [structuredClone(namespace)] } }
  },
  async mutate(ns, ops, revision) {
    assert.equal(ns, 'llm-vercel')
    assert.equal(revision, namespace.revision)
    applyOps(ops)
    return { ok: true, value: structuredClone(namespace) }
  },
}
const credentialsRemote = {
  async describe(refs) {
    return {
      ok: true,
      value: Object.fromEntries(refs.map((ref) => [ref, { configured: stored.has(ref), writable: true, ...(stored.has(ref) ? { source: 'file' } : {}) }])),
    }
  },
  async set(ref, value) {
    stored.set(ref, value)
    return { ok: true }
  },
  async unset(ref) {
    stored.delete(ref)
    return { ok: true }
  },
}
const creditsValue = {
  accounts: [{
    id: 'default',
    label: 'Default',
    configured: true,
    credits: {
      balance: '95.50',
      totalUsed: '4.50',
      tokenPass: {
        remaining: '12.34',
        resetsAt: '2027-01-01T00:00:00.000Z',
        window: {
          limit: '4.00',
          used: '1.25',
          startedAt: '2026-12-29T12:00:00.000Z',
          resetsAt: '2026-12-29T17:00:00.000Z',
        },
      },
    },
  }],
  fetchedAt: 1798530000000,
}
const vercelRemote = {
  async credits() {
    return { ok: true, value: structuredClone(creditsValue) }
  },
  async prices() {
    return {
      ok: true,
      value: {
        models: [{
          id: 'deepseek/deepseek-v4.1-flash',
          name: 'DeepSeek V4.1 Flash',
          featured: true,
          input: '0.0000003',
          output: '0.0000012',
          inputCacheRead: '0.000000007',
          variesByProvider: true,
        }],
        fetchedAt: 1798530000000,
      },
    }
  },
}
const slots = []
const locales = []
const clientCtx = {
  effect(fn) { fn(); return () => {} },
  locale: {
    register(ns, dictionaries) { locales.push({ ns, dictionaries }); return () => {} },
    bind(ns) { return (key) => `${ns}:${key}` },
  },
  inject(deps, callback) {
    if (deps.includes('remote.settings') && deps.includes('remote.credentials')) {
      callback({
        remote: {
          settings: settingsRemote,
          credentials: credentialsRemote,
          async $mount() { return () => {} },
        },
        effect(fn) { fn(); return () => {} },
        inject(innerDeps, innerCallback) {
          if (innerDeps.includes('remote.vercel')) {
            innerCallback({
              remote: { vercel: vercelRemote },
              effect(fn) { fn(); return () => {} },
            })
          }
        },
      })
    }
  },
  slots: {
    inject(_name, callback) { callback(); return () => {} },
    register(options, component) { slots.push({ options, component }); return () => {} },
  },
}
clientMod.apply(clientCtx)
const pluginStyle = styleElements.get('dsh-vercel-token-pass/styles')
assert.ok(pluginStyle, 'plugin stylesheet is injected globally at apply time')
assert.match(pluginStyle.textContent, /\.vp-group\{/)
assert.match(pluginStyle.textContent, /\.vp-group\+\.vp-group\{/)
assert.match(pluginStyle.textContent, /\.vp-foot\{/)
assert.equal(locales[0]?.ns, 'settings.vercel')
assert.ok(locales[0]?.dictionaries.en && locales[0]?.dictionaries.zh)
const section = slots.find((slot) => slot.options.name === 'settings.section')
assert.equal(section?.options.id, 'vercel')
const clientApi = section.options.inject().api
const initial = await clientApi.load()
assert.deepEqual(initial.accounts.map((account) => [account.id, account.configured]), [['default', false]])
await clientApi.saveKey('AI_GATEWAY_API_KEY', 'key-one')
assert.equal(stored.get('AI_GATEWAY_API_KEY'), 'key-one')
await clientApi.addAccount('Team B', 'key-two')
const added = await clientApi.load()
assert.deepEqual(added.accounts.map((account) => account.id), ['default', 'AI_GATEWAY_API_KEY_2'])
assert.equal(stored.get('AI_GATEWAY_API_KEY_2'), 'key-two')
await clientApi.renameAccount(0, 'Team B renamed')
await clientApi.setActiveAccount('AI_GATEWAY_API_KEY_2')
await clientApi.removeAccount(0, 'AI_GATEWAY_API_KEY_2', 'Team B renamed')
const final = await clientApi.load()
assert.deepEqual(final.accounts.map((account) => account.id), ['default'])
assert.equal(stored.has('AI_GATEWAY_API_KEY_2'), false)
assert.ok(mutations.some((op) => op.path[0] === 'accounts'))
const tree = await reactHarness.render(section.component, {
  api: clientApi,
  t: (key) => `settings.vercel:${key}`,
})
const rendered = textOf(tree)
assert.match(rendered, /settings\.vercel:title/)
assert.match(rendered, /settings\.vercel:defaultAccount/)
assert.match(rendered, /settings\.vercel:addTitle/)
assert.match(rendered, /settings\.vercel:activeTitle/)
assert.match(rendered, /settings\.vercel:modelDisplay/)
assert.match(rendered, /settings\.vercel:contextTitle/)
assert.match(rendered, /settings\.vercel:advancedTitle/)
assert.match(rendered, /settings\.vercel:accountsTitle/)
assert.match(rendered, /settings\.vercel:inDisplayRange/)
assert.match(rendered, /settings\.vercel:pricesTitle/)
assert.match(rendered, /\$0\.30/)
assert.match(rendered, /settings\.vercel:customDisplayRange/)
assert.match(rendered, /settings\.vercel:customDisplayNames/)
assert.match(rendered, /settings\.vercel:contextOverridesTitle/)
assert.match(rendered, /settings\.vercel:zdrOverridesTitle/)
assert.match(rendered, /settings\.vercel:usageAllowanceHint/)
assert.doesNotMatch(rendered, /__DSH_PLUGIN_VERSION__/)
assert.match(JSON.stringify(tree), /"vp-window"/)
assert.match(JSON.stringify(tree), /"role":"progressbar"/)
assert.match(rendered, /\$12\.34/)
assert.match(rendered, /\$1\.25 \/ \$4\.00/)
assert.doesNotMatch(rendered, /settings\.vercel:errorFallback/)

// The last successful snapshot is cached, so a blocked remote describe cannot
// hold the page behind a loading paragraph: the settings render immediately
// and refresh in the background.
const cachedSnapshot = JSON.parse(localStorageValues.get('dsh-vercel-token-pass/cache-v1') ?? '{}')
assert.ok(cachedSnapshot.state?.accounts?.length > 0)
assert.ok(cachedSnapshot.credits?.report)
assert.ok(cachedSnapshot.prices?.report)
const cachedHarness = createReactHarness()
const blockedApi = {
  load: () => new Promise(() => {}),
  fetchCredits: () => new Promise(() => {}),
  fetchPrices: () => new Promise(() => {}),
  saveFields: async () => {},
}
const cachedTree = await cachedHarness.render(section.component, {
  api: blockedApi,
  t: (key) => `settings.vercel:${key}`,
})
const cachedText = textOf(cachedTree)
assert.match(cachedText, /settings\.vercel:accountsTitle/)
assert.match(cachedText, /settings\.vercel:customDisplayNames/)
assert.doesNotMatch(cachedText, /settings\.vercel:loading/)

// The sidebar usage card is a separate slot entry: it mirrors the CommandCode
// footer card and opens the Vercel settings section on click.
const sidebarEntry = slots.find((slot) => slot.options.name === 'sidebar.footer.action')
assert.equal(sidebarEntry?.options.id, 'vercel-token-pass')
assert.equal(sidebarEntry?.options.order, 2)
assert.equal(sidebarEntry?.options.locale, 'settings.vercel')
assert.equal(typeof sidebarEntry?.options.inject, 'function')
const sidebarHarness = createReactHarness()
let openedSettings = 0
const sidebarTree = await sidebarHarness.render(sidebarEntry.component, {
  ...sidebarEntry.options.inject(),
  t: (key) => `settings.vercel:${key}`,
  wide: true,
  openSettings: () => { openedSettings += 1 },
})
const sidebarText = textOf(sidebarTree)
assert.match(sidebarText, /settings\.vercel:nav/)
assert.match(sidebarText, /settings\.vercel:tokenPassTag/)
assert.match(sidebarText, /\$12\.34/)
assert.match(sidebarText, /\$95\.50/)
assert.match(sidebarText, /31%/)
assert.equal(typeof sidebarTree?.props?.onClick, 'function')
sidebarTree.props.onClick()
assert.equal(openedSettings, 1)
console.log('build ok: lib/index.js loads the vercel provider, /vercel command and configurable client settings')
