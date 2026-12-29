window.__ModuleLoader__.load({
  id: "dsh-vercel-token-pass",
  factory(require) {
    const React = require("react");
    const h = React.createElement;
    const { useCallback, useEffect, useRef, useState } = React;

    const SETTINGS_NS = "llm-vercel";
    const DEFAULT_REF = "AI_GATEWAY_API_KEY";
    const REF_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
    const EN = {
      nav: "Vercel AI Gateway",
      title: "Vercel AI Gateway",
      intro: "Configure Vercel AI Gateway / Token Pass API keys. Keys are stored in the local DSH credential store and are never shown again.",
      noSignIn: "Browser sign-in is not supported. Create an API key in the Vercel dashboard and paste it here.",
      loading: "Loading provider settings…",
      refresh: "Refresh",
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
      add: "Add account",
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
    };
    const ZH = {
      nav: "Vercel AI Gateway",
      title: "Vercel AI Gateway",
      intro: "配置 Vercel AI Gateway / Token Pass API 密钥。密钥保存在本机 DSH 凭据存储中，保存后不会再次显示。",
      noSignIn: "不支持浏览器登录。请在 Vercel 控制台创建 API 密钥并粘贴到此处。",
      loading: "正在加载提供商设置…",
      refresh: "刷新",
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
      add: "添加账户",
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
    };

    const CSS = `
.vp-settings{max-width:720px;display:flex;flex-direction:column;gap:14px;color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px}
.vp-header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.vp-title{margin:0;font-size:16px;font-weight:500;line-height:24px;letter-spacing:-.01em}
.vp-intro,.vp-hint,.vp-note{margin:6px 0 0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px}
.vp-card{display:flex;flex-direction:column;gap:10px;padding:14px;border:.5px solid var(--dsw-alias-border-l4);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}
.vp-cardHead{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.vp-accountLabel{font-weight:500;font-size:13px}
.vp-ref{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:var(--dsw-alias-label-tertiary)}
.vp-badge{margin-left:auto;padding:1px 7px;border-radius:999px;font-size:11px;line-height:16px;border:.5px solid var(--dsw-alias-border-l4);color:var(--dsw-alias-label-tertiary)}
.vp-badgeOk{color:var(--dsw-alias-state-success-primary,#2f9e44);border-color:var(--dsw-alias-state-success-primary,#2f9e44)}
.vp-field{display:flex;flex-direction:column;gap:5px}
.vp-fieldLabel{font-size:12px;color:var(--dsw-alias-label-secondary,var(--dsw-alias-label-tertiary))}
.vp-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.vp-input{box-sizing:border-box;flex:1;min-width:180px;height:32px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l4);border-radius:10px;background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary);font:inherit;font-size:13px}
.vp-input:focus-visible{border-color:var(--dsw-alias-state-business-primary);outline:none}
.vp-input:disabled{opacity:.5}
.vp-btn{height:30px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l4);border-radius:9px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer}
.vp-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-layer-1))}
.vp-btn:disabled{opacity:.45;cursor:default}
.vp-btnPrimary{border-color:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-state-business-primary)}
.vp-btnDanger{color:var(--dsw-alias-state-error-primary)}
.vp-message{margin:0;padding:8px 10px;border-radius:9px;border:.5px solid var(--dsw-alias-border-l4);font-size:12px;line-height:18px}
.vp-error{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}
.vp-notice{border-color:var(--dsw-alias-state-success-primary,#2f9e44);color:var(--dsw-alias-state-success-primary,#2f9e44)}
.vp-select{height:32px;padding:0 8px;border:.5px solid var(--dsw-alias-border-l4);border-radius:10px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;min-width:180px}
.vp-group{display:flex;flex-direction:column;gap:8px}
.vp-add{display:flex;flex-direction:column;gap:10px}
.vp-footerNote{color:var(--dsw-alias-label-tertiary);font-size:12px}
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
    function createApi(settingsRemote, credentialsRemote) {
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
      return { load, saveKey, clearKey, addAccount, renameAccount, removeAccount, setActiveAccount };
    }

    function VercelNavGlyph({ size = 16 }) {
      return h("svg", { width: size, height: size, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true", style: { flex: "none" } },
        h("path", { d: "M8 2.5 14.2 13H1.8L8 2.5Z", stroke: "currentColor", strokeWidth: 1.3, strokeLinejoin: "round" }));
    }

    function VercelSettingsPage(props) {
      const t = props.t;
      const api = props.api;
      const [state, setState] = useState(null);
      const [loading, setLoading] = useState(true);
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState("");
      const [notice, setNotice] = useState("");
      const [keyDrafts, setKeyDrafts] = useState({});
      const [labelDrafts, setLabelDrafts] = useState({});
      const [addLabel, setAddLabel] = useState("");
      const [addKey, setAddKey] = useState("");
      const alive = useRef(true);
      const refresh = useCallback(async () => {
        try {
          const next = await api.load();
          if (!alive.current) return;
          setState(next);
          setError("");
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
          h("style", null, CSS),
          h("p", { className: "vp-hint" }, t("loading")));
      }
      const disabled = busy || !state?.writable;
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
      const renderAccount = (account) => {
        const keyDraft = keyDrafts[account.key] ?? "";
        return h("div", { className: "vp-card", key: account.key },
          h("div", { className: "vp-cardHead" },
            h("span", { className: "vp-accountLabel" }, account.index < 0 ? t("defaultAccount") : account.label),
            account.ref !== "" ? h("span", { className: "vp-ref" }, account.ref) : null,
            h("span", { className: `vp-badge${account.configured ? " vp-badgeOk" : ""}` }, account.configured ? t("configured") : t("missing"))),
          account.index >= 0
            ? h("div", { className: "vp-field" },
                h("span", { className: "vp-fieldLabel" }, t("label")),
                h("div", { className: "vp-row" },
                  h("input", {
                    className: "vp-input", type: "text", value: labelDrafts[account.index] ?? account.label,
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
                    className: "vp-input", type: "password", autoComplete: "off", value: keyDraft,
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
          account.source !== ""
            ? h("p", { className: "vp-hint" }, account.source === "env" ? t("sourceEnv") : account.source === "file" ? t("sourceFile") : account.source)
            : null,
          account.index >= 0
            ? h("div", { className: "vp-row" },
                h("button", {
                  type: "button", className: "vp-btn vp-btnDanger", disabled: disabled,
                  onClick: () => {
                    if (typeof window !== "undefined" && !window.confirm(t("removeConfirm"))) return;
                    void run(() => api.removeAccount(account.index, account.ref, account.label), t("accountRemoved"));
                  },
                }, t("remove")))
            : null);
      };
      return h("section", { className: "vp-settings", "aria-label": t("title") },
        h("style", null, CSS),
        h("div", { className: "vp-header" },
          h("div", null,
            h("h2", { className: "vp-title" }, t("title")),
            h("p", { className: "vp-intro" }, t("intro")),
            h("p", { className: "vp-hint" }, t("noSignIn"))),
          h("button", { type: "button", className: "vp-btn", disabled: busy, onClick: () => { void run(async () => undefined, ""); } }, t("refresh"))),
        error !== "" ? h("p", { className: "vp-message vp-error", role: "alert" }, error) : null,
        notice !== "" ? h("p", { className: "vp-message vp-notice", role: "status" }, notice) : null,
        state && !state.writable ? h("p", { className: "vp-message vp-error" }, t("readonly")) : null,
        showAccountSecretNote ? h("p", { className: "vp-note" }, t("accountSecretNote")) : null,
        state !== null ? h("div", { className: "vp-group" },
          h("div", { className: "vp-card" },
            h("div", { className: "vp-cardHead" }, h("span", { className: "vp-accountLabel" }, t("activeTitle"))),
            h("select", {
              className: "vp-select", value: activeValue, disabled, "aria-label": t("activeTitle"),
              onChange: (event) => { void run(() => api.setActiveAccount(event.target.value), t("activeSaved")); },
            },
              h("option", { value: "" }, t("automatic")),
              state.accounts.map((account) => h("option", { key: account.id, value: account.id }, account.index < 0 ? t("defaultAccount") : account.label))),
            h("p", { className: "vp-hint" }, t("activeHint"))),
          state.accounts.map(renderAccount),
          state.accounts.length <= 1 ? h("p", { className: "vp-hint" }, t("noAccounts")) : null,
          h("div", { className: "vp-card" },
            h("div", { className: "vp-cardHead" }, h("span", { className: "vp-accountLabel" }, t("addTitle"))),
            h("p", { className: "vp-hint" }, t("addHint")),
            h("div", { className: "vp-add" },
              h("div", { className: "vp-field" },
                h("span", { className: "vp-fieldLabel" }, t("label")),
                h("input", {
                  className: "vp-input", type: "text", value: addLabel, placeholder: t("labelPlaceholder"), "aria-label": t("label"), disabled,
                  onChange: (event) => { setAddLabel(event.target.value); },
                })),
              h("div", { className: "vp-field" },
                h("span", { className: "vp-fieldLabel" }, t("keyLabel")),
                h("input", {
                  className: "vp-input", type: "password", autoComplete: "off", value: addKey, placeholder: t("keyPlaceholder"), "aria-label": t("keyLabel"), disabled,
                  onChange: (event) => { setAddKey(event.target.value); },
                })),
              h("div", { className: "vp-row" },
                h("button", {
                  type: "button", className: "vp-btn vp-btnPrimary", disabled: disabled || addKey.trim() === "",
                  onClick: () => { void run(async () => { await api.addAccount(addLabel, addKey); setAddLabel(""); setAddKey(""); }, t("accountAdded")); },
                }, t("add"))))),
          h("p", { className: "vp-footerNote" }, t("noSignIn"))) : null);
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register("settings.vercel", { en: EN, zh: ZH }), "dsh-vercel-token-pass: settings copy");
      ctx.inject(["remote.settings", "remote.credentials"], (remoteCtx) => {
        const api = createApi(remoteCtx.remote.settings, remoteCtx.remote.credentials);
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
      });
    }

    return { inject: ["slots", "locale", "remote"], apply };
  },
});
