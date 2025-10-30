// XPath Highlighter - MVP + capture support
(function () {
  // --- small safety polyfill ---
  if (typeof window.requestIdleCallback !== "function") {
    window.requestIdleCallback = (cb) => setTimeout(() => cb({ didTimeout:false, timeRemaining:() => 0 }), 50);
  }

  const H_ATTR = "data-xpath-highlighter";
  let rules = [];

  function urlMatches(rule, url) {
    try {
      if (rule.matchType === "domain") {
        const u = new URL(url);
        return u.hostname.endsWith(rule.pattern);
      } else if (rule.matchType === "regex") {
        const re = new RegExp(rule.pattern);
        return re.test(url);
      }
      // default "glob-like"
      if (rule.pattern === "<all_urls>") return true;
      const esc = rule.pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
      return new RegExp("^" + esc + "$").test(url);
    } catch (_) { return false; }
  }

  function highlightXPath(expr, color, style = "outline") {
    try {
      const res = document.evaluate(expr, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
      for (let i = 0; i < res.snapshotLength; i++) {
        const el = res.snapshotItem(i);
        if (el && el.nodeType === 1) {
          if (!el.hasAttribute(H_ATTR)) el.setAttribute(H_ATTR, "1");
          if (style === "boxShadow") {
            el.style.boxShadow = `0 0 0 3px ${color} inset, 0 0 0 3px ${color}`;
          } else {
            el.style.outline = `3px solid ${color}`;
          }
        }
      }
    } catch (e) {
      // no-op: invalid XPath or transient DOM
      // console.debug("XPath highlight error:", e);
    }
  }

  function applyAll() {
    const href = location.href;
    const active = rules.filter(r => urlMatches(r, href));
    for (const r of active) {
      for (const x of (r.xpaths || [])) {
        highlightXPath(x.expr, x.color || "#ff3366", x.style || "outline");
      }
    }
  }

  function initObserverIfNeeded() {
    const href = location.href;
    const needs = rules.some(r => urlMatches(r, href) && r.observe);
    if (!needs) return;
    let scheduled = false;
    const mo = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      requestIdleCallback(() => {
        scheduled = false;
        applyAll();
      }, { timeout: 1000 });
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }

  function defaultRules() {
    return [{
      pattern: "<all_urls>",
      matchType: "glob",
      observe: false,
      xpaths: [{ expr: "/html/body", color: "#ff00ff", style: "outline" }]
    }];
  }

  // Return the first matching element's bounding box for active rules (for capture)
  function getFirstActiveMatchRect() {
    const href = location.href;
    const active = (rules || []).filter(r => urlMatches(r, href));
    for (const r of active) {
      for (const x of (r.xpaths || [])) {
        try {
          const res = document.evaluate(x.expr, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
          if (res.snapshotLength > 0) {
            const el = res.snapshotItem(0);
            if (el && el.nodeType === 1) {
              const rect = el.getBoundingClientRect();
              return {
                left: rect.left + window.scrollX,
                top: rect.top + window.scrollY,
                width: rect.width,
                height: rect.height,
                dpr: window.devicePixelRatio || 1,
                expr: x.expr
              };
            }
          }
        } catch (_) { /* ignore invalid expressions here */ }
      }
    }
    return null;
  }

  // Message handler for background capture workflow
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === "GET_XPATH_RECT") {
      try {
        const rect = getFirstActiveMatchRect();
        sendResponse({ ok: true, rect, url: location.href });
      } catch (e) {
        sendResponse({ ok: false, error: String(e) });
      }
      return true; // allow async
    }
  });

  function boot() {
    chrome.storage.sync.get({ rules: defaultRules() }, data => {
      rules = Array.isArray(data.rules) ? data.rules : defaultRules();
      applyAll();
      initObserverIfNeeded();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
