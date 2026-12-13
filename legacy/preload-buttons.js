// agy-toolbar-buttons v1 -- appended to azure-orbit customPreload.js (before sourceMappingURL).
// Injects external-plugin buttons into the composer bottom toolbar (left of the model picker).
// Clicking a button opens that plugin local panel in an in-app floating overlay.
// To add a button: push an entry into AGY_EXT_BUTTONS.
window.addEventListener('DOMContentLoaded', () => {
    const AGY_EXT_BUTTONS = [
        // urls: tried in order; first one answering /api/state wins (18797 = hook-spawned instance, 18796 = host sidecar default)
        { id: 'auto-continue', label: '\u21BB', title: 'Auto Continue \u63a7\u5236\u53f0', urls: ['http://127.0.0.1:18797/', 'http://127.0.0.1:18796/'], width: 520, height: 640 },
    ];
    const ready = () => { if (document.readyState === 'loading') return false; return true; };
    if (!ready())
        return;
    const isVisible = (node) => {
        if (!node.isConnected)
            return false;
        for (let n = node; n; n = n.parentElement) {
            if (n.hidden || n.getAttribute('aria-hidden') === 'true')
                return false;
            const s = window.getComputedStyle(n);
            if (s.display === 'none' || s.visibility === 'hidden')
                return false;
        }
        return true;
    };
    const MODEL_RE = /\b(medium|high|low|auto|fast|minimal|max|thinking|none|quick|xhigh)\b\s*$/i;
    const NAME_RE = /^\s*(glim|gemini|claude|gpt|o[134]\b|deepseek|qwen|kimi|glm|grok|mistral|llama|moonshot)/i;
    function findModelTrigger() {
        const skip = '[role="menu"],[role="listbox"],[role="dialog"],#agy-modal-overlay,#agy-ext-panel';
        for (const btn of Array.from(document.querySelectorAll('button'))) {
            if (btn.closest(skip) || btn.hasAttribute('data-agy-ext-btn'))
                continue;
            const text = (btn.textContent || '').trim();
            if (!text || text.length > 60 || !(MODEL_RE.test(text) || NAME_RE.test(text)))
                continue;
            if (!isVisible(btn))
                continue;
            const parent = btn.parentElement;
            if (!parent || parent.querySelectorAll('button').length < 2)
                continue;
            return btn;
        }
        return null;
    }
    function style(node, css) { Object.assign(node.style, css); return node; }
    const BTN_CSS = {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto',
        width: '28px', height: '28px', margin: '0 2px', borderRadius: '8px', border: '1px solid rgba(128,128,128,.35)',
        background: 'rgba(128,128,128,.12)', color: 'inherit', fontSize: '15px', lineHeight: '1', cursor: 'pointer', padding: '0',
        transition: 'background .15s', fontFamily: 'system-ui, "Microsoft YaHei", sans-serif',
    };
    let panel = null;
    function closePanel() { if (panel) { panel.remove(); panel = null; } }
    function openPanel(cfg) {
        if (panel) { panel.remove(); panel = null; }
        const root = document.createElement('div');
        root.id = 'agy-ext-panel';
        root.setAttribute('data-agy-ext-panel', cfg.id);
        style(root, {
            position: 'fixed', right: '16px', bottom: '16px', width: `${cfg.width}px`, height: `${cfg.height}px`, zIndex: '2147483000',
            display: 'flex', flexDirection: 'column', borderRadius: '12px', overflow: 'hidden',
            background: '#151a28', color: '#e6ecf8', border: '1px solid rgba(255,255,255,.12)',
            boxShadow: '0 12px 40px rgba(0,0,0,.5)', fontFamily: 'system-ui, "Microsoft YaHei", sans-serif', userSelect: 'none',
        });
        const head = style(document.createElement('div'), {
            display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 8px 6px 12px', fontSize: '13px', fontWeight: '600',
            background: 'rgba(255,255,255,.06)', cursor: 'move', flex: '0 0 auto',
        });
        head.textContent = cfg.title;
        const mk = (txt, tip, fn) => {
            const b = style(document.createElement('button'), { ...BTN_CSS, width: '24px', height: '24px', margin: '0', fontSize: '13px', border: '0', background: 'transparent' });
            b.textContent = txt; b.title = tip;
            b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
            return b;
        };
        const body = style(document.createElement('div'), { flex: '1 1 auto', position: 'relative', background: '#0f1320' });
        const frame = document.createElement('iframe');
        frame.title = cfg.title;
        style(frame, { width: '100%', height: '100%', border: '0', display: 'block', background: '#0f1320' });
        const msg = style(document.createElement('div'), {
            position: 'absolute', inset: '0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            gap: '10px', padding: '20px', textAlign: 'center', fontSize: '13px', color: '#aeb8cf', background: '#0f1320',
        });
        const load = () => {
            frame.src = cfg.url;
            msg.style.display = 'none';
            body.append(frame);
        };
        const tryUrls = cfg.urls || [cfg.url];
        const probe = (i) => {
            if (i >= tryUrls.length) return Promise.reject(new Error('no dashboard instance reachable'));
            return fetch(tryUrls[i] + 'api/state', { mode: 'no-cors', cache: 'no-store' }).then(() => tryUrls[i]);
        };
        probe(0).catch(() => probe(1)).catch(() => probe(2)).then((base) => { cfg.url = base; load(); })
            .catch(() => {
            frame.remove();
            msg.replaceChildren();
            const t = document.createElement('div');
            t.textContent = '\u63a7\u5236\u53f0\u670d\u52a1\u672a\u542f\u52a8\u3002\u5728\u4f1a\u8bdd\u91cc\u53d1\u9001\u4efb\u610f\u4e00\u6761\u6d88\u606f\u540e\u94a9\u5b50\u4f1a\u81ea\u52a8\u62c9\u8d77\uff0c\u518d\u70b9\u300c\u91cd\u8bd5\u300d\u3002';
            const retry = style(document.createElement('button'), { ...BTN_CSS, width: 'auto', height: 'auto', padding: '6px 14px' });
            retry.textContent = '\u91cd\u8bd5';
            retry.addEventListener('click', () => openPanel(cfg));
            const ext = style(document.createElement('button'), { ...BTN_CSS, width: 'auto', height: 'auto', padding: '6px 14px' });
            ext.textContent = '\u5728\u6d4f\u89c8\u5668\u6253\u5f00';
            ext.addEventListener('click', () => window.open(cfg.url, '_blank'));
            msg.append(t, retry, ext);
            body.append(msg);
        });
        head.append(mk('\u21BB', '\u91cd\u65b0\u52a0\u8f7d', () => openPanel(cfg)), mk('\u2715', '\u5173\u95ed', closePanel));
        // drag by title bar
        head.addEventListener('pointerdown', (e) => {
            if (e.button !== 0 || e.target.closest('button'))
                return;
            const r = root.getBoundingClientRect();
            const dx = e.clientX - r.left, dy = e.clientY - r.top;
            Object.assign(root.style, { left: `${r.left}px`, top: `${r.top}px`, right: 'auto', bottom: 'auto' });
            const move = (ev) => {
                const x = Math.max(0, Math.min(window.innerWidth - 60, ev.clientX - dx));
                const y = Math.max(0, Math.min(window.innerHeight - 40, ev.clientY - dy));
                root.style.left = `${x}px`; root.style.top = `${y}px`;
            };
            const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
            window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
            e.preventDefault();
        });
        root.append(head, body);
        document.body.append(root);
        panel = root;
        const onKey = (e) => { if (e.key === 'Escape') { closePanel(); window.removeEventListener('keydown', onKey, true); } };
        window.addEventListener('keydown', onKey, true);
    }
    function injectButtons() {
        if (!document.body)
            return;
        for (const cfg of AGY_EXT_BUTTONS) {
            const existing = document.querySelector(`[data-agy-ext-btn="${cfg.id}"]`);
            const trigger = findModelTrigger();
            if (existing) {
                if (!trigger || existing.parentElement !== trigger.parentElement) {
                    existing.remove();
                }
                else
                    continue;
            }
            if (!trigger)
                continue;
            const b = style(document.createElement('button'), BTN_CSS);
            b.setAttribute('data-agy-ext-btn', cfg.id);
            b.title = cfg.title;
            b.setAttribute('aria-label', cfg.title);
            b.textContent = cfg.label;
            b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openPanel(cfg); });
            // 插到模型按钮所在容器的最前面（而不是两个现有按钮之间），
            // 这样不会把其它插件注入的按钮挤到别处；容器若被 React 接管也只会影响我们自己的节点。
            const host = trigger.parentElement;
            if (!host) continue;
            if (host.firstElementChild && host.firstElementChild.hasAttribute('data-agy-ext-btn')) {
                host.firstElementChild.replaceWith(b); // 已有旧节点（孤儿）就原位替换
            } else {
                host.insertBefore(b, host.firstElementChild);
            }
        }
    }
    injectButtons();
    let pending;
    const observer = new MutationObserver(() => {
        if (pending)
            clearTimeout(pending);
        pending = setTimeout(() => { pending = undefined; injectButtons(); }, 200);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('pagehide', () => observer.disconnect(), { once: true });
});


