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
