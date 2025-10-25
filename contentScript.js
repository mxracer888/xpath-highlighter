// XPath Highlighter - MVP
// Loads rules from chrome.storage.sync, then highlights elements matching XPath
// Simple rule format: [{ pattern: "<all_urls>|domain|regex", matchType: "glob|domain|regex", observe: true|false, xpaths: [{ expr, color, style }] }]

(function () {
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
      // default glob-like: <all_urls> or *://*.example.com/*
      if (rule.pattern === "<all_urls>") return true;
      // very simple glob fallback: treat * as wildcard
      const esc = rule.pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
      return new RegExp("^" + esc + "$").test(url);
    } catch (e) {
      return false;
    }
  }

  function highlightXPath(expr, color, style = "outline") {
    const res = document.evaluate(expr, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
    for (let i = 0; i < res.snapshotLength; i++) {
      const el = res.snapshotItem(i);
      if (el && el.nodeType === 1) {
        // tag so we don't re-apply infinitely
        if (!el.hasAttribute(H_ATTR)) el.setAttribute(H_ATTR, "1");
        if (style === "boxShadow") {
          el.style.boxShadow = `0 0 0 3px ${color} inset, 0 0 0 3px ${color}`;
        } else {
          el.style.outline = `3px solid ${color}`;
        }
      }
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
    const needsObserve = rules.some(r => urlMatches(r, href) && r.observe);
    if (!needsObserve) return;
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

  function boot() {
    chrome.storage.sync.get({ rules: defaultRules() }, data => {
      rules = Array.isArray(data.rules) ? data.rules : [];
      applyAll();
      initObserverIfNeeded();
    });
  }

  function defaultRules() {
    // Default: highlight <body> on all pages in magenta (proof it works)
    return [{
      pattern: "<all_urls>",
      matchType: "glob",
      observe: false,
      xpaths: [
        { expr: "/html/body", color: "#ff00ff", style: "outline" }
      ]
    }];
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