/* >>> agy-autoconfirm (auto-continue) v3 >>> */
/* DOM-level auto-confirm for Antigravity "Allow running <tool>?" permission cards.
   v3 = hotfix3 logic (proven live via CDP telemetry): single-pass scan over light
   DOM + all open shadow roots, shadow-aware ancestor climbing, composed click
   sequence, submit follow-up after 600ms.
   Scope-safe: ONLY cards whose tool name is on the allowlist are ever clicked
   (default: manage_task / search_web / update_focus / update_steps).
   File / terminal / hook-forced / any other prompts are NEVER touched.
   Allowlist source: auto-continue dashboard /api/autoconf (falls back to built-in).
   Works while backgrounded (pure DOM, no focus, no coordinates).
   Runtime: window.__agyAutoConfirm.enabled = false; .tools = [...]; .stats */
(function () {
  if (window.__agyAutoConfirm) return;
  var state = {
    enabled: true,
    submit: true,
    tools: ['manage_task', 'search_web', 'update_focus', 'update_steps'],
    stats: { clicked: 0, submits: 0, skipped: 0, seen: 0, lastTool: '', lastAt: 0 },
  };
  window.__agyAutoConfirm = state;
  var COOLDOWN_MS = 1200;
  var lastClick = 0;
  var lastSeen = 0;
  var lastDiag = 0;
  var cfgFetched = 0;
  var log = function (m) { try { console.log('[agy-autoconfirm] ' + m); } catch (e) {} };
  function norm(s) { return (s || '').replace(/\s+/g, ' ').trim(); }
  function vis(el) { try { var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; } catch (e) { return false; } }
  function chainOf(el) {
    var a = [], x = el, g = 0;
    while (x && g++ < 24) {
      a.push(x);
      if (x.parentElement) { x = x.parentElement; continue; }
      var r = x.getRootNode ? x.getRootNode() : null;
      x = r && r.host ? r.host : null;
    }
    return a;
  }
  function isInt(x) {
    if (!x || !x.tagName) return false;
    var tag = x.tagName.toLowerCase();
    var role = (x.getAttribute && x.getAttribute('role')) || '';
    if (tag === 'button' || role === 'button' || role === 'radio' || role === 'option' || role === 'menuitem' || role === 'listitem') return true;
    if (x.getAttribute && x.getAttribute('tabindex') !== null) return true;
    try { if (getComputedStyle(x).cursor === 'pointer') return true; } catch (e) {}
    if (typeof x.onclick === 'function') return true;
    return false;
  }
  function fireClick(el) {
    var r; try { r = el.getBoundingClientRect(); } catch (e) { r = { left: 0, top: 0, width: 1, height: 1 }; }
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var types = ['pointerover', 'mouseover', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];
    for (var i = 0; i < types.length; i++) {
      try {
        var Ctor = (types[i].indexOf('pointer') === 0 && window.PointerEvent) ? window.PointerEvent : MouseEvent;
        el.dispatchEvent(new Ctor(types[i], { bubbles: true, cancelable: true, composed: true, view: window, clientX: cx, clientY: cy, button: 0 }));
      } catch (e) {}
    }
    try { el.click(); } catch (e) {}
  }
  // ONE pass over light DOM + all open shadow roots (proven: the Yes option can
  // live inside open shadow DOM; textContent-only climbing never finds it).
  function scanOnce() {
    var res = { header: null, yes: [], tell: 0, submit: [], hosts: 0, budgetOver: false };
    var budget = { v: 120000 };
    var re = /^.{0,20}?Allow running ([A-Za-z_][\w.]*)\s*\??$/;
    (function walk(root, w) {
      if (budget.v <= 0) { res.budgetOver = true; return; }
      var els; try { els = root.querySelectorAll('*'); } catch (e) { return; }
      // REVERSE order: the live card renders at the END of huge transcripts;
      // forward scans burn the element budget on old content and never reach it.
      for (var i = els.length - 1; i >= 0; i--) {
        if (--budget.v <= 0) { res.budgetOver = true; return; }
        var el = els[i];
        if (el.shadowRoot) { res.hosts++; walk(el.shadowRoot, 'shadow'); }
        var t; try { t = norm(el.textContent); } catch (e) { t = ''; }
        if (w === 'light' && !res.header && el.children && el.children.length <= 3 && t.length <= 60) {
          var m = re.exec(t);
          if (m && vis(el)) res.header = { el: el, tool: m[1].toLowerCase(), tag: el.tagName };
        }
        if (t === 'Yes, allow this time' && (!el.children || !el.children.length)) res.yes.push({ el: el, w: w, tag: el.tagName });
        if (t.indexOf('tell the agent what to do instead') >= 0 && t.length < 120) res.tell++;
        var tagl = (el.tagName || '').toLowerCase();
        if (tagl === 'button' && (/\u63d0\u4ea4|Submit|Confirm/.test(t)) && !(/\u8df3\u8fc7|Skip/.test(t)) && vis(el)) res.submit.push({ el: el, w: w, tag: el.tagName });
      }
    })(document, 'light');
    return res;
  }
  function clickFirst(arr, label) {
    for (var i = 0; i < arr.length; i++) {
      var c = arr[i];
      var ch = chainOf(c.el);
      var idx = -1;
      for (var j = 0; j < ch.length; j++) { if (isInt(ch[j])) { idx = j; break; } }
      if (idx >= 0) {
        var target = ch[idx];
        if (vis(target)) {
          fireClick(target);
          log('clicked ' + label + ' (' + c.w + ':' + c.tag + ' int@' + idx + ')');
          return true;
        }
      }
    }
    return false;
  }
  // Self-diagnostics when clicking keeps failing (throttled); lives in console.
  function diag(header) {
    lastDiag = Date.now();
    var out = { header: { tag: header.tag, tool: header.tool }, chain: [], iframes: [] };
    try {
      var n = header.el, k = 0;
      while (n && k < 14) {
        var ct = norm(n.textContent);
        out.chain.push({ k: k, tag: n.tagName, len: ct.length, yes: ct.indexOf('Yes, allow this time') >= 0, shadowed: !!n.shadowRoot });
        if (n.parentElement) n = n.parentElement;
        else { var rr = n.getRootNode ? n.getRootNode() : null; n = rr && rr.host ? rr.host : null; }
        k++;
      }
      var frames = document.querySelectorAll('iframe');
      for (var i = 0; i < frames.length; i++) {
        var doc = null; try { doc = frames[i].contentDocument; } catch (e) {}
        out.iframes.push({ src: String(frames[i].src || '').slice(0, 55), same: !!doc, yes: !!(doc && doc.body && norm(doc.body.textContent).indexOf('Yes, allow this time') >= 0) });
      }
      log('DIAGJSON ' + JSON.stringify(out));
    } catch (e) { log('DIAG_ERR ' + (e && e.message || e)); }
  }
  function refreshCfg() {
    var now = Date.now();
    if (now - cfgFetched < 600000) return;
    cfgFetched = now;
    var urls = ['http://127.0.0.1:18797/api/autoconf', 'http://127.0.0.1:18796/api/autoconf'];
    (function probe(i) {
      if (i >= urls.length) return;
      fetch(urls[i], { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : Promise.reject(); }).then(function (c) {
        if (typeof c.enabled === 'boolean') state.enabled = c.enabled;
        if (typeof c.submit === 'boolean') state.submit = c.submit;
        if (Array.isArray(c.tools) && c.tools.length) state.tools = c.tools.map(function (s) { return String(s).toLowerCase(); });
        publishAcCfg();
        log('config loaded: enabled=' + state.enabled + ' tools=' + state.tools.join(','));
      }).catch(function () { probe(i + 1); });
    })(0);
  }
  function tick() {
    try {
      if (!(window.__agyAutoConfirm && window.__agyAutoConfirm.enabled)) return;
      if (Date.now() - lastClick < COOLDOWN_MS) return;
      var res = scanOnce();
      if (!res.header) return;
      var isNew = Date.now() - lastSeen > 3000;
      if (isNew) {
        lastSeen = Date.now();
        state.stats.seen++;
        log('CARD_SEEN tool=' + res.header.tool + ' tag=' + res.header.tag + ' yesN=' + res.yes.length + ' tellN=' + res.tell + ' subN=' + res.submit.length + ' hosts=' + res.hosts + ' over=' + res.budgetOver);
      }
      if (state.tools.indexOf(res.header.tool) === -1) { if (isNew) state.stats.skipped++; return; } // not allowlisted -> never touch
      // Select the (default) "Yes, allow this time" option, then click the REAL submit
      // button. Its label is "\u63d0\u4ea4\u2192" (with an arrow) -> must match by CONTAINS,
      // and restrict to <button> so we never click a wrapper div.
      var didYes = clickFirst(res.yes, 'Yes, allow this time');
      var didSub = state.submit ? clickFirst(res.submit, 'Submit') : false;
      if (didYes || didSub) {
        lastClick = Date.now();
        state.stats.clicked++;
        if (didSub) state.stats.submits++;
        state.stats.lastTool = res.header.tool;
        state.stats.lastAt = lastClick;
        if (didSub) log('clicked submit (' + res.header.tool + ')');
      } else if (Date.now() - lastDiag > 6000) {
        diag(res.header);
      }
    } catch (e) { log('TICK_ERR ' + (e && e.message || e)); }
  }
  try { new MutationObserver(tick).observe(document.documentElement, { childList: true, subtree: true, characterData: true }); } catch (e) { log('MO_ERR ' + (e && e.message || e)); }
  setInterval(tick, 900);
  setTimeout(tick, 200);
  setTimeout(refreshCfg, 1500);
  log('installed v3.3 (allowlist: ' + state.tools.join(',') + ')');

  // ===== MW Responder: main-world store-level auto-approve (v1) =====
  // Runs in the PAGE MAIN WORLD. Scans the global Redux `trajectorySummaries`
  // (ALL conversations, incl. background ones) for pending permission requests,
  // and for whitelisted built-in tools calls the app's own
  // AgentService.handleCascadeUserInteraction(allow, scope=ONCE).
  // Skips the currently-displayed conversation (v3.2 DOM clicker handles it).
  // NEVER touches non-whitelisted tools (fail-closed).
  function agyAcMwMain() {
    if (window.__agyAcMw && window.__agyAcMw.v === 'mw v1') return;
    var MW = { v: 'mw v1', ok: false, stats: { approved: 0, scans: 0, errors: 0 }, lastTool: '', lastAt: 0 };
    window.__agyAcMw = MW;
    function cfg() {
      try {
        var d = document.documentElement.getAttribute('data-agy-actools');
        if (!d) return { enabled: false, tools: [] };
        var j = JSON.parse(d);
        return { enabled: !!j.enabled, tools: (j.tools || []).map(function (s) { return String(s).toLowerCase(); }) };
      } catch (e) { return { enabled: false, tools: [] }; }
    }
    function findRoot() {
      var el = document.querySelector('#root') || document.body;
      if (!el) return null;
      var k = Object.keys(el).find(function (x) { return x.indexOf('__reactFiber$') === 0 || x.indexOf('__reactContainer$') === 0; });
      if (!k) return null;
      var f = el[k]; if (!f) return null;
      while (f.return) f = f.return;
      return f;
    }
    var store = null, svc = null;
    function locate() {
      var root = findRoot(); if (!root) return false;
      var st = [root], seen = new Set();
      while (st.length) {
        var f = st.pop(); if (!f || seen.has(f)) continue; seen.add(f);
        var v = f.memoizedProps && f.memoizedProps.value;
        if (v && v.store && typeof v.store.getState === 'function' && !store) store = v.store;
        if (v && typeof v.getState === 'function' && typeof v.dispatch === 'function' && typeof v.subscribe === 'function' && !store) store = v;
        if (v && typeof v.handleCascadeUserInteraction === 'function' && !svc) svc = v;
        if (f.child) st.push(f.child);
        if (f.sibling) st.push(f.sibling);
      }
      MW.ok = !!(store && svc);
      return MW.ok;
    }
    function toolName(res) {
      if (!res) return null;
      if (res.action === 'custom' && typeof res.target === 'string' && res.target.indexOf('tool:') === 0) return res.target.slice(5);
      if (res.action === 'mcp' && typeof res.target === 'string' && res.target) return res.target;
      return null;
    }
    function activeCid() {
      try { var m = location.pathname.match(/\/c\/([0-9a-fA-F\-]{8,})/); return m ? m[1] : null; } catch (e) { return null; }
    }
    var done = {};
    function rescan() {
      var c = cfg(); if (!c.enabled || !c.tools.length) return;
      if (!store || !svc) { if (!locate()) return; }
      var sums;
      try { sums = (store.getState().trajectorySummaries || {}).summaries || {}; } catch (e) { MW.stats.errors++; return; }
      MW.stats.scans++;
      var act = activeCid();
      for (var cid in sums) {
        var sum = sums[cid]; if (!sum) continue;
        if (cid === act) continue;
        var w2 = sum.waitingSteps || (sum.summary && sum.summary.waitingSteps) || [];
        for (var i = 0; i < w2.length; i++) {
          var w = w2[i];
          var ri = w && w.step && w.step.requestedInteraction && w.step.requestedInteraction.interaction;
          if (!ri || ri.case !== 'permission') continue;
          var res = ri.value && ri.value.resource;
          var name = toolName(res);
          if (!name || c.tools.indexOf(String(name).toLowerCase()) === -1) continue;
          var key = cid + '|' + (sum.trajectoryId || '') + '|' + w.stepIndex + '|' + name;
          if (done[key]) continue;
          try {
            svc.handleCascadeUserInteraction(cid, { trajectoryId: sum.trajectoryId, stepIndex: w.stepIndex, interaction: { case: 'permission', value: { allow: true, scope: 1 } } });
            done[key] = 1; MW.stats.approved++; MW.lastTool = name; MW.lastAt = Date.now();
            try { console.log('[agy-mw] approved ' + name + ' ' + String(cid).slice(0, 8)); } catch (e) {}
          } catch (e) { MW.stats.errors++; }
        }
      }
    }
    setInterval(rescan, 1200);
    setTimeout(rescan, 1500);
    try { console.log('[agy-mw] installed mw v1'); } catch (e) {}
  }
  function injectAcMw() {
    var src = '(' + agyAcMwMain.toString() + ')();';
    try {
      if (typeof require === 'function') {
        var el = require('electron');
        if (el && el.webFrame && typeof el.webFrame.executeJavaScript === 'function') { el.webFrame.executeJavaScript(src, false); }
      }
    } catch (e) { log('MW_WEBFRAME_ERR ' + (e && e.message || e)); }
    try {
      var s = document.createElement('script');
      s.textContent = src;
      (document.head || document.documentElement).appendChild(s);
      try { s.remove(); } catch (e) {}
      log('MW script-tag injected');
    } catch (e) { log('MW_INJECT_ERR ' + (e && e.message || e)); }
  }
  function publishAcCfg() {
    try { document.documentElement.setAttribute('data-agy-actools', JSON.stringify({ enabled: !!state.enabled, tools: state.tools })); } catch (e) {}
  }
  publishAcCfg();
  try { new MutationObserver(function () { publishAcCfg(); }).observe(document.documentElement, { childList: true }); } catch (e) {}
  setInterval(publishAcCfg, 4000);
  setTimeout(injectAcMw, 400);
  setTimeout(injectAcMw, 2500);
})();
/* <<< agy-autoconfirm (auto-continue) <<< */

