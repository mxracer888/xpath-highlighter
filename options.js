(function () {
  const rulesContainer = document.getElementById("rules");
  const addBtn = document.getElementById("addRule");
  const saveBtn = document.getElementById("save");
  const statusEl = document.getElementById("status");
  const webhookInput = document.getElementById("webhookUrl");

  function ruleTemplate(rule = {}) {
    const r = {
      pattern: rule.pattern || "<all_urls>",
      matchType: rule.matchType || "glob", // glob|domain|regex
      observe: !!rule.observe,
      xpaths: rule.xpaths || [{ expr: "/html/body", color: "#ff00ff", style: "outline" }]
    };

    const wrapper = document.createElement("div");
    wrapper.className = "rule";

    wrapper.innerHTML = `
      <div class="row">
        <label>URL Match:</label>
        <input class="pattern" type="text" value="${r.pattern}">
        <select class="matchType">
          <option value="glob" ${r.matchType === "glob" ? "selected":""}>Glob (&lt;all_urls&gt;, *://*.site/*)</option>
          <option value="domain" ${r.matchType === "domain" ? "selected":""}>Domain (example.com)</option>
          <option value="regex" ${r.matchType === "regex" ? "selected":""}>Regex</option>
        </select>
        <label><input class="observe" type="checkbox" ${r.observe ? "checked":""}> Observe dynamic content</label>
        <button class="remove">Remove</button>
      </div>
      <div>
        <label>XPath Rules (JSON):</label>
        <textarea class="xpaths">${JSON.stringify(r.xpaths, null, 2)}</textarea>
        <div class="muted">Format: [{"expr": "//div[@id='main']", "color":"#00cc88", "style":"outline|boxShadow"}]</div>
      </div>
    `;

    wrapper.querySelector(".remove").addEventListener("click", () => wrapper.remove());
    return wrapper;
  }

  function render(rules) {
    rulesContainer.innerHTML = "";
    rules.forEach(r => rulesContainer.appendChild(ruleTemplate(r)));
  }

  function collectRules() {
    const nodes = rulesContainer.querySelectorAll(".rule");
    const out = [];
    nodes.forEach(node => {
      const pattern = node.querySelector(".pattern").value.trim();
      const matchType = node.querySelector(".matchType").value;
      const observe = node.querySelector(".observe").checked;
      let xpaths = [];
      try {
        xpaths = JSON.parse(node.querySelector(".xpaths").value);
        if (!Array.isArray(xpaths)) throw new Error("xpaths must be an array");
      } catch (e) {
        alert("Invalid JSON in XPath Rules: " + e.message);
        throw e;
      }
      out.push({ pattern, matchType, observe, xpaths });
    });
    return out;
  }

  function load() {
    chrome.storage.sync.get({ rules: [], webhookUrl: "" }, data => {
      const rules = Array.isArray(data.rules) && data.rules.length
        ? data.rules
        : [{
            pattern: "<all_urls>",
            matchType: "glob",
            observe: false,
            xpaths: [{ expr: "/html/body", color: "#ff00ff", style: "outline" }]
          }];
      webhookInput.value = data.webhookUrl || "";
      render(rules);
    });
  }

  addBtn.addEventListener("click", () => {
    rulesContainer.appendChild(ruleTemplate());
  });

  saveBtn.addEventListener("click", () => {
    try {
      const rules = collectRules();
      const webhookUrl = webhookInput.value.trim();
      chrome.storage.sync.set({ rules, webhookUrl }, () => {
        statusEl.textContent = "Saved.";
        setTimeout(() => (statusEl.textContent = ""), 1500);
      });
    } catch (_) { /* invalid JSON already alerted */ }
  });

  load();
})();
