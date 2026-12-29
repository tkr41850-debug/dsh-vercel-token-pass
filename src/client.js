window.__ModuleLoader__.load({
  id: "dsh-vercel-token-pass",
  factory(require) {
    const React = require("react");
    const h = React.createElement;
    const { useCallback, useEffect, useRef, useState } = React;

    const SETTINGS_NS = "llm-vercel";
    const DEFAULT_REF = "AI_GATEWAY_API_KEY";
    const REF_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
    const PLUGIN_VERSION = "__DSH_PLUGIN_VERSION__";
    const EN = {
      nav: "Vercel AI Gateway",
      title: "Vercel AI Gateway",
      intro: "Configure Vercel AI Gateway / Token Pass API keys. Keys are stored in the local DSH credential store and are never shown again.",
      noSignIn: "Browser sign-in is not supported. Create an API key in the Vercel dashboard and paste it here.",
      loading: "Loading provider settings…",
      refresh: "Refresh",
      accountsTitle: "Accounts",
      defaultAccount: "Default account",
      account: "Account",
      configured: "Configured",
      missing: "Missing",
      sourceFile: "stored key",
      sourceEnv: "from environment",
      keyLabel: "API key",
      keyPlaceholder: "Paste an AI Gateway API key",
      saveKey: "Save key",
      clearKey: "Clear key",
      remove: "Remove",
      addTitle: "Add account",
      addHint: "Add another Vercel AI Gateway key for rotation. It is tried after the default account unless you pin it as active.",
      label: "Label",
      labelPlaceholder: "e.g. Team B",
      add: "Add",
      activeTitle: "Preferred account",
      activeHint: "Requests try this account first and fall back while it is cooling down. Automatic rotates in account order.",
      automatic: "Automatic rotation",
      saveLabel: "Save label",
      clearConfirm: "Remove the stored API key for ",
      removeConfirm: "Remove this account and its stored API key?",
      noAccounts: "No additional accounts yet.",
      readonly: "The settings document is read-only in this profile.",
      literalNote: "This account uses a key embedded directly in the profile configuration; edit cordis.patch.yml to change it.",
      accountSecretNote: "This profile embeds literal account keys; account changes here are disabled to avoid deleting them.",
      keySaved: "API key saved.",
      keyCleared: "API key cleared.",
      accountAdded: "Account added.",
      accountRemoved: "Account removed.",
      activeSaved: "Preferred account updated.",
      labelSaved: "Label saved.",
      errorFallback: "The Vercel AI Gateway settings request failed.",
      saveFailed: "Save failed.",
      usageLoading: "Loading account usage…",
      usageNoKey: "No API key is configured; usage is not queried.",
      usageUnavailable: "Usage unavailable: ",
      tokenPassRemaining: "Monthly allowance left",
      tokenPassInactive: "No active Token Pass",
      windowTitle: "5-hour window",
      windowStarted: "Started ",
      gatewayBalance: "AI Gateway credits",
      gatewayTotalUsed: "Total used",
      resets: "Resets ",
      modelDisplay: "Model display",
      featuredOnly: "Hide out-of-plan models",
      hideOutOfPlanHint: "Only Token Pass featured models are eligible; turn off to include gateway models (non-featured models need a standard AI Gateway key).",
      customDisplayRange: "Custom display range",
      customDisplayRangeHint: "Select the models shown in the model picker.",
      showAll: "Show all",
      modelPickerPlaceholder: "Select models",
      modelSelectedPrefix: "",
      modelSelectedSuffix: " selected",
      modelSearchPlaceholder: "Search models…",
      modelSearchEmpty: "No models match this search.",
      clearSearch: "Clear",
      modelSelectAll: "Select all",
      modelDeselectAll: "Deselect all",
      modelInvert: "Invert selection",
      gatewayTag: "AI Gateway",
      tokenPassTag: "Token Pass",
      allowanceTagHint: "Token Pass $5/mo includes up to this list-price usage for this model; Token Pass Plus doubles it.",
      modelStale: "not in catalog",
      modelPickerUnavailable: "Model catalog unavailable; existing selections are kept.",
      customDisplayNames: "Custom display names",
      itemOne: "item",
      itemMany: "items",
      modelNamesEmpty: "No custom names yet · the list uses catalog names",
      addName: "Add",
      nameModel: "Model",
      nameValue: "Display name",
      removeName: "Remove display name",
      contextOverridesTitle: "Per-model context windows",
      contextOverridesEmpty: "No per-model context overrides yet.",
      contextOverrideAdd: "Add",
      contextOverrideModel: "Model",
      contextOverrideValue: "Context window",
      contextOverrideRemove: "Remove context override",
      zdrOverridesTitle: "ZDR exceptions",
      zdrOverridesHint: "Models selected here are exempt from the per-request ZDR requirement.",
      zdrPickerPlaceholder: "Select exceptions",
      reset: "Reset",
      discard: "Discard",
      save: "Save",
      saving: "Saving…",
      unsavedChanges: "Unsaved changes",
      settingsSaved: "Settings saved.",
      accountSettings: "Account settings",
      tokens: "tokens",
      defaultAccountTag: "Default",
      cancel: "Cancel",
      usageAllowanceHint: "Token Pass is $5/month and includes a monthly allowance covering up to $100 in list-price usage (varies by model; Token Pass Plus $20/month covers up to $200).",
      cardLoading: "Checking usage…",
      cardUnavailable: "Usage unavailable",
      cardNotConfigured: "Not configured",
      cardActive: "Active",
      cardNoTokenPass: "No Token Pass",
      cardRemaining: "Remaining",
      cardFiveHour: "5-hour",
      cardOpen: "Open Vercel AI Gateway settings",
      visibleModels: "Visible models",
      visibleModelsPlaceholder: "One model id per line; leave empty to use the featured filter",
      modelNames: "Model display names",
      modelNamesPlaceholder: "model-id=Display name",
      contextTitle: "Context",
      contextWindow: "Global context window",
      contextWindowOverrides: "Per-model context windows",
      maxOutputTokens: "Max output tokens",
      advancedTitle: "Advanced",
      apiBase: "API base URL",
      providerOrder: "Provider order",
      providerOnly: "Provider allowlist",
      providerPlaceholder: "Comma-separated provider slugs",
      providerSort: "Provider sort",
      providerSortDefault: "Gateway default",
      sortCost: "Lowest cost",
      sortTtft: "Fastest first token",
      sortTps: "Highest throughput",
      sessionAffinity: "Sticky session affinity",
      caching: "Caching",
      cachingDefault: "Off / gateway default",
      cachingAuto: "Auto",
      reportingUser: "Reporting user",
      reportingTags: "Reporting tags",
      zdr: "Require zero data retention",
      disallowPromptTraining: "Disallow prompt training",
      zdrOverrides: "ZDR exceptions (model=false)",
      requestTimeoutMs: "Request timeout (ms)",
      streamIdleTimeoutMs: "Stream idle timeout (ms)",
      modelsCachePath: "Model cache path",
      saveSection: "Save",
      modelSaved: "Model display saved.",
      contextSaved: "Context settings saved.",
      advancedSaved: "Advanced settings saved.",
      invalidNumber: "Enter a positive whole number.",
      invalidMap: "Use one model=value pair per line.",
      usageNote: "Credits and Token Pass figures are read from Vercel's /v1/credits using each account's key.",
      accountOne: "account",
      accountMany: "accounts",
      inDisplayRange: "in display range",
      featuredOnlySummary: "featured Token Pass models",
      allModelsSummary: "all models",
      customized: "customized",
      pricesTitle: "Live list prices (USD per 1M tokens)",
      pricesLoading: "Loading model prices…",
      pricesUnavailable: "Model prices are unavailable.",
      pricesNote: "From Vercel /v1/models. Gateway list prices can vary by provider, region, fast tier or context window; actual Token Pass and credit charges may differ.",
      priceInput: "in",
      priceOutput: "out",
      priceCacheRead: "cache read",
      priceVaries: "varies by provider",
      priceTiered: "tiered",
    };
    const ZH = {
      nav: "Vercel AI Gateway",
      title: "Vercel AI Gateway",
      intro: "配置 Vercel AI Gateway / Token Pass API 密钥。密钥保存在本机 DSH 凭据存储中，保存后不会再次显示。",
      noSignIn: "不支持浏览器登录。请在 Vercel 控制台创建 API 密钥并粘贴到此处。",
      loading: "正在加载提供商设置…",
      refresh: "刷新",
      accountsTitle: "账户",
      defaultAccount: "默认账户",
      account: "账户",
      configured: "已配置",
      missing: "未配置",
      sourceFile: "已存储密钥",
      sourceEnv: "来自环境变量",
      keyLabel: "API 密钥",
      keyPlaceholder: "粘贴 AI Gateway API 密钥",
      saveKey: "保存密钥",
      clearKey: "清除密钥",
      remove: "移除",
      addTitle: "添加账户",
      addHint: "添加另一个 Vercel AI Gateway 密钥用于轮换。除非设为优先账户，否则它会在默认账户之后尝试。",
      label: "标签",
      labelPlaceholder: "例如 Team B",
      add: "添加",
      activeTitle: "优先账户",
      activeHint: "请求会先尝试该账户，在其冷却期间回退。自动模式按账户顺序轮换。",
      automatic: "自动轮换",
      saveLabel: "保存标签",
      clearConfirm: "清除以下引用保存的 API 密钥：",
      removeConfirm: "移除此账户及其保存的 API 密钥？",
      noAccounts: "尚无其他账户。",
      readonly: "当前配置档案中的设置文档只读。",
      literalNote: "此账户使用直接写在配置档案中的密钥；请编辑 cordis.patch.yml 修改。",
      accountSecretNote: "此配置档案内嵌了字面量账户密钥；为避免删除这些密钥，此处已禁用账户修改。",
      keySaved: "API 密钥已保存。",
      keyCleared: "API 密钥已清除。",
      accountAdded: "账户已添加。",
      accountRemoved: "账户已移除。",
      activeSaved: "优先账户已更新。",
      labelSaved: "标签已保存。",
      errorFallback: "Vercel AI Gateway 设置请求失败。",
      saveFailed: "保存失败。",
      usageLoading: "正在加载账户用量…",
      usageNoKey: "尚未配置 API 密钥，不会查询用量。",
      usageUnavailable: "用量不可用：",
      tokenPassRemaining: "月度额度剩余",
      tokenPassInactive: "未启用 Token Pass",
      windowTitle: "5 小时窗口",
      windowStarted: "开始 ",
      gatewayBalance: "AI Gateway 余额",
      gatewayTotalUsed: "累计已用",
      resets: "重置时间 ",
      modelDisplay: "模型显示",
      featuredOnly: "隐藏计划外模型",
      hideOutOfPlanHint: "仅 Token Pass 精选模型在范围内；关闭后包含全部网关模型（非精选模型需要标准 AI Gateway 密钥）。",
      customDisplayRange: "自定义显示范围",
      customDisplayRangeHint: "选择要在模型选择器中显示的模型。",
      showAll: "显示全部",
      modelPickerPlaceholder: "选择模型",
      modelSelectedPrefix: "已选 ",
      modelSelectedSuffix: " 项",
      modelSearchPlaceholder: "搜索模型…",
      modelSearchEmpty: "没有匹配的模型。",
      clearSearch: "清除",
      modelSelectAll: "全选",
      modelDeselectAll: "取消全选",
      modelInvert: "反选",
      gatewayTag: "AI Gateway",
      tokenPassTag: "Token Pass",
      allowanceTagHint: "Token Pass 每月 $5，包含此模型最高约该金额的目录价用量；Token Pass Plus 翻倍。",
      modelStale: "不在目录中",
      modelPickerUnavailable: "模型目录不可用；已保留现有选择。",
      customDisplayNames: "自定义显示名称",
      itemOne: "项",
      itemMany: "项",
      modelNamesEmpty: "尚无自定义名称 · 列表使用目录名称",
      addName: "添加",
      nameModel: "模型",
      nameValue: "显示名称",
      removeName: "移除显示名称",
      contextOverridesTitle: "每模型上下文窗口",
      contextOverridesEmpty: "尚无每模型上下文覆盖。",
      contextOverrideAdd: "添加",
      contextOverrideModel: "模型",
      contextOverrideValue: "上下文窗口",
      contextOverrideRemove: "移除上下文覆盖",
      zdrOverridesTitle: "ZDR 例外",
      zdrOverridesHint: "勾选的模型将豁免单次请求的 ZDR 要求。",
      zdrPickerPlaceholder: "选择例外",
      reset: "重置",
      discard: "放弃",
      save: "保存",
      saving: "正在保存…",
      unsavedChanges: "有未保存的更改",
      settingsSaved: "设置已保存。",
      accountSettings: "账户设置",
      tokens: "tokens",
      defaultAccountTag: "默认",
      cancel: "取消",
      usageAllowanceHint: "Token Pass 每月 $5，包含每月额度，最高可覆盖 $100 的目录价用量（因模型而异；Token Pass Plus 每月 $20，最高 $200）。",
      cardLoading: "正在检查用量…",
      cardUnavailable: "用量不可用",
      cardNotConfigured: "未配置",
      cardActive: "活跃",
      cardNoTokenPass: "无 Token Pass",
      cardRemaining: "剩余",
      cardFiveHour: "5 小时",
      cardOpen: "打开 Vercel AI Gateway 设置",
      visibleModels: "可见模型",
      visibleModelsPlaceholder: "每行一个模型 ID；留空则使用精选模型过滤",
      modelNames: "模型显示名称",
      modelNamesPlaceholder: "模型ID=显示名称",
      contextTitle: "上下文",
      contextWindow: "全局上下文窗口",
      contextWindowOverrides: "按模型覆盖上下文窗口",
      maxOutputTokens: "最大输出 token",
      advancedTitle: "高级",
      apiBase: "API 基础地址",
      providerOrder: "提供商顺序",
      providerOnly: "提供商白名单",
      providerPlaceholder: "以逗号分隔的提供商 slug",
      providerSort: "提供商排序",
      providerSortDefault: "网关默认",
      sortCost: "成本最低",
      sortTtft: "首 token 最快",
      sortTps: "吞吐最高",
      sessionAffinity: "会话粘性（会话亲和）",
      caching: "缓存",
      cachingDefault: "关闭 / 网关默认",
      cachingAuto: "自动",
      reportingUser: "报表用户",
      reportingTags: "报表标签",
      zdr: "要求零数据保留",
      disallowPromptTraining: "禁止提示词训练",
      zdrOverrides: "ZDR 例外（模型=false）",
      requestTimeoutMs: "请求超时（毫秒）",
      streamIdleTimeoutMs: "流空闲超时（毫秒）",
      modelsCachePath: "模型缓存路径",
      saveSection: "保存",
      modelSaved: "模型显示已保存。",
      contextSaved: "上下文设置已保存。",
      advancedSaved: "高级设置已保存。",
      invalidNumber: "请输入正整数。",
      invalidMap: "每行使用一个 模型=值 对。",
      usageNote: "额度与 Token Pass 数据通过各账户密钥从 Vercel /v1/credits 读取。",
      accountOne: "个账户",
      accountMany: "个账户",
      inDisplayRange: "个在显示范围内",
      featuredOnlySummary: "Token Pass 精选模型",
      allModelsSummary: "全部模型",
      customized: "项已自定义",
      pricesTitle: "实时目录价格（美元 / 百万 token）",
      pricesLoading: "正在加载模型价格…",
      pricesUnavailable: "暂时无法获取模型价格。",
      pricesNote: "来自 Vercel /v1/models。网关目录价格可能因提供商、区域、快速档位或上下文窗口而异；实际 Token Pass 与额度扣费可能不同。",
      priceInput: "输入",
      priceOutput: "输出",
      priceCacheRead: "缓存读取",
      priceVaries: "因提供商而异",
      priceTiered: "阶梯计价",
    };

    const CSS = `
.vp-settings{max-width:720px;margin-bottom:-24px;display:flex;flex-direction:column;gap:14px;color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}
.vp-header{display:flex;flex-direction:column;gap:6px;padding-top:2px}
.vp-titleRow{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.vp-title{margin:0;font-size:16px;font-weight:500;line-height:24px;letter-spacing:-.01em;color:var(--dsw-alias-label-primary)}
.vp-versionTag{padding:1px 8px;border-radius:999px;border:.5px solid var(--dsw-alias-border-l4);color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:16px;font-variant-numeric:tabular-nums}
.vp-intro,.vp-hint,.vp-note{margin:0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px}
.vp-hint{margin-top:6px}
.vp-message{margin:0;padding:8px 10px;border-radius:10px;border:.5px solid var(--dsw-alias-border-l4);font-size:12px;line-height:18px}
.vp-error{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}
.vp-notice{border-color:var(--dsw-alias-state-success-primary,#2f9e44);color:var(--dsw-alias-state-success-primary,#2f9e44)}
.vp-groups{display:flex;flex-direction:column}
.vp-group{display:flex;flex-direction:column;gap:8px}
.vp-group+.vp-group{border-top:.5px solid var(--dsw-alias-border-l2);padding-top:14px}
.vp-groupHead{display:flex;align-items:center;gap:8px;min-height:28px}
.vp-groupHeading{flex:1;min-width:0;margin:0;font:inherit;display:flex}
.vp-disclosure{box-sizing:border-box;flex:1;align-items:center;gap:8px;min-width:0;min-height:28px;padding:0;border:0;border-radius:var(--dsw-radius-sm,8px);background:0 0;color:inherit;font:inherit;text-align:left;cursor:pointer;display:flex}
.vp-disclosure:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
.vp-groupTitle{flex:none;margin:0;color:var(--dsw-alias-label-primary);font-size:14px;font-weight:500;line-height:22px;white-space:nowrap}
.vp-groupSummary{min-width:0;overflow:hidden;text-overflow:ellipsis;color:var(--dsw-alias-label-tertiary);font-size:12px;font-weight:400;line-height:18px;font-variant-numeric:tabular-nums;white-space:nowrap}
.vp-foldChevron{flex:none;color:var(--dsw-alias-label-tertiary);transition:transform .16s ease,color .15s ease}
.vp-foldChevronClosed{transform:rotate(-90deg)}
.vp-disclosure:hover .vp-foldChevron{color:var(--dsw-alias-label-primary)}
.vp-groupBody{display:flex;flex-direction:column;padding-left:22px}
.vp-groupBody[hidden]{display:none}
.vp-accountGroupBody{padding-left:0;gap:8px}
.vp-rows{display:flex;flex-direction:column}
.vp-settingRow{display:flex;flex-wrap:nowrap;align-items:center;gap:24px;padding:12px 0}
.vp-settingText{flex:1 1 auto;display:flex;flex-direction:column;gap:2px;min-width:0}
.vp-rowTitleLine{display:flex;align-items:center;gap:4px;min-width:0}
.vp-rowTitle{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);font-size:13px;font-weight:500;line-height:20px}
.vp-rowDesc{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px}
.vp-rowError{margin:0;color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:18px}
.vp-rowControl{flex:none;display:inline-flex;align-items:center;justify-content:flex-end;gap:8px;margin-left:auto;min-width:0}
.vp-rowControlGroup{display:flex;align-items:center;justify-content:flex-end;gap:8px;min-width:0}
.vp-resetLink{padding:0;border:0;background:0 0;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:18px;cursor:pointer}
.vp-resetLink:hover:not(:disabled){color:var(--dsw-alias-label-primary)}
.vp-resetLink:disabled{opacity:.4;cursor:default}
.vp-fieldInput{box-sizing:border-box;width:100%;height:30px;min-width:0;padding:0 8px;border:.5px solid var(--dsw-alias-border-l4);border-radius:10px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px}
.vp-fieldInput::placeholder{color:var(--dsw-alias-label-dimmed,var(--dsw-alias-label-tertiary))}
.vp-fieldInput:focus-visible{border-color:var(--dsw-alias-state-business-primary);outline:none}
.vp-fieldInput:disabled{opacity:.5;cursor:default}
.vp-fieldRowInput{width:150px;height:32px;padding:0 10px}
.vp-fieldWideInput{width:220px;height:32px;padding:0 10px}
.vp-fieldInputNum{text-align:right;font-variant-numeric:tabular-nums}
.vp-selectWide{width:220px}
.vp-switch{box-sizing:border-box;appearance:none;-webkit-appearance:none;flex:none;position:relative;width:36px;height:20px;margin:0;border-radius:999px;border:0;background:var(--dsw-alias-border-l3);cursor:pointer;transition:background-color .16s ease}
.vp-switch::after{content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-label-primary-foreground,#fff);box-shadow:0 1px 2px rgba(0,0,0,.2);transition:transform .16s ease}
.vp-switch:checked{background:var(--dsw-alias-brand-primary,var(--dsw-alias-state-business-primary,#3b82f6))}
.vp-switch:checked::after{transform:translateX(16px)}
.vp-switch:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
.vp-switch:disabled{opacity:.45;cursor:default}
.vp-linkButton{padding:0;border:0;background:0 0;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:18px;cursor:pointer}
.vp-linkButton:hover:not(:disabled){color:var(--dsw-alias-label-primary)}
.vp-linkButton:disabled{opacity:.4;cursor:default}
.vp-ghostButton{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 8px;border:0;border-radius:8px;background:0 0;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer}
.vp-ghostButton:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-primary)}
.vp-ghostButton:disabled{opacity:.4;cursor:default}
.vp-modelPicker{position:relative;display:inline-flex;width:196px}
.vp-selector{box-sizing:border-box;width:100%;justify-content:space-between;align-items:center;gap:8px;height:32px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l4);border-radius:12px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer;display:inline-flex}
.vp-selector:hover:not(:disabled){border-color:var(--dsw-alias-label-tertiary)}
.vp-selector:disabled{cursor:default;opacity:.4}
.vp-selector:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
.vp-selectorText{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-variant-numeric:tabular-nums}
.vp-selectorChevron{flex:none;color:var(--dsw-alias-label-tertiary)}
.vp-menu{position:absolute;top:calc(100% + 6px);right:0;z-index:30;width:380px;max-width:min(420px,86vw);display:flex;flex-direction:column;border:.5px solid var(--dsw-alias-border-l4);border-radius:12px;background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-layer-1));box-shadow:0 10px 30px rgba(0,0,0,.28);overflow:hidden}
.vp-menuSearch{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:.5px solid var(--dsw-alias-border-l2)}
.vp-menuSearchInput{box-sizing:border-box;flex:1;min-width:0;height:28px;padding:0 8px;border:.5px solid var(--dsw-alias-border-l4);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px}
.vp-menuSearchInput:focus-visible{border-color:var(--dsw-alias-state-business-primary);outline:none}
.vp-menuClear{padding:0;border:0;background:0 0;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:12px;cursor:pointer}
.vp-menuList{display:flex;flex-direction:column;max-height:360px;overflow-y:auto;padding:4px}
.vp-menuEmpty{margin:0;padding:10px 8px;color:var(--dsw-alias-label-tertiary);font-size:12px}
.vp-menuRow{display:flex;align-items:center;gap:8px;width:100%;min-height:32px;padding:4px 8px;border:0;border-radius:8px;background:0 0;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;text-align:left;cursor:pointer}
.vp-menuRow:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-1))}
.vp-check{box-sizing:border-box;appearance:none;-webkit-appearance:none;flex:none;width:15px;height:15px;margin:0;border:1px solid var(--dsw-alias-border-l3);border-radius:4px;background:0 0;position:relative}
.vp-check:checked{background:var(--dsw-alias-brand-primary,var(--dsw-alias-state-business-primary,#3b82f6));border-color:var(--dsw-alias-brand-primary,var(--dsw-alias-state-business-primary,#3b82f6))}
.vp-check:checked::after{content:'';position:absolute;top:2px;left:4.5px;width:3px;height:7px;border:solid var(--dsw-alias-label-primary-foreground,#fff);border-width:0 1.5px 1.5px 0;transform:rotate(45deg)}
.vp-menuName{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vp-menuCheck{flex:none;color:var(--dsw-alias-state-business-primary)}
.vp-menuFooter{display:flex;flex-direction:column;gap:2px;padding:6px;border-top:.5px solid var(--dsw-alias-border-l2)}
.vp-menuAction{display:flex;align-items:center;width:100%;min-height:30px;padding:4px 8px;border:0;border-radius:8px;background:0 0;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;font-weight:500;text-align:left;cursor:pointer}
.vp-menuAction:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary)}
.vp-tag{flex:none;padding:1px 7px;border-radius:999px;border:.5px solid var(--dsw-alias-border-l4);color:var(--dsw-alias-label-secondary);font-size:11px;line-height:16px;font-variant-numeric:tabular-nums;white-space:nowrap}
.vp-tagMuted{color:var(--dsw-alias-label-tertiary)}
.vp-tagOk{color:var(--dsw-alias-state-success-primary,#2f9e44);border-color:var(--dsw-alias-state-success-primary,#2f9e44)}
.vp-listBlock{display:flex;flex-direction:column;gap:6px;padding:8px 0 4px}
.vp-listHead{display:flex;align-items:center;gap:8px;min-height:28px}
.vp-listTitle{flex:none;color:var(--dsw-alias-label-primary);font-size:13px;font-weight:500;line-height:20px}
.vp-listCount{flex:none;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:16px;font-variant-numeric:tabular-nums}
.vp-listAdd{flex:none;margin-left:auto}
.vp-listHint{margin:0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px}
.vp-listCols{display:grid;grid-template-columns:minmax(0,1fr) 180px 28px;gap:6px;padding:0 4px;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:16px}
.vp-listColName{padding-left:6px}
.vp-listColValue{padding-right:8px;text-align:right}
.vp-listRows{display:flex;flex-direction:column;gap:6px}
.vp-modelEntry{display:grid;grid-template-columns:minmax(0,1fr) 180px 28px;align-items:center;gap:6px;padding:4px;border:.5px solid var(--dsw-alias-border-l4);border-radius:14px}
.vp-modelSelect{appearance:none;-webkit-appearance:none;background:var(--dsw-alias-bg-module-platform,var(--dsw-alias-bg-layer-2));font-family:var(--ds-font-family-code,ui-monospace,monospace);font-size:12px;text-overflow:ellipsis;cursor:pointer}
.vp-iconButton{box-sizing:border-box;flex:none;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:8px;background:0 0;color:var(--dsw-alias-label-tertiary);cursor:pointer}
.vp-iconButton:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-primary)}
.vp-iconButtonDanger:hover:not(:disabled){color:var(--dsw-alias-state-error-primary)}
.vp-iconButton:disabled{opacity:.4;cursor:default}
.vp-priceDetails{padding:8px 0 2px;border-top:.5px solid var(--dsw-alias-border-l2)}
.vp-priceDetails>summary{cursor:pointer;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}
.vp-priceDetails>summary:hover{color:var(--dsw-alias-label-primary)}
.vp-priceBlock{display:flex;flex-direction:column;gap:6px;margin-top:8px}
.vp-priceRows{display:flex;flex-direction:column;gap:4px}
.vp-priceRow{display:grid;grid-template-columns:minmax(140px,1fr) minmax(120px,1.2fr);gap:2px 12px;align-items:center}
.vp-priceName{color:var(--dsw-alias-label-primary);font-size:12px;font-weight:500}
.vp-priceId{color:var(--dsw-alias-label-tertiary);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vp-priceValue{grid-column:1/-1;color:var(--dsw-alias-label-secondary);font-size:11px;font-variant-numeric:tabular-nums}
.vp-accountList{display:flex;flex-direction:column;gap:8px}
.vp-accountItem{display:flex;flex-direction:column;gap:10px;padding:12px;border:.5px solid var(--dsw-alias-settings-card-stroke,var(--dsw-alias-border-l4));border-radius:20px;background:var(--dsw-alias-settings-card-fill,var(--dsw-alias-bg-layer-2))}
.vp-accountItemMissing{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 35%,transparent)}
.vp-accountHead{display:flex;align-items:center;gap:6px;padding:0 2px;min-height:32px;min-width:0}
.vp-statusDot{flex:none;width:8px;height:8px;border-radius:50%;background:var(--dsw-alias-label-tertiary)}
.vp-statusDotOk{background:var(--dsw-alias-state-success-primary,#2f9e44)}
.vp-accountName{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);font-size:14px;font-weight:500;line-height:22px}
.vp-accountRef{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-tertiary);font-family:var(--ds-font-family-code,ui-monospace,monospace);font-size:11px}
.vp-accountTags{flex:0 1 auto;display:inline-flex;align-items:center;gap:6px;min-width:0;overflow:hidden;margin-left:auto}
.vp-accountTags>*{flex:none}
.vp-accountDetails{display:flex;flex-direction:column;gap:8px}
.vp-accountDetailsSummary{cursor:pointer;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}
.vp-accountDetailsSummary:hover{color:var(--dsw-alias-label-primary)}
.vp-accountFields{display:flex;flex-direction:column;gap:10px;padding-top:6px}
.vp-field{display:flex;flex-direction:column;gap:5px}
.vp-fieldLabel{font-size:12px;color:var(--dsw-alias-label-tertiary)}
.vp-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.vp-btn{box-sizing:border-box;height:30px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l4);border-radius:9px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer}
.vp-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.vp-btn:disabled{opacity:.45;cursor:default}
.vp-btnPrimary{border-color:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-state-business-primary)}
.vp-btnDanger{color:var(--dsw-alias-state-error-primary)}
.vp-panel{display:flex;flex-direction:column;gap:10px;padding:14px 16px;border-radius:16px;background:var(--dsw-alias-bg-module-platform,var(--dsw-alias-bg-layer-2))}
.vp-panelTitle{color:var(--dsw-alias-label-primary);font-size:14px;font-weight:500;line-height:22px}
.vp-accountActions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.vp-footerNote{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px}
.vp-usageSurface{display:flex;flex-direction:column;gap:12px;padding:12px 14px;border-radius:10px;background:var(--dsw-alias-bg-module-platform,var(--dsw-alias-bg-layer-1))}
.vp-usageHero{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;font-variant-numeric:tabular-nums}
.vp-usageHeroSingle{grid-template-columns:minmax(0,1fr)}
.vp-usageCol{display:flex;flex-direction:column;gap:3px;min-width:0}
.vp-usageHero:not(.vp-usageHeroSingle) .vp-usageCol:first-child{padding-right:12px;border-right:1px solid var(--dsw-alias-border-l2)}
.vp-usageLabel{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px}
.vp-usageBig{color:var(--dsw-alias-label-primary);font-size:22px;font-weight:500;line-height:30px;letter-spacing:-.01em}
.vp-usageHint{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px}
.vp-usageReset{color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:16px;font-variant-numeric:tabular-nums}
.vp-usageRow{display:flex;align-items:baseline;justify-content:space-between;gap:12px;font-size:12px;line-height:18px}
.vp-usageValue{font-variant-numeric:tabular-nums}
.vp-window{display:flex;flex-direction:column;gap:5px;padding-top:2px}
.vp-windowBar{height:4px;border-radius:999px;background:var(--dsw-alias-bg-module-platform,var(--dsw-alias-bg-layer-1));overflow:hidden}
.vp-windowFill{height:100%;border-radius:999px;background:var(--dsw-alias-brand-primary,var(--dsw-alias-state-business-primary,#3b82f6));transition:width .24s ease}
.vp-windowMeta{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:16px;font-variant-numeric:tabular-nums}
/* CommandCode-style compact sidebar usage card. */
.vp-foot{box-sizing:border-box;flex:0 0 auto;width:100%;min-width:0;margin:0 0 4px;padding:9px 10px;border:1px solid transparent;border-radius:10px;background:0 0;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:16px;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:7px;transition:background-color 160ms cubic-bezier(.23,1,.32,1),border-color 160ms cubic-bezier(.23,1,.32,1),transform 160ms cubic-bezier(.23,1,.32,1)}
.vp-foot:active{transform:scale(.985)}
.vp-foot:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,var(--dsw-alias-state-business-primary));outline-offset:1px}
.vp-footCaution{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#d97706) 6%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#d97706) 24%,transparent)}
.vp-footError{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 7%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 24%,transparent)}
.vp-footUnconfigured{border-style:dashed;border-color:var(--dsw-alias-border-l2)}
.vp-footTop{display:flex;align-items:center;gap:5px;min-width:0}
.vp-footRing{flex:none;color:var(--dsw-alias-brand-primary,var(--dsw-alias-state-business-primary))}
.vp-footName{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);font-size:12px;font-weight:600;line-height:16px;letter-spacing:-.01em}
.vp-footPlan{flex:none;white-space:nowrap;background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-primary);border-radius:999px;padding:0 5px;font-size:10px;font-weight:600;line-height:15px}
.vp-footSpacer{flex:1;min-width:4px}
.vp-footStatus{flex:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--dsw-alias-label-tertiary);font-size:10.5px;font-weight:600;line-height:16px}
.vp-footStatusError{color:var(--dsw-alias-state-error-primary)}
.vp-footRate{flex:none;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;color:var(--dsw-alias-state-success-primary,#16a34a);font-size:10.5px;font-weight:600;line-height:16px}
.vp-footRateDot{flex:none;width:5px;height:5px;border-radius:50%;background:currentColor;display:inline-block}
.vp-footHero{display:flex;align-items:baseline;justify-content:space-between;gap:6px;min-width:0;font-variant-numeric:tabular-nums}
.vp-footHeroMain{display:inline-flex;align-items:baseline;gap:5px;min-width:0}
.vp-footHeroCost{color:var(--dsw-alias-label-primary);font-size:17px;font-weight:600;line-height:20px;letter-spacing:-.025em}
.vp-footHeroCostMuted{color:var(--dsw-alias-label-tertiary)}
.vp-footHeroTag{color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:15px;white-space:nowrap}
.vp-footHeroToday{display:inline-flex;align-items:baseline;gap:4px;min-width:0;flex:none}
.vp-footHeroTodayCost{color:var(--dsw-alias-label-secondary);font-size:13px;font-weight:600;line-height:16px;font-variant-numeric:tabular-nums}
.vp-footGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 10px;min-width:0}
.vp-footCell{display:flex;flex-direction:column;gap:3px;min-width:0}
.vp-footCellSpan{grid-column:1/-1}
.vp-footHead{display:flex;align-items:baseline;gap:4px;min-width:0;font-variant-numeric:tabular-nums}
.vp-footLabel{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-tertiary);font-size:10.5px;line-height:13px}
.vp-footPct{flex:none;color:var(--dsw-alias-label-primary);text-align:right;font-size:10.5px;font-weight:600;line-height:13px;font-variant-numeric:tabular-nums}
.vp-footPctCaution{color:var(--dsw-alias-state-warn-primary,#d97706)}
.vp-footBar{display:block;height:3.5px;border-radius:999px;background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));overflow:hidden}
.vp-footFill{display:block;width:100%;height:100%;border-radius:999px;background:var(--dsw-alias-brand-primary,var(--dsw-alias-state-business-primary));transform-origin:left center;transition:transform 220ms cubic-bezier(.23,1,.32,1)}
.vp-footFillCaution{background:var(--dsw-alias-state-warn-primary,#d97706)}
.vp-footRail{box-sizing:border-box;position:relative;flex:none;display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;padding:0;border:1px solid transparent;border-radius:10px;background:0 0;color:var(--dsw-alias-label-primary);font:inherit;cursor:pointer}
.vp-footRailGlyph{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:var(--dsw-alias-bg-module-platform,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-brand-primary,var(--dsw-alias-state-business-primary));font-size:11px;font-weight:700}
.vp-footRailDot{position:absolute;right:4px;bottom:4px;width:6px;height:6px;border-radius:50%;border:1.5px solid var(--dsw-specific-sidebar-fill,var(--dsw-alias-bg-base));background:var(--dsw-alias-state-warn-primary,#d97706)}
@media (hover:hover) and (pointer:fine){
  .vp-foot:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));border-color:var(--dsw-alias-border-l2)}
  .vp-footRail:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));border-color:var(--dsw-alias-border-l2)}
}
@media (prefers-reduced-motion:reduce){
  .vp-foot,.vp-footFill{transition:none}
  .vp-foot:active{transform:none}
}
.vp-saveFooter{position:sticky;bottom:-24px;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0 8px;border-top:.5px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-layer-1))}
.vp-saveStatus{display:inline-flex;align-items:center;gap:8px;min-width:0}
.vp-saveText{margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}
.vp-saveActions{flex:none;display:inline-flex;align-items:center;gap:8px}
@media (max-width:560px){
  .vp-settingRow{align-items:flex-start;gap:12px}
  .vp-rowControlGroup{flex-wrap:wrap}
  .vp-menu{position:fixed;right:16px;left:16px;width:auto;max-width:none;top:auto}
  .vp-modelEntry,.vp-listCols{grid-template-columns:minmax(0,1fr) 130px 28px}
  .vp-usageHero{grid-template-columns:minmax(0,1fr)}
  .vp-usageHero:not(.vp-usageHeroSingle) .vp-usageCol:first-child{padding-right:0;border-right:0}
}
`;

    function errorText(error) {
      if (error instanceof Error && error.message) return error.message;
      if (typeof error === "string" && error) return error;
      if (error && typeof error === "object" && typeof error.message === "string" && error.message) return error.message;
      try { return JSON.stringify(error); } catch { return String(error); }
    }
    function record(value) {
      return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
    }
    function text(value) {
      return typeof value === "string" ? value.trim() : "";
    }
    const USAGE_PACKAGE = "dsh-vercel-token-pass";
    const USAGE_SERVICE = "vercelUsage";
    const USAGE_NAMESPACE = "vercel";
    const CREDITS_ENDPOINT = "vercel/credits";
    const PRICES_ENDPOINT = "vercel/prices";

    function requireObject(value, field) {
      if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new TypeError(`vercel/credits result: invalid ${field}`);
      }
      return value;
    }
    function requireString(source, key, field) {
      if (typeof source[key] !== "string") throw new TypeError(`vercel/credits result: invalid ${field}`);
      return source[key];
    }
    function requireBoolean(source, key, field) {
      if (typeof source[key] !== "boolean") throw new TypeError(`vercel/credits result: invalid ${field}`);
      return source[key];
    }
    function optionalString(source, key, field) {
      return source[key] === undefined ? undefined : requireString(source, key, field);
    }
    function nullableString(source, key, field) {
      const value = source[key];
      return value === null || value === undefined ? null : requireString(source, key, field);
    }
    function parseCreditsPayload(value, field) {
      const source = requireObject(value, field);
      const rawPass = source.tokenPass;
      let tokenPass = null;
      if (rawPass !== null && rawPass !== undefined) {
        const pass = requireObject(rawPass, `${field}.tokenPass`);
        const rawWindow = pass.window;
        let window = null;
        if (rawWindow !== null && rawWindow !== undefined) {
          const row = requireObject(rawWindow, `${field}.tokenPass.window`);
          window = {
            limit: requireString(row, "limit", `${field}.tokenPass.window.limit`),
            used: requireString(row, "used", `${field}.tokenPass.window.used`),
            startedAt: nullableString(row, "startedAt", `${field}.tokenPass.window.startedAt`),
            resetsAt: nullableString(row, "resetsAt", `${field}.tokenPass.window.resetsAt`),
          };
        }
        tokenPass = {
          remaining: nullableString(pass, "remaining", `${field}.tokenPass.remaining`),
          resetsAt: nullableString(pass, "resetsAt", `${field}.tokenPass.resetsAt`),
          window,
        };
      }
      return {
        balance: requireString(source, "balance", `${field}.balance`),
        totalUsed: requireString(source, "totalUsed", `${field}.totalUsed`),
        tokenPass,
      };
    }
    function parseCreditsResult(value) {
      const result = requireObject(requireObject(value, "result").result, "result");
      if (!Array.isArray(result.accounts)) throw new TypeError("vercel/credits result: invalid accounts");
      const accounts = result.accounts.map((entry) => {
        const source = requireObject(entry, "account");
        const account = {
          id: requireString(source, "id", "account.id"),
          label: requireString(source, "label", "account.label"),
          configured: requireBoolean(source, "configured", "account.configured"),
        };
        if (source.credits !== undefined) account.credits = parseCreditsPayload(source.credits, "account.credits");
        const error = optionalString(source, "error", "account.error");
        if (error !== undefined) account.error = error;
        return account;
      });
      if (typeof result.fetchedAt !== "number" || !Number.isFinite(result.fetchedAt)) {
        throw new TypeError("vercel/credits result: invalid fetchedAt");
      }
      const report = { accounts, fetchedAt: result.fetchedAt };
      const error = optionalString(result, "error", "error");
      if (error !== undefined) report.error = error;
      return report;
    }
    function parsePriceTier(value, field) {
      const source = requireObject(value, field);
      const tier = { cost: requireString(source, "cost", `${field}.cost`) };
      for (const key of ["min", "max"]) {
        if (source[key] === undefined) continue;
        if (typeof source[key] !== "number" || !Number.isFinite(source[key])) {
          throw new TypeError(`vercel/prices result: invalid ${field}.${key}`);
        }
        tier[key] = source[key];
      }
      return tier;
    }
    function parsePriceTiers(source, key, field) {
      if (source[key] === undefined) return undefined;
      if (!Array.isArray(source[key])) throw new TypeError(`vercel/prices result: invalid ${field}`);
      return source[key].map((entry, index) => parsePriceTier(entry, `${field}[${index}]`));
    }
    function parsePriceResult(value) {
      const result = requireObject(requireObject(value, "result").result, "result");
      if (!Array.isArray(result.models)) throw new TypeError("vercel/prices result: invalid models");
      const models = result.models.map((entry, index) => {
        const source = requireObject(entry, `models[${index}]`);
        const row = {
          id: requireString(source, "id", `models[${index}].id`),
          name: requireString(source, "name", `models[${index}].name`),
          featured: requireBoolean(source, "featured", `models[${index}].featured`),
        };
        for (const key of ["input", "output", "inputCacheRead", "inputCacheWrite", "fastInput", "fastOutput"]) {
          const optional = optionalString(source, key, `models[${index}].${key}`);
          if (optional !== undefined) row[key] = optional;
        }
        const inputTiers = parsePriceTiers(source, "inputTiers", `models[${index}].inputTiers`);
        const outputTiers = parsePriceTiers(source, "outputTiers", `models[${index}].outputTiers`);
        if (inputTiers !== undefined) row.inputTiers = inputTiers;
        if (outputTiers !== undefined) row.outputTiers = outputTiers;
        if (source.variesByProvider !== undefined) row.variesByProvider = requireBoolean(source, "variesByProvider", `models[${index}].variesByProvider`);
        return row;
      });
      if (typeof result.fetchedAt !== "number" || !Number.isFinite(result.fetchedAt)) {
        throw new TypeError("vercel/prices result: invalid fetchedAt");
      }
      return { models, fetchedAt: result.fetchedAt };
    }
    function makeStrictCodec(typeSymbol, schema) {
      return { mode: "strict", typeSymbol, create: () => schema };
    }
    function makeRemoteDescriptor(endpoint, method, typeSymbol, schema) {
      return {
        id: `${USAGE_PACKAGE}#${endpoint}`,
        service: USAGE_SERVICE,
        namespace: USAGE_NAMESPACE,
        method,
        invocation: { kind: "direct" },
        parameters: [],
        result: makeStrictCodec(typeSymbol, schema),
      };
    }
    const CREDITS_REMOTE_CONTRIBUTION = {
      package: USAGE_PACKAGE,
      descriptors: [
        makeRemoteDescriptor(CREDITS_ENDPOINT, "credits", `${USAGE_PACKAGE}#VercelCreditsReport`, { parse: parseCreditsResult }),
        makeRemoteDescriptor(PRICES_ENDPOINT, "prices", `${USAGE_PACKAGE}#VercelPriceReport`, { parse: parsePriceResult }),
      ],
    };

    function formatAmount(value) {
      if (value === null || value === undefined || value === "") return "—";
      const amount = Number(value);
      return Number.isFinite(amount) ? `$${amount.toFixed(2)}` : String(value);
    }
    function formatReset(value) {
      if (!value) return "—";
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return value;
      return date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    }
    function formatPerMillion(value) {
      if (value === null || value === undefined || value === "") return "—";
      const amount = Number(value);
      if (!Number.isFinite(amount)) return String(value);
      const perMillion = amount * 1_000_000;
      if (perMillion === 0) return "$0";
      if (perMillion < 0.01) return `$${perMillion.toFixed(4)}`;
      if (perMillion < 1) return `$${perMillion.toFixed(3)}`;
      return `$${perMillion.toFixed(2)}`;
    }
    function serializeList(value) {
      return Array.isArray(value) ? value.join("\n") : "";
    }
    function serializePairs(value, separator) {
      if (typeof value !== "object" || value === null || Array.isArray(value)) return "";
      return Object.entries(value).map(([key, entry]) => `${key}${separator}${String(entry)}`).join("\n");
    }
    function parseListText(value) {
      return String(value ?? "").split(/[\n,]+/).map((entry) => entry.trim()).filter((entry) => entry !== "");
    }
    function parsePairLines(value, separator, parseValue, errorMessage) {
      const out = {};
      for (const rawLine of String(value ?? "").split(/\r?\n/)) {
        const line = rawLine.trim();
        if (line === "") continue;
        const at = line.indexOf(separator);
        if (at <= 0 || at === line.length - 1) throw new Error(errorMessage);
        const key = line.slice(0, at).trim();
        const parsed = parseValue(line.slice(at + 1).trim());
        if (key === "" || parsed === undefined) throw new Error(errorMessage);
        out[key] = parsed;
      }
      return out;
    }
    function parseOptionalInt(value) {
      const clean = String(value ?? "").trim();
      if (clean === "") return undefined;
      const number = Number(clean);
      if (!Number.isInteger(number) || number <= 0) throw new Error("Enter a positive whole number.");
      return number;
    }
    function parsePositiveInt(value, errorMessage) {
      const number = Number(String(value ?? "").trim());
      if (!Number.isInteger(number) || number <= 0) throw new Error(errorMessage);
      return number;
    }
    function parseBooleanText(value, errorMessage) {
      const clean = String(value ?? "").trim().toLowerCase();
      if (clean === "true") return true;
      if (clean === "false") return false;
      throw new Error(errorMessage);
    }
    const FOLD_STATE_KEY = "dsh-vercel-token-pass/settings-fold";
    const DEFAULT_FOLD_STATE = { accounts: true, models: false, context: false, advanced: false };
    const UNSET_FIELD = Symbol("unset-field");
    function readFoldState() {
      try {
        if (typeof window === "undefined" || !window.localStorage) return { ...DEFAULT_FOLD_STATE };
        const raw = window.localStorage.getItem(FOLD_STATE_KEY);
        if (!raw) return { ...DEFAULT_FOLD_STATE };
        const parsed = JSON.parse(raw);
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return { ...DEFAULT_FOLD_STATE };
        const next = { ...DEFAULT_FOLD_STATE };
        for (const key of Object.keys(next)) {
          if (typeof parsed[key] === "boolean") next[key] = parsed[key];
        }
        return next;
      } catch {
        return { ...DEFAULT_FOLD_STATE };
      }
    }
    function writeFoldState(state) {
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          window.localStorage.setItem(FOLD_STATE_KEY, JSON.stringify(state));
        }
      } catch {
        // A browser with blocked storage still gets in-memory folding.
      }
    }
    const LOCAL_CACHE_KEY = "dsh-vercel-token-pass/cache-v1";
    function sanitizeCachedConfig(value) {
      const out = { ...record(value) };
      delete out.apiKey;
      if (Array.isArray(out.accounts)) {
        out.accounts = out.accounts.map((account) => {
          const copy = { ...record(account) };
          delete copy.apiKey;
          return copy;
        });
      }
      return out;
    }
    function cacheableState(state) {
      if (!state || typeof state !== "object" || !Array.isArray(state.accounts)) return undefined;
      return {
        writable: state.writable === true,
        value: sanitizeCachedConfig(state.value),
        base: sanitizeCachedConfig(state.base),
        user: sanitizeCachedConfig(state.user),
        defaultRef: typeof state.defaultRef === "string" ? state.defaultRef : DEFAULT_REF,
        activeAccount: typeof state.activeAccount === "string" ? state.activeAccount : "",
        accounts: state.accounts.map((account) => ({
          key: typeof account?.key === "string" ? account.key : "",
          index: Number.isInteger(account?.index) ? account.index : -1,
          id: typeof account?.id === "string" ? account.id : "",
          label: typeof account?.label === "string" ? account.label : "",
          ref: typeof account?.ref === "string" ? account.ref : "",
          literal: account?.literal === true,
          configured: account?.configured === true,
          writable: account?.writable !== false,
          source: typeof account?.source === "string" ? account.source : "",
        })).filter((account) => account.id !== ""),
        canRewriteAccounts: state.canRewriteAccounts !== false,
      };
    }
    function readSettingsCache() {
      try {
        if (typeof window === "undefined" || !window.localStorage) return {};
        const raw = window.localStorage.getItem(LOCAL_CACHE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return {};
        const cache = {};
        const state = cacheableState(parsed.state);
        if (state !== undefined) cache.state = state;
        if (parsed.credits?.status === "ready" && parsed.credits.report && typeof parsed.credits.report === "object"
          && Array.isArray(parsed.credits.report.accounts)) {
          cache.credits = { status: "ready", report: parsed.credits.report };
        }
        if (parsed.prices?.status === "ready" && parsed.prices.report && typeof parsed.prices.report === "object"
          && Array.isArray(parsed.prices.report.models)) {
          cache.prices = { status: "ready", report: parsed.prices.report };
        }
        return cache;
      } catch {
        return {};
      }
    }
    function writeSettingsCache(patch) {
      try {
        if (typeof window === "undefined" || !window.localStorage) return;
        const current = readSettingsCache();
        const next = { ...current, ...patch, savedAt: Date.now() };
        window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(next));
      } catch {
        // Caching is an optimization; private mode or a full quota still works.
      }
    }
    function publishCredits(report) {
      try {
        if (typeof window === "undefined" || typeof window.dispatchEvent !== "function"
          || typeof CustomEvent !== "function") return;
        window.dispatchEvent(new CustomEvent("dsh-vercel-usage", { detail: { report } }));
      } catch {
        // The card polls on its own when an in-page update cannot be broadcast.
      }
    }
    function rawAccounts(value) {
      const raw = record(value).accounts;
      return Array.isArray(raw) ? raw.map(record) : [];
    }
    function accountSecretSet(row) {
      const secrets = Array.isArray(row?.secrets) ? row.secrets : [];
      return secrets.some((secret) => {
        const path = Array.isArray(secret?.path) ? secret.path : [];
        return path[0] === "accounts" && secret?.set !== false;
      });
    }
    function topLevelKeySecretSet(row) {
      const secrets = Array.isArray(row?.secrets) ? row.secrets : [];
      return secrets.some((secret) => {
        const path = Array.isArray(secret?.path) ? secret.path : [];
        return path.length === 1 && path[0] === "apiKey" && secret?.set !== false;
      });
    }
    function userAccountsEditable(row, raw) {
      const user = record(row?.user).accounts;
      if (!Array.isArray(user)) return false;
      return user.length === raw.length
        && user.every((entry, index) => text(record(entry).apiKeyEnv) === text(raw[index]?.apiKeyEnv));
    }
    function copyAccount(account) {
      return { ...account };
    }
    function nextRef(defaultRef, raw) {
      const used = new Set([defaultRef]);
      for (const account of raw) {
        const ref = text(account.apiKeyEnv);
        if (ref) used.add(ref);
      }
      let index = 2;
      while (true) {
        const candidate = `${DEFAULT_REF}_${index}`;
        if (!used.has(candidate) && REF_PATTERN.test(candidate)) return candidate;
        index += 1;
      }
    }
    function createApi(settingsRemote, credentialsRemote, getUsageNamespace, getUsageMountError) {
      async function readRow() {
        const response = await settingsRemote.describe();
        if (!response?.ok) throw new Error(response?.error?.message ?? "Unable to read provider settings.");
        const view = response.value;
        const row = Array.isArray(view?.namespaces) ? view.namespaces.find((entry) => entry?.ns === SETTINGS_NS) : undefined;
        if (!row) throw new Error(`The settings namespace "${SETTINGS_NS}" is unavailable.`);
        return { view, row };
      }
      async function load() {
        const { view, row } = await readRow();
        const value = record(row.value);
        const raw = rawAccounts(value);
        const defaultRef = text(value.apiKeyEnv) || DEFAULT_REF;
        const activeAccount = text(value.activeAccount);
        const entries = [{
          key: "default",
          index: -1,
          id: "default",
          label: "Default",
          ref: defaultRef,
          literal: topLevelKeySecretSet(row),
        }];
        for (const [index, account] of raw.entries()) {
          const ref = text(account.apiKeyEnv);
          const literal = account.apiKey !== undefined && account.apiKey !== null && String(account.apiKey).length > 0;
          entries.push({
            key: ref !== "" ? ref : `literal:${index}`,
            index,
            id: ref !== "" ? ref : `account-${index + 2}`,
            label: text(account.label) || ref || `Account ${index + 2}`,
            ref,
            literal,
          });
        }
        const refs = [...new Set(entries.map((entry) => entry.ref).filter((ref) => ref !== ""))];
        let facts = {};
        if (refs.length > 0) {
          const response = await credentialsRemote.describe(refs);
          if (!response?.ok) throw new Error(response?.error?.message ?? "Unable to inspect stored credentials.");
          facts = response.value ?? {};
        }
        const accounts = entries.map((entry) => {
          const fact = entry.ref === "" ? undefined : facts[entry.ref];
          return {
            ...entry,
            configured: fact?.configured === true,
            writable: fact?.writable !== false,
            source: typeof fact?.source === "string" ? fact.source : "",
          };
        });
        return {
          writable: view?.writable === true,
          row,
          value,
          base: record(row.base),
          user: record(row.user),
          revision: row.revision,
          defaultRef,
          activeAccount,
          accounts,
          canRewriteAccounts: !accountSecretSet(row),
        };
      }
      async function mutate(ops, revision, message) {
        if (!Array.isArray(ops) || ops.length === 0) return;
        const response = await settingsRemote.mutate(SETTINGS_NS, ops, revision);
        if (!response?.ok) throw new Error(response?.error?.message ?? message ?? "The settings write failed.");
      }
      async function saveKey(ref, key) {
        const cleanRef = text(ref);
        const cleanKey = typeof key === "string" ? key.trim() : "";
        if (!REF_PATTERN.test(cleanRef)) throw new Error("Invalid credential reference.");
        if (cleanKey === "") throw new Error("Enter an API key.");
        const response = await credentialsRemote.set(cleanRef, cleanKey);
        if (!response?.ok) throw new Error(response?.error?.message ?? "The API key could not be saved.");
      }
      async function clearKey(ref) {
        const cleanRef = text(ref);
        if (!REF_PATTERN.test(cleanRef)) throw new Error("Invalid credential reference.");
        const response = await credentialsRemote.unset(cleanRef);
        if (!response?.ok) throw new Error(response?.error?.message ?? "The API key could not be cleared.");
      }
      async function addAccount(label, key) {
        const data = await load();
        if (!data.writable) throw new Error("The settings document is read-only in this profile.");
        const cleanKey = typeof key === "string" ? key.trim() : "";
        if (cleanKey === "") throw new Error("Enter an API key.");
        const raw = rawAccounts(data.value);
        const ref = nextRef(data.defaultRef, raw);
        const cleanLabel = text(label) || `Account ${raw.length + 2}`;
        const editable = userAccountsEditable(data.row, raw);
        if (!editable && !data.canRewriteAccounts) throw new Error("This profile embeds literal account keys; account changes here are disabled.");
        const credential = await credentialsRemote.set(ref, cleanKey);
        if (!credential?.ok) throw new Error(credential?.error?.message ?? "The API key could not be saved.");
        const account = { label: cleanLabel, apiKeyEnv: ref };
        const ops = editable
          ? [{ op: "set", path: ["accounts", String(raw.length)], value: account }]
          : [{ op: "set", path: ["accounts"], value: [...raw.map(copyAccount), account] }];
        try {
          await mutate(ops, data.revision);
        } catch (error) {
          await credentialsRemote.unset(ref).catch(() => undefined);
          throw error;
        }
      }
      async function renameAccount(index, label) {
        const data = await load();
        if (!data.writable) throw new Error("The settings document is read-only in this profile.");
        const raw = rawAccounts(data.value);
        if (!raw[index]) throw new Error("The account no longer exists.");
        const cleanLabel = text(label);
        if (cleanLabel === "") throw new Error("Enter a label.");
        const editable = userAccountsEditable(data.row, raw);
        if (!editable && !data.canRewriteAccounts) throw new Error("This profile embeds literal account keys; account changes here are disabled.");
        const ops = editable
          ? [{ op: "set", path: ["accounts", String(index), "label"], value: cleanLabel }]
          : [{ op: "set", path: ["accounts"], value: raw.map((account, at) => at === index ? { ...copyAccount(account), label: cleanLabel } : copyAccount(account)) }];
        await mutate(ops, data.revision);
      }
      async function removeAccount(index, ref, label) {
        const data = await load();
        if (!data.writable) throw new Error("The settings document is read-only in this profile.");
        const raw = rawAccounts(data.value);
        const account = raw[index];
        if (!account) throw new Error("The account no longer exists.");
        const editable = userAccountsEditable(data.row, raw);
        if (!editable && !data.canRewriteAccounts) throw new Error("This profile embeds literal account keys; account changes here are disabled.");
        const ops = editable
          ? [{ op: "unset", path: ["accounts", String(index)] }]
          : [{ op: "set", path: ["accounts"], value: raw.filter((_, at) => at !== index).map(copyAccount) }];
        const active = text(data.value.activeAccount);
        if (active !== "" && (active === ref || active === label)) {
          ops.push(text(data.base.activeAccount) === active
            ? { op: "set", path: ["activeAccount"], value: "" }
            : { op: "unset", path: ["activeAccount"] });
        }
        if (Array.isArray(data.value.modelAccountRules) && data.value.modelAccountRules.length > 0) {
          const rules = data.value.modelAccountRules
            .map(record)
            .filter((rule) => rule.account !== ref && rule.account !== label)
            .map((rule) => ({ ...rule }));
          if (rules.length !== data.value.modelAccountRules.length) {
            ops.push({ op: "set", path: ["modelAccountRules"], value: rules });
          }
        }
        await mutate(ops, data.revision);
        let warning = "";
        if (ref !== "") {
          const response = await credentialsRemote.unset(ref);
          if (!response?.ok) warning = response?.error?.message ?? "The account was removed, but its stored key could not be cleared.";
        }
        return warning === "" ? undefined : warning;
      }
      async function setActiveAccount(id) {
        const data = await load();
        if (!data.writable) throw new Error("The settings document is read-only in this profile.");
        const value = text(id);
        let op;
        if (value === "") {
          op = text(data.base.activeAccount) !== ""
            ? { op: "set", path: ["activeAccount"], value: "" }
            : { op: "unset", path: ["activeAccount"] };
        } else {
          op = { op: "set", path: ["activeAccount"], value };
        }
        await mutate([op], data.revision);
      }
      async function fetchCredits() {
        const namespace = getUsageNamespace();
        if (!namespace || typeof namespace.credits !== "function") {
          return {
            ok: false,
            error: { message: getUsageMountError() || "The Vercel usage remote is not connected." },
          };
        }
        try {
          const response = await namespace.credits();
          if (!response?.ok) {
            return {
              ok: false,
              error: { message: response?.error?.message || "The Vercel usage request failed." },
            };
          }
          return response;
        } catch (error) {
          return { ok: false, error: { message: errorText(error) } };
        }
      }
      async function fetchPrices() {
        const namespace = getUsageNamespace();
        if (!namespace || typeof namespace.prices !== "function") {
          return {
            ok: false,
            error: { message: getUsageMountError() || "The Vercel usage remote is not connected." },
          };
        }
        try {
          const response = await namespace.prices();
          if (!response?.ok) {
            return {
              ok: false,
              error: { message: response?.error?.message || "The Vercel model price request failed." },
            };
          }
          return response;
        } catch (error) {
          return { ok: false, error: { message: errorText(error) } };
        }
      }
      async function saveFields(patch) {
        const data = await load();
        if (!data.writable) throw new Error("The settings document is read-only in this profile.");
        const ops = [];
        for (const [key, value] of Object.entries(patch)) {
          if (value === undefined) ops.push({ op: "unset", path: [key] });
          else ops.push({ op: "set", path: [key], value });
        }
        await mutate(ops, data.revision);
      }
      return { load, saveKey, clearKey, addAccount, renameAccount, removeAccount, setActiveAccount, fetchCredits, fetchPrices, saveFields };
    }

    function VercelNavGlyph({ size = 16 }) {
      return h("svg", { width: size, height: size, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true", style: { flex: "none" } },
        h("path", { d: "M8 2.5 14.2 13H1.8L8 2.5Z", stroke: "currentColor", strokeWidth: 1.3, strokeLinejoin: "round" }));
    }

    // Install the stylesheet once for the whole plugin, like CommandCode does.
    // Putting it inside the settings page meant the sidebar card lost its CSS
    // whenever the settings section was closed.
    function injectCss(id, css) {
      if (typeof document === "undefined") return () => {};
      const existing = document.querySelector(`style[data-plugin-css="${id}"]`);
      if (existing !== null) {
        if (existing.textContent !== css) existing.textContent = css;
        return () => {};
      }
      const tag = document.createElement("style");
      tag.dataset.plugin = "dsh-vercel-token-pass";
      tag.dataset.pluginCss = id;
      tag.textContent = css;
      document.head.appendChild(tag);
      return () => tag.remove();
    }

    const TOKEN_PASS_ALLOWANCE = {
      "zai/glm-5.3": 100,
      "zai/glm-5.4": 75,
      "deepseek/deepseek-v4.1-flash": 50,
      "deepseek/deepseek-v4.1-flash-1017": 50,
      "deepseek/deepseek-v4.1-flash-1214": 50,
      "moonshotai/kimi-k3": 25,
      "moonshotai/kimi-k3.1-pro": 25,
      "amazon/ergo-1.0": 25,
      "zai/glm-5.3-flash": 25,
    };
    function tokenPassAllowance(id) {
      return TOKEN_PASS_ALLOWANCE[id];
    }
    function TrashIcon() {
      return h("svg", { width: 14, height: 14, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true" },
        h("path", { d: "M2.5 4.5h11M6 4.5V3h4v1.5M4 4.5l.6 8.5h6.8l.6-8.5M6.5 7v3.5M9.5 7v3.5", stroke: "currentColor", strokeWidth: 1.2, strokeLinecap: "round", strokeLinejoin: "round" }));
    }
    function RefreshIcon() {
      return h("svg", { width: 14, height: 14, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true" },
        h("path", { d: "M13.2 7.2A5.4 5.4 0 1 0 12.3 11M13.2 3.4v3.8H9.4", stroke: "currentColor", strokeWidth: 1.2, strokeLinecap: "round", strokeLinejoin: "round" }));
    }
    function CheckIcon() {
      return h("svg", { width: 14, height: 14, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true", className: "vp-menuCheck" },
        h("path", { d: "M3 8.5l3.2 3.2L13 4.8", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" }));
    }
    function ChevronIcon() {
      return h("svg", { width: 12, height: 12, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true", className: "vp-selectorChevron" },
        h("path", { d: "M4 6l4 4 4-4", stroke: "currentColor", strokeWidth: 1.4, strokeLinecap: "round", strokeLinejoin: "round" }));
    }

    function VercelModelPicker(props) {
      const { t, id, selected, catalog, disabled, placeholder, onSelect, featuredOnly } = props;
      const [open, setOpen] = useState(false);
      const [query, setQuery] = useState("");
      const wrapRef = useRef(null);
      const selectedSet = new Set(selected);
      useEffect(() => {
        if (!open || typeof document === "undefined" || typeof document.addEventListener !== "function") return undefined;
        const onPointerDown = (event) => {
          const root = wrapRef.current;
          if (root && typeof root.contains === "function" && !root.contains(event.target)) {
            setOpen(false);
            setQuery("");
          }
        };
        document.addEventListener("pointerdown", onPointerDown);
        return () => document.removeEventListener("pointerdown", onPointerDown);
      }, [open]);
      const cleanQuery = query.trim().toLowerCase();
      const catalogIds = new Set(catalog.map((model) => model.id));
      const stale = selected
        .filter((modelId) => !catalogIds.has(modelId))
        .map((modelId) => ({ id: modelId, name: modelId, featured: false, stale: true }));
      const options = [...catalog.filter((model) => {
        if (featuredOnly && !model.featured && !selectedSet.has(model.id)) return false;
        if (cleanQuery === "") return true;
        return model.id.toLowerCase().includes(cleanQuery) || model.name.toLowerCase().includes(cleanQuery);
      }), ...stale.filter((model) => cleanQuery === "" || model.id.toLowerCase().includes(cleanQuery))];
      const visibleIds = options.map((model) => model.id);
      const allSelected = visibleIds.length > 0 && visibleIds.every((modelId) => selectedSet.has(modelId));
      const count = selected.length;
      const label = count === 0
        ? placeholder
        : `${t("modelSelectedPrefix")}${count}${t("modelSelectedSuffix")}`;
      const change = (next) => {
        onSelect(next);
      };
      const toggle = (modelId) => {
        change(selectedSet.has(modelId) ? selected.filter((entry) => entry !== modelId) : [...selected, modelId]);
      };
      const toggleAll = () => {
        change(allSelected
          ? selected.filter((entry) => !visibleIds.includes(entry))
          : Array.from(new Set([...selected, ...visibleIds])));
      };
      const invert = () => {
        change([
          ...selected.filter((entry) => !visibleIds.includes(entry)),
          ...visibleIds.filter((entry) => !selectedSet.has(entry)),
        ]);
      };
      return h("div", { className: "vp-modelPicker", ref: wrapRef },
        h("button", {
          id, type: "button", className: "vp-selector", disabled: disabled || catalog.length === 0,
          "aria-haspopup": "listbox", "aria-expanded": open,
          onClick: () => { setOpen((current) => !current); setQuery(""); },
        },
          h("span", { className: "vp-selectorText" }, label),
          ChevronIcon()),
        open ? h("div", { className: "vp-menu", role: "dialog", "aria-label": placeholder },
          h("div", { className: "vp-menuSearch" },
            h("input", {
              className: "vp-menuSearchInput", type: "search", value: query, disabled,
              placeholder: t("modelSearchPlaceholder"), "aria-label": t("modelSearchPlaceholder"),
              onChange: (event) => setQuery(event.target.value),
            }),
            query !== "" ? h("button", { type: "button", className: "vp-menuClear", onClick: () => setQuery("") }, t("clearSearch")) : null),
          h("div", { className: "vp-menuList", role: "listbox", "aria-multiselectable": "true" },
            options.length === 0
              ? h("p", { className: "vp-menuEmpty" }, t("modelSearchEmpty"))
              : options.map((model) => {
                  const allowance = model.featured ? tokenPassAllowance(model.id) : undefined;
                  const priceTitle = [
                    model.input !== undefined ? `${t("priceInput")} ${formatPerMillion(model.input)}` : null,
                    model.output !== undefined ? `${t("priceOutput")} ${formatPerMillion(model.output)}` : null,
                    model.inputCacheRead !== undefined ? `${t("priceCacheRead")} ${formatPerMillion(model.inputCacheRead)}` : null,
                    model.variesByProvider ? t("priceVaries") : null,
                  ].filter(Boolean).join(" · ");
                  return h("button", {
                    type: "button", key: model.id, className: "vp-menuRow", role: "option",
                    "aria-selected": selectedSet.has(model.id), title: `${model.id}${priceTitle === "" ? "" : ` — ${priceTitle}`}`,
                    onClick: () => toggle(model.id),
                  },
                    h("input", { type: "checkbox", className: "vp-check", checked: selectedSet.has(model.id), readOnly: true, tabIndex: -1 }),
                    h("span", { className: "vp-menuName" }, model.name),
                    model.stale
                      ? h("span", { className: "vp-tag vp-tagMuted" }, t("modelStale"))
                      : model.featured
                        ? h("span", { className: "vp-tag", title: `${t("allowanceTagHint")}${priceTitle === "" ? "" : ` ${priceTitle}`}` }, allowance !== undefined ? `$${allowance}/mo` : t("tokenPassTag"))
                        : h("span", { className: "vp-tag vp-tagMuted", title: priceTitle }, t("gatewayTag")),
                    selectedSet.has(model.id) ? CheckIcon() : null);
                })),
          options.length > 0 ? h("div", { className: "vp-menuFooter" },
            h("button", { type: "button", className: "vp-menuAction", onClick: toggleAll },
              allSelected ? `${t("modelDeselectAll")} (${visibleIds.length})` : `${t("modelSelectAll")} (${visibleIds.length})`),
            h("button", { type: "button", className: "vp-menuAction", onClick: invert },
              `${t("modelInvert")} (${visibleIds.length})`)) : null) : null);
    }

    function VercelSidebarCard(props) {
      const { t, api, openSettings } = props;
      const [report, setReport] = useState(() => readSettingsCache().credits?.report ?? null);
      const [status, setStatus] = useState(report ? "ready" : "loading");
      const [loadError, setLoadError] = useState("");
      const alive = useRef(true);

      const refresh = useCallback(async () => {
        try {
          const usage = await api.fetchCredits();
          if (!alive.current) return;
          if (usage?.ok) {
            const nextCredits = { status: "ready", report: usage.value };
            setReport(usage.value);
            setLoadError("");
            setStatus("ready");
            writeSettingsCache({ credits: nextCredits });
          } else {
            setLoadError(usage?.error?.message || t("usageUnavailable"));
            setStatus((current) => (current === "ready" ? current : "error"));
          }
        } catch (caught) {
          if (!alive.current) return;
          setLoadError(errorText(caught));
          setStatus((current) => (current === "ready" ? current : "error"));
        }
      }, [api, t]);

      useEffect(() => {
        alive.current = true;
        void refresh();
        let timer;
        let onUsage;
        if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
          onUsage = (event) => {
            const next = event?.detail?.report;
            if (next && Array.isArray(next.accounts)) {
              setReport(next);
              setLoadError("");
              setStatus("ready");
            }
          };
          window.addEventListener("dsh-vercel-usage", onUsage);
        }
        if (typeof setInterval === "function" && typeof document !== "undefined"
          && typeof document.addEventListener === "function") {
          timer = setInterval(() => {
            if (document.visibilityState !== "hidden") void refresh();
          }, 300000);
        }
        return () => {
          alive.current = false;
          if (timer !== undefined) clearInterval(timer);
          if (onUsage && typeof window !== "undefined" && typeof window.removeEventListener === "function") {
            window.removeEventListener("dsh-vercel-usage", onUsage);
          }
        };
        // One fetch on mount, then a quiet five-minute refresh while the page is visible.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);

      const accounts = Array.isArray(report?.accounts) ? report.accounts : [];
      const account = accounts.find((entry) => entry.configured && entry.credits && !entry.error)
        ?? accounts.find((entry) => entry.credits)
        ?? accounts.find((entry) => entry.configured)
        ?? accounts[0];
      const value = account?.credits;
      const hasPass = value?.tokenPass !== null && value?.tokenPass !== undefined;
      const quotaWindow = hasPass ? value.tokenPass.window : null;
      let ratio = null;
      if (quotaWindow !== null && quotaWindow !== undefined) {
        const used = Number(quotaWindow.used);
        const limit = Number(quotaWindow.limit);
        if (Number.isFinite(used) && Number.isFinite(limit) && limit > 0) {
          ratio = Math.min(1, Math.max(0, used / limit));
        }
      }
      const percent = ratio === null ? null : Math.round(ratio * 100);
      const ringPercent = ratio ?? 0;
      const configured = account?.configured === true;
      const unavailable = !value && (loadError !== "" || account?.error !== undefined || status === "error");
      const statusLabel = status === "loading"
        ? t("cardLoading")
        : !configured
          ? t("cardNotConfigured")
          : unavailable
            ? t("cardUnavailable")
            : hasPass
              ? null
              : t("cardNoTokenPass");
      const cardClass = ["vp-foot", unavailable || (status === "error" && !report) ? "vp-footError" : "",
        !configured && status !== "loading" ? "vp-footUnconfigured" : "",
        percent !== null && percent >= 80 && !unavailable ? "vp-footCaution" : ""].filter(Boolean).join(" ");
      const ariaLabel = `${t("nav")}${account?.label ? ` · ${account.label}` : ""} — ${statusLabel ?? t("cardActive")} — ${t("cardOpen")}`;
      const open = () => {
        if (typeof openSettings === "function") openSettings();
      };

      if (props.wide === false) {
        return h("button", {
          type: "button", className: "vp-footRail", "aria-label": ariaLabel, title: ariaLabel,
          onClick: open,
        },
          h("span", { className: "vp-footRailGlyph", "aria-hidden": "true" }, "V"),
          percent !== null && percent >= 80 ? h("span", { className: "vp-footRailDot", "aria-hidden": "true" }) : null);
      }

      const mainValue = hasPass ? value.tokenPass.remaining : value?.balance;
      const mainTag = hasPass ? t("cardRemaining") : t("gatewayBalance");
      const mainMuted = mainValue === null || mainValue === undefined || mainValue === "";
      const secondValue = hasPass ? value.balance : null;
      const ring = h("svg", {
        className: "vp-footRing", width: 15, height: 15, viewBox: "0 0 20 20", fill: "none", "aria-hidden": "true",
      },
        h("circle", { cx: 10, cy: 10, r: 7, stroke: "var(--dsw-alias-border-l3)", strokeWidth: 2 }),
        h("circle", {
          cx: 10, cy: 10, r: 7, stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round",
          strokeDasharray: `${ringPercent * 43.98} 43.98`, transform: "rotate(-90 10 10)",
        }));

      return h("button", {
        type: "button", className: cardClass, "aria-label": ariaLabel, title: loadError || account?.error || undefined,
        "aria-busy": status === "loading" ? "true" : undefined, onClick: open,
      },
        h("span", { className: "vp-footTop" },
          ring,
          h("span", { className: "vp-footName" }, t("nav")),
          hasPass ? h("span", { className: "vp-footPlan" }, t("tokenPassTag")) : null,
          h("span", { className: "vp-footSpacer" }),
          statusLabel === null
            ? h("span", { className: "vp-footRate" }, h("span", { className: "vp-footRateDot", "aria-hidden": "true" }), h("span", null, t("cardActive")))
            : h("span", { className: `vp-footStatus${unavailable || (status === "error" && !report) ? " vp-footStatusError" : ""}` }, statusLabel)),
        value !== undefined && value !== null
          ? h("span", { className: "vp-footHero" },
              h("span", { className: "vp-footHeroMain" },
                h("span", { className: `vp-footHeroCost${mainMuted ? " vp-footHeroCostMuted" : ""}` }, formatAmount(mainValue)),
                h("span", { className: "vp-footHeroTag" }, mainTag)),
              secondValue !== null && secondValue !== undefined
                ? h("span", { className: "vp-footHeroToday" },
                    h("span", { className: "vp-footHeroTodayCost" }, formatAmount(secondValue)),
                    h("span", { className: "vp-footHeroTag" }, t("gatewayBalance")))
                : null)
          : null,
        quotaWindow !== null && quotaWindow !== undefined
          ? h("span", { className: "vp-footGrid" },
              h("span", { className: "vp-footCell vp-footCellSpan" },
                h("span", { className: "vp-footHead" },
                  h("span", { className: "vp-footLabel" }, t("cardFiveHour")),
                  h("span", { className: `vp-footPct${percent !== null && percent >= 80 ? " vp-footPctCaution" : ""}` }, percent === null ? "—" : `${percent}%`)),
                h("span", { className: "vp-footBar" },
                  h("span", {
                    className: `vp-footFill${percent !== null && percent >= 80 ? " vp-footFillCaution" : ""}`,
                    style: { transform: `scaleX(${ratio ?? 0})` },
                  }))))
          : null);
    }

    function VercelSettingsPage(props) {
      const t = props.t;
      const api = props.api;
      const [cache] = useState(readSettingsCache);
      const [state, setState] = useState(cache.state ?? null);
      const [loading, setLoading] = useState(cache.state === undefined);
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState("");
      const [notice, setNotice] = useState("");
      const [keyDrafts, setKeyDrafts] = useState({});
      const [labelDrafts, setLabelDrafts] = useState({});
      const [addLabel, setAddLabel] = useState("");
      const [addKey, setAddKey] = useState("");
      const [adding, setAdding] = useState(false);
      const [credits, setCredits] = useState(cache.credits ?? { status: "idle" });
      const [prices, setPrices] = useState(cache.prices ?? { status: "idle" });
      const [fieldDrafts, setFieldDrafts] = useState({});
      const [foldState, setFoldState] = useState(readFoldState);
      const alive = useRef(true);

      const refresh = useCallback(async () => {
        try {
          const next = await api.load();
          if (!alive.current) return;
          setState(next);
          writeSettingsCache({ state: cacheableState(next) });
          setError("");
          setCredits((current) => ({ ...current, status: "loading" }));
          setPrices((current) => ({ ...current, status: "loading" }));
          try {
            const [usage, priceResult] = await Promise.all([
              api.fetchCredits(),
              typeof api.fetchPrices === "function"
                ? api.fetchPrices()
                : Promise.resolve({ ok: false, error: { message: t("pricesUnavailable") } }),
            ]);
            if (!alive.current) return;
            if (usage?.ok) {
              const nextCredits = { status: "ready", report: usage.value };
              setCredits(nextCredits);
              writeSettingsCache({ credits: nextCredits });
              publishCredits(usage.value);
            } else {
              setCredits({ status: "error", error: usage?.error?.message || t("usageUnavailable") });
            }
            if (priceResult?.ok) {
              const nextPrices = { status: "ready", report: priceResult.value };
              setPrices(nextPrices);
              writeSettingsCache({ prices: nextPrices });
            } else {
              setPrices({ status: "error", error: priceResult?.error?.message || t("pricesUnavailable") });
            }
          } catch (caught) {
            if (alive.current) {
              setCredits({ status: "error", error: errorText(caught) });
              setPrices({ status: "error", error: errorText(caught) });
            }
          }
        } catch (caught) {
          if (!alive.current) return;
          setError(errorText(caught) || t("errorFallback"));
        } finally {
          if (alive.current) setLoading(false);
        }
      }, [api, t]);

      useEffect(() => {
        alive.current = true;
        setLoading(true);
        void refresh();
        return () => { alive.current = false; };
        // Initial load only; explicit actions and the Refresh button reload later.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);

      const run = useCallback(async (operation, success) => {
        setBusy(true);
        setError("");
        setNotice("");
        try {
          const warning = await operation();
          await refresh();
          if (alive.current) setNotice(warning || success || "");
        } catch (caught) {
          if (alive.current) setError(errorText(caught) || t("saveFailed"));
        } finally {
          if (alive.current) setBusy(false);
        }
      }, [refresh, t]);

      if (loading && state === null) {
        return h("section", { className: "vp-settings", "aria-label": t("title") },
          h("div", { className: "vp-header" },
            h("div", { className: "vp-titleRow" },
              h("h2", { className: "vp-title" }, t("title")),
              h("span", { className: "vp-versionTag" }, `v${PLUGIN_VERSION}`))),
          h("p", { className: "vp-intro" }, t("intro")),
          h("p", { className: "vp-hint" }, t("loading")));
      }

      const disabled = busy || !state?.writable;
      const effective = state?.value ?? {};
      const userConfig = state?.user ?? {};
      const hasDraft = (key) => Object.prototype.hasOwnProperty.call(fieldDrafts, key);
      const draftFor = (key) => fieldDrafts[key];
      const isUnset = (key) => hasDraft(key) && fieldDrafts[key] === UNSET_FIELD;
      const currentTextField = (key) => {
        if (hasDraft(key)) {
          const draft = fieldDrafts[key];
          if (draft === UNSET_FIELD || draft === null || draft === undefined) return "";
          return String(draft);
        }
        const value = effective[key];
        return typeof value === "string" || typeof value === "number" ? String(value) : "";
      };
      const currentListField = (key) => {
        if (hasDraft(key)) {
          const draft = fieldDrafts[key];
          if (draft === UNSET_FIELD || draft === null || draft === undefined) return "";
          return Array.isArray(draft) ? draft.join("\n") : String(draft);
        }
        return serializeList(effective[key]);
      };
      const currentPairField = (key, separator) => {
        if (hasDraft(key)) {
          const draft = fieldDrafts[key];
          if (draft === UNSET_FIELD || draft === null || draft === undefined) return "";
          return typeof draft === "object" && !Array.isArray(draft)
            ? serializePairs(draft, separator)
            : String(draft);
        }
        return serializePairs(effective[key], separator);
      };
      const currentBoolField = (key, fallback) => {
        if (hasDraft(key)) {
          const draft = fieldDrafts[key];
          if (draft === UNSET_FIELD || draft === null || draft === undefined) return fallback;
          return draft === true;
        }
        const value = effective[key];
        return typeof value === "boolean" ? value : fallback;
      };
      const currentArrayField = (key) => {
        if (hasDraft(key)) {
          const draft = fieldDrafts[key];
          if (draft === UNSET_FIELD || draft === null || draft === undefined) return [];
          return Array.isArray(draft) ? draft : parseListText(draft);
        }
        return Array.isArray(effective[key]) ? effective[key] : [];
      };
      const currentObjectField = (key) => {
        if (hasDraft(key)) {
          const draft = fieldDrafts[key];
          if (draft === UNSET_FIELD || draft === null || draft === undefined) return {};
          return typeof draft === "object" && !Array.isArray(draft) ? draft : {};
        }
        const value = effective[key];
        return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
      };
      const setField = (key, value) => setFieldDrafts((current) => ({ ...current, [key]: value }));
      const resetField = (key) => setField(key, UNSET_FIELD);
      const overridden = (key) => userConfig[key] !== undefined || hasDraft(key);
      const resetLink = (key) => overridden(key)
        ? h("button", { type: "button", className: "vp-resetLink", disabled, onClick: () => resetField(key) }, t("reset"))
        : null;
      const dirty = Object.keys(fieldDrafts).length > 0;

      const buildPatch = () => {
        const patch = {};
        for (const key of Object.keys(fieldDrafts)) {
          const draft = fieldDrafts[key];
          if (draft === UNSET_FIELD) {
            patch[key] = undefined;
            continue;
          }
          if (key === "visibleModels") {
            patch[key] = Array.isArray(draft) ? draft : parseListText(draft);
          } else if (["featuredModelsOnly", "sessionAffinity", "zdr", "disallowPromptTraining"].includes(key)) {
            patch[key] = draft === true;
          } else if (["contextWindow", "maxOutputTokens", "requestTimeoutMs", "streamIdleTimeoutMs"].includes(key)) {
            patch[key] = parseOptionalInt(draft);
          } else if (key === "modelNames") {
            const out = {};
            const source = typeof draft === "object" && draft !== null && !Array.isArray(draft) ? draft : {};
            for (const [modelId, name] of Object.entries(source)) {
              const clean = String(name ?? "").trim();
              if (clean !== "") out[modelId] = clean;
            }
            patch[key] = Object.keys(out).length === 0 ? undefined : out;
          } else if (key === "contextWindowOverrides") {
            const out = {};
            const source = typeof draft === "object" && draft !== null && !Array.isArray(draft) ? draft : {};
            for (const [modelId, value] of Object.entries(source)) {
              if (String(value ?? "").trim() === "") continue;
              out[modelId] = parsePositiveInt(value, t("invalidNumber"));
            }
            patch[key] = Object.keys(out).length === 0 ? undefined : out;
          } else if (key === "zdrOverrides") {
            let ids = [];
            if (Array.isArray(draft)) ids = draft;
            else if (typeof draft === "object" && draft !== null) ids = Object.entries(draft).filter(([, value]) => value === false).map(([modelId]) => modelId);
            patch[key] = ids.length === 0 ? undefined : Object.fromEntries(ids.map((modelId) => [modelId, false]));
          } else if (["providerOrder", "providerOnly", "reportingTags"].includes(key)) {
            patch[key] = parseListText(Array.isArray(draft) ? draft.join("\n") : draft);
          } else if (["apiBase", "providerSort", "caching", "reportingUser", "modelsCachePath"].includes(key)) {
            patch[key] = String(draft ?? "").trim() || undefined;
          } else {
            patch[key] = draft;
          }
        }
        return patch;
      };

      const saveAll = () => {
        let patch;
        try {
          patch = buildPatch();
        } catch (caught) {
          setError(errorText(caught));
          return;
        }
        void run(async () => {
          await api.saveFields(patch);
          setFieldDrafts({});
        }, t("settingsSaved"));
      };
      const discard = () => {
        setFieldDrafts({});
        setError("");
        setNotice("");
      };

      const activeValue = (() => {
        if (!state) return "";
        const active = state.activeAccount;
        if (active === "") return "";
        for (const account of state.accounts) {
          if (active === account.id || active === account.ref || active === account.label) return account.id;
        }
        return active;
      })();
      const showAccountSecretNote = state && !state.canRewriteAccounts;
      const catalogModels = Array.isArray(prices.report?.models) ? prices.report.models : [];
      const catalogById = new Map(catalogModels.map((model) => [model.id, model]));
      const visibleSelected = currentArrayField("visibleModels");
      const featuredOnly = currentBoolField("featuredModelsOnly", true);
      const displayRangeModels = (() => {
        if (visibleSelected.length > 0) {
          const selectedSet = new Set(visibleSelected);
          const rows = catalogModels.filter((model) => selectedSet.has(model.id));
          const stale = visibleSelected
            .filter((modelId) => !catalogById.has(modelId))
            .map((modelId) => ({ id: modelId, name: modelId, featured: false, stale: true }));
          return [...rows, ...stale];
        }
        if (featuredOnly) return catalogModels.filter((model) => model.featured);
        return catalogModels;
      })();
      const nameRows = Object.entries(currentObjectField("modelNames"));
      const nameModelsUsed = new Set(nameRows.map(([modelId]) => modelId));
      const nameAvailable = (displayRangeModels.length > 0 ? displayRangeModels : catalogModels)
        .filter((model) => !nameModelsUsed.has(model.id));
      const contextRows = Object.entries(currentObjectField("contextWindowOverrides"));
      const contextModelsUsed = new Set(contextRows.map(([modelId]) => modelId));
      const contextAvailable = (displayRangeModels.length > 0 ? displayRangeModels : catalogModels)
        .filter((model) => !contextModelsUsed.has(model.id));
      const zdrSelected = (() => {
        if (hasDraft("zdrOverrides")) {
          const draft = fieldDrafts.zdrOverrides;
          if (draft === UNSET_FIELD || draft === null || draft === undefined) return [];
          if (Array.isArray(draft)) return draft;
          if (typeof draft === "object") return Object.entries(draft).filter(([, value]) => value === false).map(([modelId]) => modelId);
          return [];
        }
        const value = effective.zdrOverrides;
        return typeof value === "object" && value !== null && !Array.isArray(value)
          ? Object.entries(value).filter(([, entry]) => entry === false).map(([modelId]) => modelId)
          : [];
      })();
      const modelLabel = (modelId) => {
        const model = catalogById.get(modelId);
        return model ? `${model.name} (${model.id})` : `${modelId} · ${t("modelStale")}`;
      };
      const accountSummary = `${state?.accounts?.length ?? 0} ${(state?.accounts?.length ?? 0) === 1 ? t("accountOne") : t("accountMany")}`;
      const featuredCount = catalogModels.filter((model) => model.featured).length;
      const modelSummary = visibleSelected.length > 0
        ? `${visibleSelected.length} ${t("inDisplayRange")}`
        : featuredOnly
          ? (featuredCount > 0 ? `${featuredCount} ${t("inDisplayRange")}` : t("featuredOnlySummary"))
          : (catalogModels.length > 0 ? `${catalogModels.length} ${t("inDisplayRange")}` : t("allModelsSummary"));
      const contextCustomized = ["contextWindow", "maxOutputTokens", "contextWindowOverrides"]
        .filter((key) => overridden(key)).length;
      const advancedCustomized = (() => {
        const keys = [
          "providerOrder", "providerOnly", "providerSort", "sessionAffinity", "caching",
          "reportingUser", "reportingTags", "zdr", "disallowPromptTraining", "zdrOverrides",
        ];
        let count = 0;
        for (const key of keys) {
          if (!overridden(key)) continue;
          if (key === "zdrOverrides") {
            const value = currentObjectField("zdrOverrides");
            count += Object.keys(value).filter((modelId) => value[modelId] === false).length || 1;
          } else {
            count += 1;
          }
        }
        return count;
      })();
      const contextSummary = contextCustomized > 0 ? `${contextCustomized} ${t("customized")}` : undefined;
      const advancedSummary = advancedCustomized > 0 ? `${advancedCustomized} ${t("customized")}` : undefined;

      const toggleFold = (group) => setFoldState((current) => {
        const next = { ...current, [group]: !current[group] };
        writeFoldState(next);
        return next;
      });
      const foldGroup = (id, title, summary, action, body) => {
        const titleId = `vp-group-${id}-title`;
        const bodyId = `vp-group-${id}-body`;
        const expanded = foldState[id] === true;
        return h("section", { className: "vp-group", key: id, "aria-labelledby": titleId },
          h("div", { className: "vp-groupHead" },
            h("h3", { className: "vp-groupHeading" },
              h("button", {
                type: "button", className: "vp-disclosure", "aria-expanded": expanded, "aria-controls": bodyId,
                onClick: () => toggleFold(id),
              },
                h("svg", {
                  className: expanded ? "vp-foldChevron" : "vp-foldChevron vp-foldChevronClosed",
                  width: 14, height: 14, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true",
                }, h("path", { d: "M4 6l4 4 4-4", stroke: "currentColor", strokeWidth: 1.4, strokeLinecap: "round", strokeLinejoin: "round" })),
                h("span", { id: titleId, className: "vp-groupTitle" }, title),
                summary ? h("span", { className: "vp-groupSummary" }, summary) : null)),
            action ?? null),
          h("div", { id: bodyId, className: id === "accounts" ? "vp-groupBody vp-accountGroupBody" : "vp-groupBody", hidden: !expanded }, body));
      };

      const settingRow = (title, control, options = {}) => h("div", { className: "vp-settingRow", key: options.key },
        h("div", { className: "vp-settingText" },
          h("div", { className: "vp-rowTitleLine" },
            h("span", { className: "vp-rowTitle" }, title)),
          options.description ? h("div", { className: "vp-rowDesc" }, options.description) : null,
          options.error ? h("div", { className: "vp-rowError" }, options.error) : null),
        h("div", { className: "vp-rowControl" }, control));

      const toggleRow = (key, labelKey, hintKey, fallback) => settingRow(
        t(labelKey),
        h("div", { className: "vp-rowControlGroup" },
          resetLink(key),
          h("input", {
            type: "checkbox", role: "switch", className: "vp-switch",
            checked: currentBoolField(key, fallback), disabled, "aria-label": t(labelKey),
            onChange: (event) => setField(key, event.target.checked),
          })),
        { key, description: hintKey ? t(hintKey) : undefined },
      );

      const textRow = (key, labelKey, placeholder) => settingRow(
        t(labelKey),
        h("div", { className: "vp-rowControlGroup" },
          resetLink(key),
          h("input", {
            className: "vp-fieldInput vp-fieldRowInput", type: "text",
            value: currentTextField(key), placeholder: placeholder ?? "", disabled,
            "aria-label": t(labelKey), onChange: (event) => setField(key, event.target.value),
          })),
        { key },
      );

      const wideTextRow = (key, labelKey, placeholder) => settingRow(
        t(labelKey),
        h("div", { className: "vp-rowControlGroup" },
          resetLink(key),
          h("input", {
            className: "vp-fieldInput vp-fieldWideInput", type: "text",
            value: currentTextField(key), placeholder: placeholder ?? "", disabled,
            "aria-label": t(labelKey), onChange: (event) => setField(key, event.target.value),
          })),
        { key },
      );

      const numberRow = (key, labelKey) => settingRow(
        t(labelKey),
        h("div", { className: "vp-rowControlGroup" },
          resetLink(key),
          h("input", {
            className: "vp-fieldInput vp-fieldRowInput vp-fieldInputNum", type: "text", inputMode: "numeric",
            value: currentTextField(key), disabled, "aria-label": t(labelKey),
            onChange: (event) => setField(key, event.target.value),
          })),
        { key },
      );

      const selectRow = (key, labelKey, options) => settingRow(
        t(labelKey),
        h("div", { className: "vp-rowControlGroup" },
          resetLink(key),
          h("select", {
            className: "vp-fieldInput vp-fieldRowInput", value: currentTextField(key), disabled,
            "aria-label": t(labelKey), onChange: (event) => setField(key, event.target.value),
          }, options.map(([value, key2]) => h("option", { key: value, value }, t(key2))))),
        { key },
      );

      const usageRow = (label, value, reset) => [
        h("div", { className: "vp-usageRow", key: `${label}-value` },
          h("span", { className: "vp-usageLabel" }, label),
          h("span", { className: "vp-usageValue" }, value)),
        reset ? h("div", { className: "vp-usageReset", key: `${label}-reset` }, `${t("resets")}${formatReset(reset)}`) : null,
      ];

      const renderUsage = (account) => {
        if (!account.configured) return h("p", { className: "vp-hint" }, t("usageNoKey"));
        if (credits.status === "loading" && credits.report === undefined && credits.error === undefined) {
          return h("p", { className: "vp-hint" }, t("usageLoading"));
        }
        const entry = credits.status === "ready"
          ? credits.report?.accounts?.find((candidate) => candidate.id === account.id)
          : undefined;
        if (entry?.error) return h("p", { className: "vp-hint" }, `${t("usageUnavailable")}${entry.error}`);
        const value = entry?.credits;
        if (!value) {
          if (credits.status === "error") return h("p", { className: "vp-hint" }, `${t("usageUnavailable")}${credits.error}`);
          return null;
        }
        const hasPass = value.tokenPass !== null;
        const window = hasPass ? value.tokenPass.window : null;
        const windowRatio = window === null || window === undefined
          ? null
          : (() => {
              const used = Number(window.used);
              const limit = Number(window.limit);
              return Number.isFinite(used) && Number.isFinite(limit) && limit > 0
                ? Math.min(1, Math.max(0, used / limit))
                : null;
            })();
        return h("div", { className: "vp-usageSurface" },
          h("div", { className: hasPass ? "vp-usageHero" : "vp-usageHero vp-usageHeroSingle" },
            h("div", { className: "vp-usageCol" },
              h("span", { className: "vp-usageLabel" }, t("tokenPassRemaining")),
              hasPass
                ? h("span", { className: "vp-usageBig" }, formatAmount(value.tokenPass.remaining))
                : h("span", { className: "vp-usageHint" }, t("tokenPassInactive")),
              hasPass && value.tokenPass.resetsAt
                ? h("span", { className: "vp-usageReset" }, `${t("resets")}${formatReset(value.tokenPass.resetsAt)}`)
                : null),
            h("div", { className: "vp-usageCol" },
              h("span", { className: "vp-usageLabel" }, t("gatewayBalance")),
              h("span", { className: "vp-usageBig" }, formatAmount(value.balance)),
              h("span", { className: "vp-usageReset" }, `${t("gatewayTotalUsed")} ${formatAmount(value.totalUsed)}`))),
          window !== null && window !== undefined
            ? h("div", { className: "vp-window", key: "window" },
                h("div", { className: "vp-usageRow" },
                  h("span", { className: "vp-usageLabel" }, t("windowTitle")),
                  h("span", { className: "vp-usageValue" }, `${formatAmount(window.used)} / ${formatAmount(window.limit)}`)),
                windowRatio !== null
                  ? h("div", {
                      className: "vp-windowBar", role: "progressbar", "aria-valuemin": 0, "aria-valuemax": 100,
                      "aria-valuenow": Math.round(windowRatio * 100), "aria-label": t("windowTitle"),
                    }, h("div", { className: "vp-windowFill", style: { width: `${windowRatio * 100}%` } }))
                  : null,
                window.startedAt || window.resetsAt
                  ? h("div", { className: "vp-windowMeta" },
                      window.startedAt ? h("span", null, `${t("windowStarted")}${formatReset(window.startedAt)}`) : null,
                      window.resetsAt ? h("span", null, `${t("resets")}${formatReset(window.resetsAt)}`) : null)
                  : null)
            : null);
      };

      const renderAccount = (account) => {
        const keyDraft = keyDrafts[account.key] ?? "";
        const sourceLabel = account.source === "env" ? t("sourceEnv") : account.source === "file" ? t("sourceFile") : (account.source ?? "");
        return h("div", { className: `vp-accountItem${account.configured ? "" : " vp-accountItemMissing"}`, key: account.key },
          h("div", { className: "vp-accountHead" },
            h("span", { className: `vp-statusDot${account.configured ? " vp-statusDotOk" : ""}`, "aria-hidden": "true" }),
            h("span", { className: "vp-accountName" }, account.index < 0 ? t("defaultAccount") : account.label),
            account.ref !== "" ? h("span", { className: "vp-accountRef" }, account.ref) : null,
            h("span", { className: "vp-accountTags" },
              account.index < 0 ? h("span", { className: "vp-tag" }, t("defaultAccountTag")) : null,
              h("span", { className: `vp-tag${account.configured ? " vp-tagOk" : ""}` }, account.configured ? t("configured") : t("missing")),
              sourceLabel !== "" ? h("span", { className: "vp-tag vp-tagMuted" }, sourceLabel) : null)),
          renderUsage(account),
          h("details", { className: "vp-accountDetails" },
            h("summary", { className: "vp-accountDetailsSummary" }, t("accountSettings")),
            h("div", { className: "vp-accountFields" },
              account.index >= 0
                ? h("div", { className: "vp-field" },
                    h("span", { className: "vp-fieldLabel" }, t("label")),
                    h("div", { className: "vp-row" },
                      h("input", {
                        className: "vp-fieldInput", type: "text", value: labelDrafts[account.index] ?? account.label,
                        "aria-label": t("label"), disabled,
                        onChange: (event) => {
                          const value = event.target.value;
                          setLabelDrafts((current) => ({ ...current, [account.index]: value }));
                        },
                      }),
                      h("button", {
                        type: "button", className: "vp-btn", disabled: disabled || (labelDrafts[account.index] ?? account.label) === account.label,
                        onClick: () => { void run(() => api.renameAccount(account.index, labelDrafts[account.index] ?? account.label), t("labelSaved")); },
                      }, t("saveLabel"))))
                : null,
              account.literal
                ? h("p", { className: "vp-note" }, t("literalNote"))
                : h("div", { className: "vp-field" },
                    h("span", { className: "vp-fieldLabel" }, t("keyLabel")),
                    h("div", { className: "vp-row" },
                      h("input", {
                        className: "vp-fieldInput", type: "password", autoComplete: "off", value: keyDraft,
                        placeholder: account.configured ? "••••••••" : t("keyPlaceholder"),
                        "aria-label": t("keyLabel"), disabled: disabled || account.writable === false,
                        onChange: (event) => {
                          const value = event.target.value;
                          setKeyDrafts((current) => ({ ...current, [account.key]: value }));
                        },
                      }),
                      h("button", {
                        type: "button", className: "vp-btn vp-btnPrimary", disabled: disabled || account.writable === false || keyDraft.trim() === "",
                        onClick: () => { void run(async () => { await api.saveKey(account.ref, keyDraft); setKeyDrafts((current) => ({ ...current, [account.key]: "" })); }, t("keySaved")); },
                      }, t("saveKey")),
                      account.configured && account.ref !== ""
                        ? h("button", {
                            type: "button", className: "vp-btn", disabled: disabled || account.writable === false,
                            onClick: () => {
                              if (typeof window !== "undefined" && !window.confirm(`${t("clearConfirm")}${account.ref}?`)) return;
                              void run(() => api.clearKey(account.ref), t("keyCleared"));
                            },
                          }, t("clearKey"))
                        : null)),
              account.index >= 0
                ? h("div", { className: "vp-row" },
                    h("button", {
                      type: "button", className: "vp-btn vp-btnDanger", disabled,
                      onClick: () => {
                        if (typeof window !== "undefined" && !window.confirm(t("removeConfirm"))) return;
                        void run(() => api.removeAccount(account.index, account.ref, account.label), t("accountRemoved"));
                      },
                    }, t("remove")))
                : null)));
      };

      const modelRows = (kind, rows) => {
        const entries = rows.map(([modelId, value]) => {
          const currentOption = h("option", { key: modelId, value: modelId }, modelLabel(modelId));
          const available = (kind === "modelNames" ? nameAvailable : contextAvailable)
            .filter((model) => model.id !== modelId)
            .map((model) => h("option", { key: model.id, value: model.id }, `${model.name} (${model.id})`));
          return h("div", { className: "vp-modelEntry", key: modelId },
            h("select", {
              className: "vp-fieldInput vp-modelSelect", value: modelId, disabled,
              "aria-label": kind === "modelNames" ? t("nameModel") : t("contextOverrideModel"),
              onChange: (event) => {
                const nextId = event.target.value;
                if (nextId === "" || nextId === modelId) return;
                const source = currentObjectField(kind === "modelNames" ? "modelNames" : "contextWindowOverrides");
                if (Object.prototype.hasOwnProperty.call(source, nextId)) return;
                const out = {};
                for (const [entryId, entryValue] of Object.entries(source)) out[entryId === modelId ? nextId : entryId] = entryValue;
                setField(kind === "modelNames" ? "modelNames" : "contextWindowOverrides", out);
              },
            }, currentOption, available),
            h("input", {
              className: kind === "contextWindowOverrides" ? "vp-fieldInput vp-fieldInputNum" : "vp-fieldInput",
              type: "text", inputMode: kind === "contextWindowOverrides" ? "numeric" : undefined,
              value: String(value ?? ""), disabled,
              "aria-label": kind === "modelNames" ? t("nameValue") : t("contextOverrideValue"),
              placeholder: kind === "modelNames" ? "" : t("tokens"),
              onChange: (event) => {
                const fieldKey = kind === "modelNames" ? "modelNames" : "contextWindowOverrides";
                setField(fieldKey, { ...currentObjectField(fieldKey), [modelId]: event.target.value });
              },
            }),
            h("button", {
              type: "button", className: "vp-iconButton vp-iconButtonDanger", disabled,
              "aria-label": kind === "modelNames" ? t("removeName") : t("contextOverrideRemove"),
              onClick: () => {
                const fieldKey = kind === "modelNames" ? "modelNames" : "contextWindowOverrides";
                const next = { ...currentObjectField(fieldKey) };
                delete next[modelId];
                setField(fieldKey, next);
              },
            }, TrashIcon()));
        });
        return h("div", { className: "vp-listRows" }, entries);
      };

      const addRow = (kind) => {
        const fieldKey = kind === "modelNames" ? "modelNames" : "contextWindowOverrides";
        const available = kind === "modelNames" ? nameAvailable : contextAvailable;
        const candidate = available[0] ?? (catalogModels.find((model) => !(kind === "modelNames" ? nameModelsUsed : contextModelsUsed).has(model.id)));
        if (!candidate) return;
        setField(fieldKey, { ...currentObjectField(fieldKey), [candidate.id]: "" });
      };

      const listHead = (title, count, addLabel, addDisabled, onAdd) => h("div", { className: "vp-listHead" },
        h("span", { className: "vp-listTitle" }, title),
        h("span", { className: "vp-listCount" }, `${count} ${count === 1 ? t("itemOne") : t("itemMany")}`),
        h("button", { type: "button", className: "vp-linkButton vp-listAdd", disabled: disabled || addDisabled, onClick: onAdd }, `+ ${addLabel}`));

      const priceRows = (() => {
        const report = prices.report;
        if (!report || !Array.isArray(report.models)) return [];
        const selectedSet = new Set(visibleSelected);
        let rows = report.models.filter((row) => (visibleSelected.length > 0 ? selectedSet.has(row.id) : row.featured));
        if (rows.length === 0) rows = report.models.slice(0, 12);
        return rows.slice(0, 20);
      })();
      const priceDetails = h("details", { className: "vp-priceDetails" },
        h("summary", null, t("pricesTitle")),
        prices.status === "loading" && !prices.report
          ? h("p", { className: "vp-hint" }, t("pricesLoading"))
          : prices.status === "error" && !prices.report
            ? h("p", { className: "vp-hint" }, `${t("pricesUnavailable")}${prices.error ? ` ${prices.error}` : ""}`)
            : priceRows.length === 0
              ? h("p", { className: "vp-hint" }, t("pricesUnavailable"))
              : h("div", { className: "vp-priceBlock" },
                  h("div", { className: "vp-priceRows" }, priceRows.map((row) => h("div", { className: "vp-priceRow", key: row.id },
                    h("span", { className: "vp-priceName" }, row.name),
                    h("span", { className: "vp-priceId" }, row.id),
                    h("span", { className: "vp-priceValue" },
                      `${t("priceInput")} ${formatPerMillion(row.input)} · ${t("priceOutput")} ${formatPerMillion(row.output)}`,
                      row.inputCacheRead !== undefined ? ` · ${t("priceCacheRead")} ${formatPerMillion(row.inputCacheRead)}` : "",
                      row.variesByProvider ? ` · ${t("priceVaries")}` : "",
                      row.inputTiers || row.outputTiers ? ` · ${t("priceTiered")}` : "")))),
                  h("p", { className: "vp-hint" }, t("pricesNote"))));

      const accountsBody = [
        settingRow(t("activeTitle"),
          h("select", {
            className: "vp-fieldInput vp-selectWide", value: activeValue, disabled, "aria-label": t("activeTitle"),
            onChange: (event) => { void run(() => api.setActiveAccount(event.target.value), t("activeSaved")); },
          },
            h("option", { value: "" }, t("automatic")),
            state?.accounts?.map((account) => h("option", { key: account.id, value: account.id }, account.index < 0 ? t("defaultAccount") : account.label))),
          { key: "active-account", description: t("activeHint") }),
        h("div", { className: "vp-accountList" }, (state?.accounts ?? []).map(renderAccount)),
        state?.accounts?.length <= 1 ? h("p", { className: "vp-hint" }, t("noAccounts")) : null,
        h("p", { className: "vp-hint" }, `${t("usageNote")} ${t("usageAllowanceHint")}`),
        h("div", { className: "vp-accountActions" },
          h("button", { type: "button", className: "vp-linkButton", disabled, onClick: () => setAdding((current) => !current) },
            adding ? t("cancel") : t("addTitle"))),
        adding ? h("div", { className: "vp-panel" },
          h("div", { className: "vp-panelTitle" }, t("addTitle")),
          h("p", { className: "vp-hint" }, t("addHint")),
          h("div", { className: "vp-field" },
            h("span", { className: "vp-fieldLabel" }, t("label")),
            h("input", {
              className: "vp-fieldInput", type: "text", value: addLabel, placeholder: t("labelPlaceholder"), "aria-label": t("label"), disabled,
              onChange: (event) => { setAddLabel(event.target.value); },
            })),
          h("div", { className: "vp-field" },
            h("span", { className: "vp-fieldLabel" }, t("keyLabel")),
            h("input", {
              className: "vp-fieldInput", type: "password", autoComplete: "off", value: addKey, placeholder: t("keyPlaceholder"), "aria-label": t("keyLabel"), disabled,
              onChange: (event) => { setAddKey(event.target.value); },
            })),
          h("div", { className: "vp-row" },
            h("button", {
              type: "button", className: "vp-btn vp-btnPrimary", disabled: disabled || addKey.trim() === "",
              onClick: () => { void run(async () => { await api.addAccount(addLabel, addKey); setAddLabel(""); setAddKey(""); setAdding(false); }, t("accountAdded")); },
            }, t("add")),
            h("button", { type: "button", className: "vp-btn", disabled, onClick: () => setAdding(false) }, t("cancel")))) : null,
        h("p", { className: "vp-footerNote" }, t("noSignIn")),
      ];

      const modelsBody = [
        toggleRow("featuredModelsOnly", "featuredOnly", "hideOutOfPlanHint", true),
        settingRow(t("customDisplayRange"),
          h("div", { className: "vp-rowControlGroup" },
            visibleSelected.length > 0
              ? h("button", { type: "button", className: "vp-linkButton", disabled, onClick: () => setField("visibleModels", []) }, t("showAll"))
              : null,
            h(VercelModelPicker, {
              t, id: "vp-visible-models", selected: visibleSelected, catalog: catalogModels,
              disabled: disabled || catalogModels.length === 0, placeholder: t("modelPickerPlaceholder"),
              featuredOnly, onSelect: (ids) => setField("visibleModels", ids),
            })),
          { key: "display-range", description: catalogModels.length === 0 && prices.status === "error" ? t("modelPickerUnavailable") : t("customDisplayRangeHint") }),
        h("div", { className: "vp-listBlock", key: "names" },
          listHead(t("customDisplayNames"), nameRows.length, t("addName"), nameAvailable.length === 0, () => addRow("modelNames")),
          nameRows.length === 0
            ? h("p", { className: "vp-listHint" }, t("modelNamesEmpty"))
            : [h("div", { className: "vp-listCols" },
                h("span", { className: "vp-listColName" }, t("nameModel")),
                h("span", { className: "vp-listColValue" }, t("nameValue")),
                h("span", { "aria-hidden": "true" })),
              modelRows("modelNames", nameRows)]),
        priceDetails,
      ];

      const contextBody = [
        numberRow("contextWindow", "contextWindow"),
        h("div", { className: "vp-listBlock", key: "context-overrides" },
          listHead(t("contextOverridesTitle"), contextRows.length, t("contextOverrideAdd"), contextAvailable.length === 0, () => addRow("contextWindowOverrides")),
          contextRows.length === 0
            ? h("p", { className: "vp-listHint" }, t("contextOverridesEmpty"))
            : [h("div", { className: "vp-listCols" },
                h("span", { className: "vp-listColName" }, t("contextOverrideModel")),
                h("span", { className: "vp-listColValue" }, t("contextOverrideValue")),
                h("span", { "aria-hidden": "true" })),
              modelRows("contextWindowOverrides", contextRows)]),
        numberRow("maxOutputTokens", "maxOutputTokens"),
      ];

      const advancedBody = [
        wideTextRow("providerOrder", "providerOrder", t("providerPlaceholder")),
        wideTextRow("providerOnly", "providerOnly", t("providerPlaceholder")),
        selectRow("providerSort", "providerSort", [
          ["", "providerSortDefault"],
          ["cost", "sortCost"],
          ["ttft", "sortTtft"],
          ["tps", "sortTps"],
        ]),
        toggleRow("sessionAffinity", "sessionAffinity", undefined, true),
        selectRow("caching", "caching", [
          ["", "cachingDefault"],
          ["auto", "cachingAuto"],
        ]),
        wideTextRow("reportingUser", "reportingUser", ""),
        wideTextRow("reportingTags", "reportingTags", "tag1, tag2"),
        toggleRow("zdr", "zdr", undefined, false),
        settingRow(t("zdrOverridesTitle"),
          h("div", { className: "vp-rowControlGroup" },
            resetLink("zdrOverrides"),
            h(VercelModelPicker, {
              t, id: "vp-zdr-exceptions", selected: zdrSelected, catalog: catalogModels,
              disabled: disabled || catalogModels.length === 0, placeholder: t("zdrPickerPlaceholder"),
              onSelect: (ids) => setField("zdrOverrides", Object.fromEntries(ids.map((modelId) => [modelId, false]))),
            })),
          { key: "zdr-overrides", description: t("zdrOverridesHint") }),
        toggleRow("disallowPromptTraining", "disallowPromptTraining", undefined, false),
      ];

      return h("section", { className: "vp-settings", "aria-label": t("title") },
        h("div", { className: "vp-header" },
          h("div", { className: "vp-titleRow" },
            h("h2", { className: "vp-title" }, t("title")),
            h("span", { className: "vp-versionTag" }, `v${PLUGIN_VERSION}`))),
        h("p", { className: "vp-intro" }, t("intro")),
        error !== "" ? h("p", { className: "vp-message vp-error", role: "alert" }, error) : null,
        notice !== "" ? h("p", { className: "vp-message vp-notice", role: "status" }, notice) : null,
        state && !state.writable ? h("p", { className: "vp-message vp-error" }, t("readonly")) : null,
        showAccountSecretNote ? h("p", { className: "vp-note" }, t("accountSecretNote")) : null,
        state !== null ? h("div", { className: "vp-groups" },
          foldGroup("accounts", t("accountsTitle"), accountSummary,
            h("button", { type: "button", className: "vp-ghostButton", disabled: busy, onClick: () => { void run(async () => undefined, ""); } },
              RefreshIcon(), h("span", null, t("refresh"))),
            accountsBody),
          foldGroup("models", t("modelDisplay"), modelSummary, null, modelsBody),
          foldGroup("context", t("contextTitle"), contextSummary, null, contextBody),
          foldGroup("advanced", t("advancedTitle"), advancedSummary, null, advancedBody)) : null,
        dirty ? h("div", { className: "vp-saveFooter" },
          h("div", { className: "vp-saveStatus" },
            h("p", { className: "vp-saveText" }, t("unsavedChanges"))),
          h("div", { className: "vp-saveActions" },
            h("button", { type: "button", className: "vp-btn", disabled: busy, onClick: discard }, t("discard")),
            h("button", { type: "button", className: "vp-btn vp-btnPrimary", disabled: busy, onClick: saveAll }, busy ? t("saving") : t("save")))) : null);
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register("settings.vercel", { en: EN, zh: ZH }), "dsh-vercel-token-pass: settings copy");
      ctx.effect(() => injectCss("dsh-vercel-token-pass/styles", CSS), "dsh-vercel-token-pass: styles");
      ctx.inject(["remote.settings", "remote.credentials"], (remoteCtx) => {
        let usageNamespace;
        let usageMountError = "";
        remoteCtx.effect(() => {
          if (typeof remoteCtx.remote.$mount !== "function") {
            usageMountError = "The client remote service cannot mount plugin namespaces.";
            return undefined;
          }
          let cancelled = false;
          let unmount;
          remoteCtx.remote.$mount(CREDITS_REMOTE_CONTRIBUTION).then((dispose) => {
            if (cancelled) {
              dispose();
              return;
            }
            unmount = dispose;
            remoteCtx.inject(["remote.vercel"], (namespaceCtx) => {
              const namespace = namespaceCtx.remote.vercel;
              usageNamespace = namespace;
              namespaceCtx.effect(() => () => {
                if (usageNamespace === namespace) usageNamespace = undefined;
              }, "dsh-vercel-token-pass: usage namespace");
            });
          }, (error) => {
            usageMountError = errorText(error);
          });
          return () => {
            cancelled = true;
            usageNamespace = undefined;
            if (unmount !== undefined) unmount();
          };
        }, "dsh-vercel-token-pass: usage remote");
        const api = createApi(
          remoteCtx.remote.settings,
          remoteCtx.remote.credentials,
          () => usageNamespace,
          () => usageMountError,
        );
        if (readSettingsCache().state === undefined) {
          void api.load().then((next) => {
            writeSettingsCache({ state: cacheableState(next) });
          }).catch(() => {
            // The settings page reports load failures on demand.
          });
        }
        ctx.slots.inject("settings.section", () => ctx.slots.register({
          name: "settings.section",
          id: "vercel",
          order: 13,
          label: () => ctx.locale.bind("settings.vercel")("nav"),
          locale: "settings.vercel",
          inject: () => ({ api }),
        }, VercelSettingsPage));
        ctx.slots.inject("settings.section.icon", () => ctx.slots.register({
          name: "settings.section.icon",
          id: "vercel",
        }, VercelNavGlyph));
        const openVercelSettings = () => {
          try {
            const entries = ctx.slots.entries?.("sidebar.settings") ?? [];
            for (const entry of entries) {
              const rawStore = entry?.store;
              const create = (typeof rawStore === "function" ? rawStore() : rawStore)?.create;
              if (typeof create !== "function") continue;
              const instance = create();
              if (typeof instance?.actions?.openSection === "function") {
                instance.actions.openSection("vercel");
                return true;
              }
            }
          } catch {
            // The sidebar card still renders its live figures without navigation.
          }
          return false;
        };
        try {
          ctx.slots.inject("sidebar.footer.action", () => ctx.slots.register({
            name: "sidebar.footer.action",
            id: "vercel-token-pass",
            order: 2,
            locale: "settings.vercel",
            inject: () => ({ api, openSettings: openVercelSettings }),
          }, VercelSidebarCard));
        } catch (error) {
          console.error("[dsh-vercel-token-pass] could not register the sidebar usage card:", error);
        }
      });
    }

    return { inject: ["slots", "locale", "remote"], apply };
  },
});
